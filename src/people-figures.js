import * as THREE from 'three';
import {uploadInstances, uploadFirst} from './instance-upload.js';

// The crowds' figures (src/world-people.js): ten everyday people from Quaternius's Ultimate Animated
// Character Pack (CC0 1.0), each simplified to 2,500 triangles with its walk baked to FRAMES poses by
// tools/bake-people.py (public/scenes/people/). One instanced mesh a person: the vertex shader reads
// the two poses either side of each walker's step from a float texture and blends them, so a crowd
// of hundreds walks for ten draw calls and no skinning on the CPU.
//
// The pack's skin is near-black (its game style): skin is drawn in one of SKINS, per walker; the
// shirt takes a per-walker shade so two people dressed alike are not twins.

// Skin tones for a Nanjing crowd, light to darker (ours).
const SKINS = [[.96, .82, .70], [.93, .77, .63], [.88, .71, .57], [.82, .64, .50], [.74, .55, .42]];
// Shirt shades, multiplied into the shirt's own colour (ours).
const SHIRTS = [[1, 1, 1], [1.25, 1.1, .95], [.8, .9, 1.15], [1.15, .85, .85], [.85, 1.1, .9], [1.3, 1.3, 1.3]];
export const STRIDE = 1.3;            // metres walked in one cycle of the baked walk (two steps; ours, from its feet)

const linear = c => c.map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));

/** Load the figures; null if they cannot be had (the walkers then keep their simple figures). */
export async function loadFigures({scene, bands, cap = 600}) {
  const [meta, bin] = await Promise.all([
    fetch('/scenes/people/people.json').then(r => (r.ok ? r.json() : null)),
    fetch('/scenes/people/people.bin').then(r => (r.ok ? r.arrayBuffer() : null)),
  ]).catch(() => [null, null]);
  if (!meta || !bin) return null;
  const F = meta.frames, lo = meta.lo, span = meta.hi.map((h, i) => h - lo[i]), TEXW = 1024;
  const skins = SKINS.map(linear), shirts = SHIRTS;
  const people = meta.characters.map(ch => {
    const n = ch.vertices, q = new Uint16Array(bin, ch.offset, n * F * 3);
    const rows = Math.ceil(n * F / TEXW), tex = new Float32Array(TEXW * rows * 4);
    for (let i = 0; i < n * F; i++) for (let k = 0; k < 3; k++) tex[i * 4 + k] = q[i * 3 + k] / 65535 * span[k] + lo[k];
    const posTex = new THREE.DataTexture(tex, TEXW, rows, THREE.RGBAFormat, THREE.FloatType);
    posTex.needsUpdate = true;
    const cols = new Uint8Array(bin, ch.offset + n * F * 6, n * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(tex.slice(0, n * 4).filter((_, i) => i % 4 !== 3), 3));
    const colour = new Float32Array(n * 3), role = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const c = linear([cols[i * 4] / 255, cols[i * 4 + 1] / 255, cols[i * 4 + 2] / 255]);
      colour.set(c, i * 3); role[i] = cols[i * 4 + 3];
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setAttribute('aRole', new THREE.BufferAttribute(role, 1));
    g.computeVertexNormals();
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.2);
    const phase = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    const skin = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    const shirt = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    for (const [k, a] of [['iPhase', phase], ['iSkin', skin], ['iShirt', shirt]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const uniforms = {posTex: {value: posTex}, nVerts: {value: n}, frames: {value: F}};
    // The pose: the two baked frames either side of the walker's phase, blended.
    const pose = `
      float fr = fract(iPhase) * frames; int f0 = int(floor(fr)); int f1 = int(mod(float(f0 + 1), frames)); float ft = fract(fr);
      int i0 = f0 * nVerts + gl_VertexID, i1 = f1 * nVerts + gl_VertexID;
      vec3 transformed = mix(texelFetch(posTex, ivec2(i0 % ${TEXW}, i0 / ${TEXW}), 0).xyz, texelFetch(posTex, ivec2(i1 % ${TEXW}, i1 / ${TEXW}), 0).xyz, ft);`;
    const head = 'uniform sampler2D posTex; uniform int nVerts; uniform float frames; attribute float iPhase;\n';
    // Both sides: the pack's figures are double-sided, open in places (hair, cuffs, collars); drawn
    // front-only, their backs left holes and the shapes looked torn (the owner: "must have a complete shape").
    const mat = new THREE.MeshToonMaterial({gradientMap: bands || null, vertexColors: true, side: THREE.DoubleSide});
    // Lit by each pose's own faces (normals from the surface's slope in the fragment shader): the
    // standing pose's normals shaded the striding limbs as if they still stood straight.
    mat.defines = {...mat.defines, FLAT_SHADED: ''};
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = head + 'attribute float aRole; attribute vec3 iSkin, iShirt;\n' + s.vertexShader
        .replace('#include <begin_vertex>', pose)
        .replace('#include <color_vertex>', `#include <color_vertex>
          if (aRole > .5 && aRole < 1.5) vColor = iSkin; else if (aRole > 1.5) vColor *= iShirt;`);
    };
    mat.customProgramCacheKey = () => 'people-figures-v3';
    // The shadow drawn in the same pose (the depth pass has its own shader).
    const depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide});
    depth.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', pose); };
    depth.customProgramCacheKey = () => 'people-figures-depth-v1';
    const mesh = new THREE.InstancedMesh(g, mat, cap);
    mesh.customDepthMaterial = depth;
    mesh.name = `People ${ch.name}`; mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true;
    scene.add(mesh);
    return {mesh, phase, skin, shirt, n: 0};
  });
  return {
    count: people.length,
    meshes: people.map(p => p.mesh),
    begin() { for (const p of people) p.n = 0; },
    /** One walker: which figure, facing (yaw's cosine c and sine s), scale, position, walk phase, look. */
    put(which, c, s, sc, x, y, z, ph, skinPick, shirtPick) {
      const p = people[which];
      if (p.n >= cap) return false;
      const i = p.n++, arr = p.mesh.instanceMatrix.array, o = i * 16;
      arr[o] = c * sc; arr[o + 1] = 0; arr[o + 2] = -s * sc; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = sc; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = s * sc; arr[o + 9] = 0; arr[o + 10] = c * sc; arr[o + 11] = 0; arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
      p.phase.array[i] = ph;
      p.skin.array.set(skins[Math.floor(skinPick * skins.length) % skins.length], i * 3);
      p.shirt.array.set(shirts[Math.floor(shirtPick * shirts.length) % shirts.length], i * 3);
      return true;
    },
    end(visible) {
      for (const p of people) {
        p.mesh.visible = visible; p.mesh.count = visible ? p.n : 0;
        if (visible) { uploadInstances(p.mesh, p.n); uploadFirst(p.phase, p.n); uploadFirst(p.skin, p.n); uploadFirst(p.shirt, p.n); }
      }
    },
  };
}
