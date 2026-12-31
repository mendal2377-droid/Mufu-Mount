import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CALM} from './world-traffic.js';
import {loadFigures, STRIDE} from './people-figures.js';
import {uploadInstances, inView} from './instance-upload.js';

// People walking the city's footways, pedestrian streets, paths and steps (item 44, step 4, slice 2;
// design/STREET-LIFE-PLAN.md). The ways are OSM's (public/scenes/core/paths.json, tools/street-ways.py).
//
// Each walker keeps to its way at its own pace, either way along it, and fades in and out where the
// way ends: a plain model, worked out from the clock alone, with no stopping, sitting or meeting.

// Xuanwu Lake: 19 million visits in 2025, about 52,000 a day (Yangtse Evening Post); the stay of
// 2 hours is ours (no source found). Its walkers at the day's busiest hour = person-hours over the
// day curve's sum, spread over the park's paths.
const LAKE_VISITS = 52000, LAKE_STAY = 2;
// Walkers a kilometre on the city's ways at the busiest hour, both ways together: ours (no count of
// people on Nanjing's pavements was found).
const STREET = {footway: 40, pedestrian: 120, path: 10, steps: 10};
// The day, against its busiest hour (ours): the park busiest in the afternoon, the streets in the evening.
export const PARK_DAY = [0, 0, 0, 0, 0, .02, .1, .25, .4, .55, .7, .85, .9, .85, .85, .9, 1, .95, .8, .6, .4, .25, .1, .03];
export const STREET_DAY = [.03, .02, .01, .01, .01, .03, .12, .35, .55, .5, .55, .7, .8, .7, .65, .7, .8, .9, 1, .95, .8, .55, .3, .1];
export const RADIUS = 300;
const CAP = 4000, FADE = 2, FIG_R = 90;   // FIG_R: metres within which walkers are the walking figures

// Round each corner over at most half of either adjoining segment.
// The lateral offset follows the same turn in both travel directions.
export function walkPoint(w,d,dir,side,out){
  const {pts,cum}=w;
  let lo=0,hi=cum.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(cum[mid]<=d)lo=mid;else hi=mid;}
  const a=pts[lo],b=pts[hi],len=cum[hi]-cum[lo]||1;
  let dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
  let x=a[0]+dx*(d-cum[lo]),z=a[1]+dz*(d-cum[lo]);
  const j=d-cum[lo]<len*.5?lo:hi;
  if(j>0 && j<pts.length-1 && Math.abs(d-cum[j])<1.6){
    const before=cum[j]-cum[j-1],after=cum[j+1]-cum[j];
    const r=Math.min(1.6,before*.5,after*.5),offset=d-cum[j];
    if(Math.abs(offset)<r){
      const p=pts[j],u=(offset+r)/(2*r),v=1-u;
      const ax=(p[0]-pts[j-1][0])/before,az=(p[1]-pts[j-1][1])/before;
      const bx=(pts[j+1][0]-p[0])/after,bz=(pts[j+1][1]-p[1])/after;
      x=p[0]+r*(u*u*bx-v*v*ax);
      z=p[1]+r*(u*u*bz-v*v*az);
      dx=v*ax+u*bx;dz=v*az+u*bz;
      const length=Math.hypot(dx,dz);
      // Blend the offset through a hairpin instead of swinging a walker
      // across the entire street as the tangent reverses.
      x-=dz*side*dir;z+=dx*side*dir;side=0;
      if(length>1e-6){dx/=length;dz/=length;}else{dx=bx;dz=bz;}
    }
  }
  out.fx=dx*dir;out.fz=dz*dir;
  out.x=x-out.fz*side;out.z=z+out.fx*side;
  return out;
}

// The landmark worlds' sites (public/scenes/<id>/paths.json, tools/world-paths.py): the most walkers a
// kilometre of a site's ways carry at its busiest hour, before the calmer setting: ours, so a site
// with little mapped way (Niushou's plaza) is not packed shoulder to shoulder.
export const SITE_CAP = 900;
// Walkers the camera would look through: nearer the lens than the visitor is (the third-person camera
// stands a few metres behind), up to NEAR metres. Drawn, one filled a third of the night street's frame
// a metre from the lens (the judge set's first run, 6 Dec, design/JUDGE-SHOTS.md). They are left out,
// as games leave out passers-by at the lens; in first person only one inside the visitor's own head.
export const NEAR = 3;
// Metres walkers keep from the visitor (ours: about an arm and a half, as people pass a stranger).
export const SPACE = 2.2;
export function atLens(dx, dz, lensToBody) { const r = Math.min(NEAR, lensToBody) + .3; return dx * dx + dz * dz < r * r; }
const share = (day, hour) => { const h = ((hour - .5) % 24 + 24) % 24, i = Math.floor(h), f = h - i; return day[i] * (1 - f) + day[(i + 1) % 24] * f; };
/** Walkers a kilometre on a way of this kind at this hour (as drawn: the owner's calmer street). In a
 *  landmark world, site is the way's site ({visits, stay, km, day}) or null for a street way. */
export function density(kind, park, hour, lakeKm, site = null) {
  if (site) {
    if (!(site.km > 0)) return 0;
    const day = site.day === 'street' ? STREET_DAY : PARK_DAY;
    return Math.min(SITE_CAP, site.visits * site.stay / day.reduce((a, b) => a + b, 0) / site.km) * share(day, hour) * CALM.bike;
  }
  if (park) return LAKE_VISITS * LAKE_STAY / PARK_DAY.reduce((a, b) => a + b, 0) / lakeKm * share(PARK_DAY, hour) * CALM.bike;
  return (STREET[kind] || 0) * share(STREET_DAY, hour) * CALM.bike;
}

function hash(i, seed) {
  let h = Math.imul(i ^ seed, 2654435761) ^ (seed >>> 7);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** A walker: {body, head, leg}. Local frame: +z forward, feet at y 0, about 1.7 m tall. The leg hangs
 *  from its hip at the origin, so each leg's matrix can swing it. */
function personModel() {
  const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) col.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const limb = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CapsuleGeometry(r, Math.max(.01, d.length()), 3, 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
  const plain = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
  // Coat: torso, shoulders, arms hanging a little forward.
  const body = mergeGeometries([plain(limb([0, .98, 0], [0, 1.38, 0], .16)), plain(limb([-.19, 1.4, 0], [.19, 1.4, 0], .07)),
    plain(limb([-.22, 1.38, 0], [-.25, .95, .05], .05)), plain(limb([.22, 1.38, 0], [.25, .95, .05], .05))]);
  // Head, hair, hands.
  const head = mergeGeometries([tint(new THREE.SphereGeometry(.11, 10, 8).translate(0, 1.6, .01), 0xe6c4a3),
    tint(new THREE.SphereGeometry(.118, 10, 6, 0, Math.PI * 2, 0, Math.PI * .5).translate(0, 1.62, -.01), 0x2a2420),
    tint(new THREE.SphereGeometry(.045, 6, 4).translate(-.25, .92, .06), 0xe6c4a3), tint(new THREE.SphereGeometry(.045, 6, 4).translate(.25, .92, .06), 0xe6c4a3)]);
  // A leg from the hip (origin) to the shoe.
  const leg = mergeGeometries([tint(limb([0, -.02, 0], [0, -.82, 0], .075), 0xffffff), tint(new THREE.BoxGeometry(.11, .08, .24).translate(0, -.9, .05), 0x222222)]);
  return {body, head, leg};
}

/** Load the walkers' ways and make the people for a world; null where there is no paths.json. lite: the
 *  shared uniform that is 1 on the Light quality, where the simple figures are kept (they cost less). */
export async function createWorldPeople({world, lite = null}) {
  const data = await fetch(`/scenes/${world.id}/paths.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!data) return null;
  const sites = data.sites || null;   // the landmark worlds'; the city's file has none (park = Xuanwu Lake)
  const ways = data.ways.map(([k, park, flat], index) => {
    const pts = [];
    for (let i = 0; i < flat.length; i += 2)
      if(!i || flat[i]!==flat[i-2] || flat[i+1]!==flat[i-1])pts.push([flat[i], flat[i + 1]]);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    return {kind: data.kinds[k], park, site: sites && park ? sites[park - 1] : null, pts, cum, length: cum.at(-1), index,
      box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]};
  });
  const lakeKm = sites ? 0 : ways.filter(w => w.park).reduce((a, w) => a + w.length, 0) / 1000;

  const m = personModel(), toon = (vc = false) => new THREE.MeshToonMaterial({color: 0xffffff, gradientMap: world.bands || null, vertexColors: vc});
  const bodies = new THREE.InstancedMesh(m.body, toon(), CAP), heads = new THREE.InstancedMesh(m.head, toon(true), CAP);
  const legsL = new THREE.InstancedMesh(m.leg, toon(true), CAP), legsR = new THREE.InstancedMesh(m.leg, toon(true), CAP);
  for (const k of [bodies, legsL, legsR]) for (let i = 0; i < CAP; i++) k.setColorAt(i, new THREE.Color(0xffffff));
  const meshes = [bodies, heads, legsL, legsR];
  for (const k of meshes) { k.name = 'People'; k.frustumCulled = false; k.count = 0; k.castShadow = true; world.scene.add(k); }
  // The walking figures (src/people-figures.js), loaded in the background: until they come, without them,
  // or on the Light quality, the simple ones (waiting for them left the plazas empty at first).
  let figures = null;
  loadFigures({scene: world.scene, bands: world.bands}).then(f => { figures = f; people.figures = f; })
    .catch(e => console.warn('People figures did not load', e));
  const at = new Float32Array(CAP * 3);
  // Coats in the muted colours of a Nanjing street, a few bright; trousers dark, some light.
  const coats = [0x2f3a4f, 0x3a3a3e, 0x8a8f96, 0xd9d2c4, 0xf0eee8, 0x9a4036, 0x56755a, 0xc98a3a, 0x6f5a8a, 0xb85a7a];
  const trousers = [0x23283a, 0x2a2a2c, 0x3d4a66, 0x5a5048, 0xc9c0ae];

  let near = [], lastAt = [Infinity, Infinity];
  // Palettes as linear RGB triples, written straight into the instance colour buffers.
  const rgb = list => list.map(c => new THREE.Color(c).toArray());
  const COATS = rgb(coats), TROUSERS = rgb(trousers);
  const M = new THREE.Matrix4(), color = new THREE.Color();
  // Matrices written straight into the buffers (composing them through Matrix4 for the body and both
  // legs of every walker cost 8.7 ms a frame at the lake): a turn about y, a scale, a move; each leg
  // that, times its hip's offset and swing about x.
  const put = (arr, i, c, s, sc, x, y, z) => { const o = i * 16;
    arr[o] = c * sc; arr[o + 1] = 0; arr[o + 2] = -s * sc; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = sc; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = s * sc; arr[o + 9] = 0; arr[o + 10] = c * sc; arr[o + 11] = 0; arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1; };
  const putLeg = (arr, i, c, s, sc, x, y, z, hx, sw) => { const o = i * 16, cw = Math.cos(sw), sn = Math.sin(sw);
    // R_y(yaw) * S * [T(hx, .95, 0) * R_x(sw)]
    arr[o] = c * sc; arr[o + 1] = 0; arr[o + 2] = -s * sc; arr[o + 3] = 0;
    arr[o + 4] = s * sn * sc; arr[o + 5] = cw * sc; arr[o + 6] = c * sn * sc; arr[o + 7] = 0;
    arr[o + 8] = s * cw * sc; arr[o + 9] = -sn * sc; arr[o + 10] = c * cw * sc; arr[o + 11] = 0;
    arr[o + 12] = x + c * hx * sc; arr[o + 13] = y + .95 * sc; arr[o + 14] = z - s * hx * sc; arr[o + 15] = 1; };
  const point={};
  const people = {
    ways, lakeKm, stats: {people: 0}, figures: null,   // figures: once loaded, for the tests' line-up
    cull: true,          // draw only those in or near the camera's view (tests that count every walker set it false)
    clear: 0,            // metres round the camera left empty for a postcard (src/nanjing.js takePostcard); 0 the rest of the time
    /** Each frame: t in seconds, the clock's hour, the camera's position, the visitor's position, the
     *  camera's forward along the ground (src/instance-upload.js inView). */
    update(t, hour, eye, body = null, view = null) {
      const lensToBody = body ? Math.hypot(body.x - eye.x, body.z - eye.z) : 0;
      if (Math.hypot(eye.x - lastAt[0], eye.z - lastAt[1]) > 40) {
        const r = RADIUS + 40;
        near = ways.filter(w => w.box[0] - r < eye.x && w.box[2] + r > eye.x && w.box[1] - r < eye.z && w.box[3] + r > eye.z);
        lastAt = [eye.x, eye.z];
      }
      let n = 0, nc = 0, figs = 0;
      const useFig = !!figures, figureRadius = lite?.value > .5 ? 18 : FIG_R;
      if (figures) figures.begin();
      const r2 = RADIUS * RADIUS, bA = bodies.instanceMatrix.array, hA = heads.instanceMatrix.array, lA = legsL.instanceMatrix.array, rA = legsR.instanceMatrix.array;
      const bC = bodies.instanceColor.array, lC = legsL.instanceColor.array, rC = legsR.instanceColor.array;
      for (const w of near) {
        const count = Math.round(density(w.kind, w.park, hour, lakeKm, w.site) * w.length / 1000 + hash(w.index, 3));
        const width = w.kind === 'pedestrian' ? 5 : w.park ? 2.4 : 1.6, loop = w.length + 2 * FADE, seed = w.index * 7;
        for (let i = 0; i < count && n < CAP; i++) {
          const pace = 1.1 + .4 * hash(i, seed + 1), dir = hash(i, seed + 2) < .5 ? 1 : -1;
          const u = (pace * t + hash(i, seed + 3) * loop) % loop - FADE;            // metres along, -FADE..length+FADE
          const fade = Math.min(1, Math.max(0, Math.min(u + FADE, w.length + FADE - u) / FADE));
          if (fade <= 0) continue;
          const d = Math.max(0, Math.min(w.length, dir > 0 ? u : w.length - u));
          if(w.length===0)continue;
          const {fx,fz}=walkPoint(w,d,dir,(hash(i,seed+4)-.5)*width,point);
          let {x,z}=point;
          // Personal space: a walker whose way passes within SPACE of the visitor steps round them
          // (drawn pushed out to that distance). The landing spots are where the strolls between them
          // meet, and arrivals landed in a little crowd (the first-visit walk, 13 Dec).
          if (body) { const px = x - body.x, pz = z - body.z, pd = Math.hypot(px, pz);
            if (pd < SPACE && pd > 1e-3) { x = body.x + px / pd * SPACE; z = body.z + pz / pd * SPACE; } }
          const dx = x - eye.x, dz = z - eye.z;
          if (dx * dx + dz * dz > r2 || atLens(dx, dz, lensToBody) || (people.cull && !inView(view, dx, dz)) || dx * dx + dz * dz < people.clear * people.clear) continue;
          const y = world.ground(x, z) ?? world.grid.height(x, z);
          if (y == null) continue;
          // Facing (fx, fz): yaw's cosine and sine are fz and fx.
          const height=.92+.16*hash(i,seed+5),sc=height*fade;
          // Shorter legs take more steps over the same distance. Keep the
          // phase continuous when the detailed figure changes to a proxy.
          const phase=u/(STRIDE*height)+hash(i,seed+12);
          // Within FIG_R a walking figure, chosen per walker, its step from the metres it has walked (one
          // baked cycle a STRIDE); Light keeps these only within 18 m, then the simple figure (1,500 triangles
          // and a shadow each for 750 walkers at the lake would double the frame's triangles).
          if (useFig && dx * dx + dz * dz < figureRadius * figureRadius &&
              figures.put(Math.floor(hash(i, seed + 9) * figures.count), fz, fx, sc, x, y, z, phase, hash(i, seed + 10), hash(i, seed + 11), t, hash(i, seed + 13))) {
            figs++;
          } else {
            const swing=Math.sin(phase*2*Math.PI)*.45;
            put(bA, nc, fz, fx, sc, x, y, z); put(hA, nc, fz, fx, sc, x, y, z);
            putLeg(lA, nc, fz, fx, sc, x, y, z, -.09, swing); putLeg(rA, nc, fz, fx, sc, x, y, z, .09, -swing);
            const co = COATS[Math.floor(hash(i, seed + 6) * COATS.length)], tr = TROUSERS[Math.floor(hash(i, seed + 8) * TROUSERS.length)];
            bC.set(co, nc * 3); lC.set(tr, nc * 3); rC.set(tr, nc * 3);
            nc++;
          }
          at[n * 3] = x; at[n * 3 + 1] = y; at[n * 3 + 2] = z;
          n++;
        }
      }
      for (const k of meshes) { k.count = nc; uploadInstances(k); }
      if (figures) figures.end(useFig);
      people.stats = {people: n, figures: figs};
    },
    /** Where each drawn walker stands, for the audit (tests/people-browser.mjs). */
    positions() {
      const out = [];
      for (let i = 0; i < people.stats.people; i++) out.push([at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]);
      return out;
    },
  };
  return people;
}
