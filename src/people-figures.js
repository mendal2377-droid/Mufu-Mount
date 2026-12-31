import {smoothPoses} from './pose-normals.js';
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
const hairPalette = new Set([0x5c3e2a,0x8b7643,0x7f403d,0x49433a,0x9c9c9c,0x8a6d40,0x7f6132]);

// Reuse the five latitudes of the old hand mesh. Each section gives
// distance from wrist, forward offset, inward curl and two radii in mm.
// Full rings near the tips give the fingers round pads instead of points.
function handProfile(part) {
  const hand = [];
  function sweep(rings) {
    for(let v=0;v<part.count;v++){
      const t=part.getY(v), ring=Math.round(Math.acos(t)*4/Math.PI);
      const [down,front,curl,width,depth]=rings[ring];
      const r=Math.sqrt(1-t*t)||1;
      hand.push([-down/1000,(front+width*part.getX(v)/r)/1000,(curl+depth*part.getZ(v)/r)/1000]);
    }
  }
  sweep([[-31,0,0,0,0],[-6,0,0,34,30],[44,3,0,49,29],[82,1,1,46,22],[102,5,4,0,0]]);
  sweep([[12,21,5,0,0],[35,33,9,18,19],[57,52,18,16,16],[82,55,35,12,13],[90,51,43,0,0]]);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*22, l=[48,62,72,70][i], bend=48-i*7, w=i===0?10:11;
    const base=[80,84,85,82][i];
    sweep([[base-18,x*.8,1,0,0],[base-3,x,2,w+1,13],
      [base+l*.56,x*1.04,3+bend*.25,w,12],
      [base+l-5,x*1.13,bend-9,w-1,10],[base+l,x*1.12,bend,0,0]]);
  }
  return hand;
}

/** Load the figures; null if they cannot be had (the walkers then keep their simple figures). */
export async function loadFigures({scene, bands, cap = 600}) {
  const [meta, bin] = await Promise.all([
    fetch('/scenes/people/people.json').then(r => (r.ok ? r.json() : null)),
    fetch('/scenes/people/people.bin').then(r => (r.ok ? r.arrayBuffer() : null)),
  ]).catch(() => [null, null]);
  if (!meta || !bin) return null;
  const F = meta.frames, lo = meta.lo, span = meta.hi.map((h, i) => h - lo[i]), TEXW = 1024;
  const skins = SKINS.map(linear), shirts = SHIRTS;
  // Fit a shoe to each foot in the eight baked poses. Sharing the pose texture
  // keeps soles, uppers and their shadows in step without another draw call.
  const shoe = new THREE.SphereGeometry(1,8,5).toNonIndexed().attributes.position;
  const part = new THREE.SphereGeometry(1,6,4).toNonIndexed().attributes.position;
  const handSize = part.count * 7;
  const handShape=handProfile(part);
  const people = [];
  for(const [which,ch] of meta.characters.entries()){
    // Give the renderer a turn between crowd members during expansion.
    if(which) await new Promise(resolve=>setTimeout(resolve,0));
    const cuffs = !/^(OldClassy|Suit)/.test(ch.name);
    const older=ch.name.startsWith('OldClassy');
    const source = ch.vertices, n = source + 4*shoe.count + 2*handSize, q = new Uint16Array(bin, ch.offset, source * F * 3);
    const pigment = new Uint8Array(bin, ch.offset + source * F * 6, source * 4);
    // At phase zero one arm is forward, the other behind the opposite
    // knee. Use that separation once and track the same samples thereafter.
    const palms=[[],[]], forearms=[[],[]], indices=[];
    for(let i=0;i<source;i+=3){
      const side=Number(q[i*3]/65535*span[0]+lo[0]>0);
      const cut=side ? .69 : .61;
      let remove=false;
      // The baked eye and brow blocks sink into the cheek during a
      // turn. Keep their vertices as landmarks for the painted features.
      if(pigment[4*i]===97 && pigment[4*i+1]===89 && pigment[4*i+2]===85) continue;
      if(pigment[4*i+3]===1) for(let j=i;j<i+3;j++){
        const y=q[j*3+1]/65535*span[1]+lo[1], z=q[j*3+2]/65535*span[2]+lo[2];
        if(y<=.21 || (side ? z<=0 : z>=0)) continue;
        if(y<cut) { palms[side].push(j); remove=true; }
        if(y>=cut-.012 && y<cut+.09) forearms[side].push(j);
      }
      // Discard the whole triangle if any corner belonged to the old wrist.
      if(!remove) indices.push(i,i+1,i+2);
    }
    for(let i=source;i<n;i++) indices.push(i);
    for(let side=0;side<2;side++){
      const vs=palms[side].sort((a,b)=>q[3*a+1]-q[3*b+1]);
      if(!cuffs) forearms[side]=vs.splice(Math.floor(vs.length*.76));
      vs.length=Math.ceil(vs.length*.39);
    }
    const rows = Math.ceil(n * F / TEXW), tex = new Float32Array(TEXW * rows * 4);
    for (let frame=0; frame<F; frame++) {
      const start = frame*n*4;
      const feet = [-1,1].map(() => ({x:0, z:0, low:Infinity, count:0}));
      for (let v=0; v<source; v++) {
        const i=start+v*4, src=(frame*source+v)*3;
        for (let k=0; k<3; k++) tex[i+k]=q[src+k]/65535*span[k]+lo[k];
        // Taper continuously through the collar so face, brows and hair agree.
        // The older figures stand lower in the source pack. At the
        // standard collar height their chins were still torso width.
        const y=tex[i+1], neck=older ? THREE.MathUtils.smoothstep(y,.84,.99)
          : THREE.MathUtils.smoothstep(y,.98,1.15);
        tex[i] *= 1-.46*neck;
        tex[i+2] *= 1-.46*neck;
        tex[i+1] = y*1.18 - Math.max(0,y-1.08)*.58;
        if(older) tex[i+1]+=.11*THREE.MathUtils.smoothstep(y,.75,.90)*(1-THREE.MathUtils.smoothstep(y,.93,1.11));
        const foot=feet[tex[i]<0 ? 0 : 1];
        foot.low=Math.min(foot.low,tex[i+1]);
        if (y<.13) { foot.x+=tex[i]; foot.z+=tex[i+2]; foot.count++; }
      }
      for (const [side,foot] of feet.entries()) {
        // A swinging foot may clear the ground by more than the ankle sample.
        if (!foot.count) {
          for (let v=0; v<source; v++) {
            const i=start+v*4;
            if ((tex[i]<0 ? 0 : 1)!==side || tex[i+1]>foot.low+.09) continue;
            foot.x+=tex[i]; foot.z+=tex[i+2]; foot.count++;
          }
        }
        // Bridge the open cuffs along the arm's own axis in each pose.
        const mean=vs=>new THREE.Vector3(...[0,1,2].map(k=>vs.reduce((sum,v)=>sum+tex[start+4*v+k],0)/(vs.length||1)));
        const hand=mean(palms[side]), elbow=mean(forearms[side]);
        const axis=elbow.clone().sub(hand), len=axis.length();
        axis.normalize();
        const across=new THREE.Vector3(1,0,0).cross(axis).normalize();
        const normal=axis.clone().cross(across), pt=new THREE.Vector3();
        // Rounded palm, opposed thumb and four relaxed, tapered fingers.
        const inward=side ? -1 : 1;
        const wrist=hand.clone().addScaledVector(axis,.094);
        const knuckle=start+4*(source+4*shoe.count+side*handSize);
        for(let v=0;v<handShape.length;v++){
          const [up,front,inside]=handShape[v];
          pt.copy(wrist).addScaledVector(axis,up).addScaledVector(across,front)
            .addScaledVector(normal,inward*inside).toArray(tex,knuckle+4*v);
        }
        const reach=Math.max(.06,len-.094);
        const r=cuffs ? .061 : .042;
        for(let v=0;v<part.count;v++){
          pt.copy(wrist).addScaledVector(axis,reach+r*1.44*part.getY(v))
            .addScaledVector(across,r*part.getX(v)).addScaledVector(normal,r*part.getZ(v))
            .toArray(tex,knuckle+4*(6*part.count+v));
        }
        for (let v=0; v<shoe.count; v++) {
          const j=start+(source+(side+2)*shoe.count+v)*4;
          const t=shoe.getY(v), u=(1+t)/2;
          const radius=(.032+(r-.032)*u+.006*Math.sin(u*Math.PI))/(Math.sqrt(1-t*t)||1);
          pt.copy(wrist).addScaledVector(axis,reach*(.5+.61*t))
            .addScaledVector(across,radius*shoe.getX(v)).addScaledVector(normal,radius*.94*shoe.getZ(v));
          pt.toArray(tex,j);
          const i=start+(source+side*shoe.count+v)*4;
          tex[i]=foot.x/foot.count+.084*shoe.getX(v);
          tex[i+1]=foot.low+.065*Math.max(0,shoe.getY(v)+.72);
          tex[i+2]=foot.z/foot.count+.035+.152*shoe.getZ(v);
        }
      }
    }
    const posTex = new THREE.DataTexture(tex, TEXW, rows, THREE.RGBAFormat, THREE.FloatType);
    posTex.needsUpdate = true;
    const cols = pigment;
    // Register the face in the first pose. The two outer eye/brow corners
    // define the head's own horizontal axis, including its initial yaw.
    const mask=new Float32Array(n*3);
    const eyes=[];
    const neckBand=new THREE.Vector2(2,3);
    for(let i=0;i<source;i++) if(cols[4*i]===97 && cols[4*i+1]===89 && tex[i*4+1]>1.25) eyes.push(i);
    eyes.sort((a,b)=>tex[4*a]-tex[4*b]);
    const hair=new THREE.Color();
    if(eyes.length) {
      const l=4*eyes[0],r=4*eyes.at(-1),dx=tex[r]-tex[l],dz=tex[r+2]-tex[l+2];
      const width=Math.hypot(dx,dz)||1;
      const eyeY=Math.min(...eyes.map(i=>tex[4*i+1]));
      // Blend through the collar in rest space so a stride cannot shift the joint.
      neckBand.set(eyeY-(older ? .126:.18),eyeY-(older ? .082:.116));
      for(let i=0;i<source;i++) {
        const x=tex[4*i]-(tex[l]+tex[r])*.5,z=tex[4*i+2]-(tex[l+2]+tex[r+2])*.5;
        mask.set([(x*dx+z*dz)*1.22/width,(tex[4*i+1]-eyeY)*1.16,(z*dx-x*dz)*1.22/width],i*3);
      }
      // Curve the projecting fringe back toward the cheeks. Apply the
      // same rest-space correction along each pose's own forward axis.
      const fit=[];
      for(let i=0;i<source;i++){
        const x=mask[3*i], y=mask[3*i+1], z=mask[3*i+2];
        if(cols[4*i+3]===1 && y<-.036 && y>-.255 && Math.abs(x)<.21){
          // The oversized heads were scaled down less at the chin than
          // at the eyes. Round the jaw into the neck without moving lips.
          const jaw=THREE.MathUtils.smoothstep(-y,.036,older ? .097 : .138);
          const collar=1-THREE.MathUtils.smoothstep(-y,older ? .103 : .14,older ? .139 : .195);
          const weight=jaw*collar*THREE.MathUtils.smoothstep(z,-.24,-.07);
          const side=Math.min(1,Math.abs(x)/.17);
          const pull=weight*(Math.max(0,z+.006)*.74+.012*side);
          const narrow=weight*x*(.09+.105*side);
          const lift=weight*(.004+.014*side*side);
          fit.push({i,pull:pull/1.22,narrow:narrow/1.22,drop:-lift});
          mask[3*i]-=narrow;
          mask[3*i+1]+=lift*1.16;
          mask[3*i+2]-=pull;
        }
        const rgb=cols[4*i]*65536+cols[4*i+1]*256+cols[4*i+2];
        if(!hairPalette.has(rgb) || tex[4*i+1]<1.25)continue;
        hair.setHex(rgb);
        if(z<.01 || y>.24 || ch.name==='OldClassy_Male')continue;
        const pull=(z-.01)*(.56+.31*THREE.MathUtils.smoothstep(Math.abs(x),.06,.18));
        const drop=pull*.30*THREE.MathUtils.smoothstep(y,.05,.16);
        fit.push({i,pull:pull/1.22,drop,narrow:0});
        mask[3*i+2]-=pull;
        mask[3*i+1]-=drop*1.16;
      }
      for(let frame=0;frame<F;frame++){
        const at=frame*n*4;
        const x=tex[at+r]-tex[at+l], z=tex[at+r+2]-tex[at+l+2], w=Math.hypot(x,z)||1;
        for(const {i,pull,drop,narrow} of fit){
          const j=at+4*i;
          tex[j]+=(pull*z-narrow*x)/w;
          tex[j+1]-=drop;
          tex[j+2]-=(pull*x+narrow*z)/w;
        }
      }
    }
    smoothPoses(tex,n,F);
    const g = new THREE.BufferGeometry();
    // Eye removal leaves up to 144 skipped vertices at the front. Pin
    // the indexed draw to zero with a zero-area triangle, or ANGLE can
    // rebase gl_VertexID on first draw and fetch another triangle's pose.
    if(indices[0]!==0) indices.unshift(0,0,0);
    g.setIndex(indices);
    g.setAttribute('position', new THREE.BufferAttribute(tex.slice(0, n * 4).filter((_, i) => i % 4 !== 3), 3));
    const colour = new Float32Array(n * 3), role = new Float32Array(n);
    for (let i = source; i < n; i++) {
      if(i>=source+2*shoe.count) {
        role[i]=1;
        const digit=i-source-4*shoe.count;
        if(digit>=0){
          const piece=Math.floor((digit%handSize)/part.count);
          if(piece>=1 && piece<=5){
            const v=digit%part.count;
            role[i]=1.25;
            // Local coordinates travel with the fingers through all poses.
            mask.set([part.getX(v),part.getY(v),-part.getZ(v)],i*3);
          }
        }
        continue;
      }
      const sole = shoe.getY((i-source)%shoe.count)<-.3;
      colour.set(sole ? [.48,.44,.36] : [.036,.048,.066], i*3);
    }
    for (let i = 0; i < source; i++) {
      const c = linear([cols[i * 4] / 255, cols[i * 4 + 1] / 255, cols[i * 4 + 2] / 255]);
      colour.set(c, i * 3); role[i] = cols[i * 4 + 3];
      const rgb=cols[4*i]*65536+cols[4*i+1]*256+cols[4*i+2];
      if(!role[i] && tex[4*i+1]>1.17 && hairPalette.has(rgb)) role[i]=-1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setAttribute('aFace',new THREE.BufferAttribute(mask,3));
    g.setAttribute('aRole', new THREE.BufferAttribute(role, 1));

    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.2);
    const phase = new THREE.InstancedBufferAttribute(new Float32Array(cap*4), 4);
    const skin = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    const shirt = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    for (const [k, a] of [['iPhase', phase], ['iSkin', skin], ['iShirt', shirt]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const uniforms = {neckBand:{value:neckBand}, posTex: {value: posTex}, nVerts: {value: n}, frames: {value: F}};
    // The pose: the two baked frames either side of the walker's phase, blended.
    const pose = `
      float fr = fract(iPhase.x) * frames; int f0 = int(floor(fr)); int f1 = int(mod(float(f0 + 1), frames)); float ft = fract(fr);
      int i0 = f0 * nVerts + gl_VertexID, i1 = f1 * nVerts + gl_VertexID;
      vec3 transformed = mix(texelFetch(posTex, ivec2(i0 % ${TEXW}, i0 / ${TEXW}), 0).xyz, texelFetch(posTex, ivec2(i1 % ${TEXW}, i1 / ${TEXW}), 0).xyz, ft);
      vec2 yaw=iPhase.yz*smoothstep(neckBand.x,neckBand.y,position.y);
      mat2 turn=mat2(1.+yaw.y,-yaw.x,yaw.x,1.+yaw.y);
      transformed.xz=turn*transformed.xz;`;
    const head = 'uniform sampler2D posTex; uniform int nVerts; uniform float frames; uniform vec2 neckBand; attribute vec4 iPhase;\n';
    // Both sides: the pack's figures are double-sided, open in places (hair, cuffs, collars); drawn
    // front-only, their backs left holes and the shapes looked torn (the owner: "must have a complete shape").
    const mat = new THREE.MeshToonMaterial({gradientMap: bands || null, vertexColors: true, side: THREE.DoubleSide});

    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms, {clothStyle:{value:which%4}, hairInk:{value:hair},
        parting:{value:which%3===0?-.045:.052}, fillScalp:{value:!ch.name.startsWith('Suit')}});
      s.vertexShader = head + `vec3 decodePose(float f){
        return (vec3(floor(f/65536.),mod(floor(f/256.),256.),mod(f,256.))-128.)/127.;
      }` + 'attribute vec3 aFace; varying float vBlink; varying vec3 vFace; varying vec4 vCloth; attribute float aRole; attribute vec3 iSkin, iShirt;\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', pose+`
          vec3 a=decodePose(texelFetch(posTex,ivec2(i0 % ${TEXW},i0 / ${TEXW}),0).w);
          vec3 b=decodePose(texelFetch(posTex,ivec2(i1 % ${TEXW},i1 / ${TEXW}),0).w);
          vec3 objectNormal=normalize(mix(a,b,ft)+vec3(0.,.00001,0.));
          objectNormal.xz=turn*objectNormal.xz;`)
        .replace('#include <begin_vertex>', '')
        .replace('#include <color_vertex>', `#include <color_vertex>
          vFace=aFace; vBlink=iPhase.w;
          vCloth=vec4(position.y,aRole,position.xz);
          if (aRole > .5 && aRole < 1.5) vColor = iSkin; else if (aRole > 1.5) vColor *= iShirt;`);
      s.fragmentShader='uniform float clothStyle, parting; uniform bool fillScalp; uniform vec3 hairInk; varying float vBlink; varying vec3 vFace; varying vec4 vCloth;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        // Fill the gaps between sculpted locks with a close-cropped
        // underlayer. The hairline descends at the temples and nape.
        if(fillScalp && vCloth.y>.5 && vCloth.y<1.2 && vFace.y>-.06 && vCloth.x>1.23){
          float temple=smoothstep(.11,.175,abs(vFace.x));
          float fringe=.144+.018*cos((vFace.x-parting)*23.)-.066*temple;
          float line=mix(-.052,fringe,smoothstep(-.225,-.052,vFace.z));
          float edge=vFace.y-line+.003*sin(vFace.x*170.+vFace.z*90.);
          float comb=.5+.5*cos(109.*vFace.x+43.*vFace.y+56.*vFace.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,hairInk*(.51+.20*comb),smoothstep(-.004,.005,edge));
        }
        if(vCloth.y<-.5){
          // Swept locks in head space stay attached through the entire stride.
          float sweep=vFace.x-parting+.34*vFace.z+.025*sin(12.*vFace.y);
          float strand=142.*sweep+sin(57.*sweep);
          float shine=1.-smoothstep(.006,.066,abs(vFace.y-.158+.31*abs(sweep)));
          float comb=(.5+.5*cos(strand))*(1.-smoothstep(.7,3.,fwidth(strand)));
          float root=smoothstep(-.12,.23,vFace.y);
          diffuseColor.rgb*=.53+.36*root+.22*comb+.07*sin(72.*sweep);
          diffuseColor.rgb+=vec3(.053,.033,.021)*shine*(.32+.68*comb);
        }
        if(vCloth.y>1.2 && vCloth.y<1.4){
          float nail=(1.-smoothstep(.73,1.,length((vFace.xy+vec2(0.,.59))/vec2(.42,.24))))*smoothstep(.22,.42,vFace.z);
          diffuseColor.rgb*=vec3(1.,.94,.91)*(.91+.09*smoothstep(-.6,.45,vFace.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.72,.61),.41*nail);
        }
        if (vCloth.y>.5 && vCloth.y<1.2 && vFace.z>-.075 && vFace.y>-.08 && vCloth.x>1.16) {
          vec2 uv=vec2(abs(vFace.x),vFace.y);
          float aa=clamp(fwidth(vFace.y),.001,.009);
          float cheek=1.-smoothstep(.0,.055,length((uv-vec2(.091,-.012))*vec2(.85,1.3)));
          float nose=1.-smoothstep(.003,.018,length((uv-vec2(.0,-.018))*vec2(.8,1.5)));
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.52,.45),cheek*.65+nose*.77);
          float expression=sin(31.*parting+clothStyle*1.8);
          vec2 eye=uv-vec2(.071+.003*expression,.037);
          vec3 ink=vec3(.038,.021,.016);
          float iris=length(eye*vec2(1.,(.85+.09*expression)/max(.03,1.-vBlink)));
          float lid=abs(eye.y-mix(.019,-.003,vBlink)+mix(17.,-7.,vBlink)*eye.x*eye.x);
          float lash=(1.-smoothstep(.002,.005+aa,lid))*(1.-smoothstep(.014,.023,abs(eye.x)));
          float glint=1.-smoothstep(.002,.005+aa,length(eye-vec2(-.005*sign(vFace.x),.008)));
          vec3 pupil=ink+vec3(.12,.052,.018)*smoothstep(.001,.014,-eye.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,pupil+glint*.88,(1.-smoothstep(.015-aa,.015+aa,iris))*(1.-smoothstep(.76,1.,vBlink)));
          diffuseColor.rgb=mix(diffuseColor.rgb,ink,lash);
          float brow=abs(eye.y-.049-.005*expression+7.*eye.x*eye.x+(.08+.22*expression)*eye.x);
          float width=.006+.001*cos(clothStyle*3.);
          float stroke=(1.-smoothstep(width-aa,width+aa,brow))*(1.-smoothstep(.017,.036,abs(eye.x+.002)));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(ink,hairInk,.45),stroke);
          float smile=abs(uv.y+.056-(5.+3.*expression)*uv.x*uv.x-.036*vFace.x);
          float lip=(1.-smoothstep(.002,.005+aa,smile))*(1.-smoothstep(.027,.043,uv.x));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.048,.034),lip);
          if(clothStyle>2.5){
            vec2 f=uv-vec2(.093,-.008);
            float spot=min(length(f),min(length(f-vec2(.016,.006)),length(f+vec2(.013,-.004))));
            diffuseColor.rgb*=1.-.34*(1.-smoothstep(.002,.004+aa,spot));
          }
        }
        if(vCloth.y>1.5) {
          float x=vCloth.z+.025,y=vCloth.x;
          vec3 flax=vec3(.86,.76,.58), ink=vec3(.025,.046,.069);
          // Use bind-pose depth, so the opening and buttons face forward
          // even while the shoulders twist during a stride.
          float front=smoothstep(-.015,.055,vCloth.w);
          vec3 fabric=diffuseColor.rgb;
          float seam=1.-smoothstep(.003,.009,abs(x));
          float button=1.-smoothstep(.008,.013,length(vec2(x,mod(y,.092)-.046)));
          if(clothStyle<.5) {
            // Open overshirt and a small stitched pocket.
            float edge=abs(x)-.049-.11*max(0.,y-1.);
            diffuseColor.rgb=mix(flax,diffuseColor.rgb,smoothstep(-.003,.003,edge));
            diffuseColor.rgb=mix(diffuseColor.rgb,ink,1.-smoothstep(.002,.009,abs(edge)));
            vec2 pocket=vec2(abs(x-.115),y-1.025);
            if(pocket.x<.041 && pocket.y>-.055+.32*pocket.x && pocket.y<.04){
              diffuseColor.rgb=fabric*(pocket.y>.018 ? 1.45 : .79);
              if(pocket.x>.036 || pocket.y<-.049+.32*pocket.x) diffuseColor.rgb*=.58;
              if(length(pocket-vec2(0.,.016))<.007)diffuseColor.rgb=flax;
            }
            if(edge>0. && edge<.025 && y>1.04)diffuseColor.rgb=fabric*1.52;
          } else if(clothStyle<1.5) {
            float stripe=smoothstep(.14,.28,fract((y+.21*x*x)*13.))*step(.84,y)*step(y,1.14);
            diffuseColor.rgb=mix(diffuseColor.rgb,flax,stripe*.76);
            if(y>1.14) diffuseColor.rgb*=.54;
          } else if(clothStyle<2.5) {
            diffuseColor.rgb*=mix(.68,1.15,smoothstep(.84,1.18,y));
            diffuseColor.rgb=mix(diffuseColor.rgb,ink,seam);
            diffuseColor.rgb=mix(diffuseColor.rgb,flax,button*.85);
            float collar=abs(x)-.62*(y-1.079);
            if(y>1.079 && collar>0. && collar<.04)diffuseColor.rgb=fabric*1.55;
            if(abs(x+.11)<.048 && abs(y-1.054)<.01) diffuseColor.rgb=flax;
          } else {
            float strap=1.-smoothstep(.016,.022,abs(x-(y-1.)*.7));
            float stitch=1.-smoothstep(.001,.003,abs(abs(x-(y-1.)*.7)-.013));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.065,.029)+.14*stitch,strap);
            if(abs(y-.97)<.018 && strap>.5 && front>.5) diffuseColor.rgb=flax;
          }
          if(clothStyle<.5 || (clothStyle>1.5 && clothStyle<2.5)){
            float yoke=abs(y-1.11+.23*x*x);
            diffuseColor.rgb=mix(fabric*(.78+.22*smoothstep(.0,.008,yoke)),diffuseColor.rgb,front);
          }
          float hem=1.-smoothstep(.002,.007,abs(y-.814-.04*x));
          diffuseColor.rgb*=1.-.24*hem;
        }`);
    };
    mat.customProgramCacheKey = () => 'people-figures-v7';
    // The shadow drawn in the same pose (the depth pass has its own shader).
    const depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide});
    depth.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', pose); };
    depth.customProgramCacheKey = () => 'people-figures-depth-v2';
    const mesh = new THREE.InstancedMesh(g, mat, cap);
    mesh.customDepthMaterial = depth;
    mesh.name = `People ${ch.name}`; mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true;
    // Keep zero-count batches visible during loading. Three prepares
    // both programs here instead of compiling on the first city frame.
    scene.add(mesh);
    people.push({mesh, phase, skin, shirt, n: 0});
  }
  return {
    count: people.length,
    meshes: people.map(p => p.mesh),
    begin() { for (const p of people) p.n = 0; },
    /** One walker: which figure, facing (yaw's cosine c and sine s), scale, position, walk phase, look. */
    put(which, c, s, sc, x, y, z, ph, skinPick, shirtPick, time=0, seed=0) {
      const p = people[which];
      if (p.n >= cap) return false;
      const i = p.n++, arr = p.mesh.instanceMatrix.array, o = i * 16;
      arr[o] = c * sc; arr[o + 1] = 0; arr[o + 2] = -s * sc; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = sc; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = s * sc; arr[o + 9] = 0; arr[o + 10] = c * sc; arr[o + 11] = 0; arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
      // Independent clocks keep the gesture off the footfall beat even when
      // the visible walkers are repacked into different slots each frame.
      const period=6.8+2*seed, cycle=time/period+seed;
      const local=(cycle%1)*period, interval=3+1.8*seed;
      const blink=(time+seed*interval)%interval;
      const ease=THREE.MathUtils.smoothstep;
      const angle=(Math.floor(cycle)%2 ? -.34 : .34)*ease(local,.45,.92)*(1-ease(local,1.3,2.1));
      const data=p.phase.array, j=i*4;
      data[j]=ph;
      data[j+1]=Math.sin(angle);
      data[j+2]=Math.cos(angle)-1;
      data[j+3]=ease(blink,.018,.094)*(1-ease(blink,.124,.24));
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
