import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {tileScene} from '../src/mesh-tiles.js';

// Bake the same spatial partition once, before Vite copies public/. Geometry
// and collision remain in the export's local frame, including quantization.
export async function buildCity() {
  const root = 'public/scenes/core/', dir = root+'stream/';
  const [model,walk,water,trees] = ['static.glb','walk.bin','water.bin','trees.json'].map(f=>readFileSync(root+f));
  const hash = createHash('sha256');
  for (const data of [model,walk,water,trees,readFileSync('tools/build-city.mjs'),readFileSync('src/mesh-tiles.js')]) hash.update(data);
  const version = hash.digest('hex').slice(0,12);
  const manifest = dir+'index.json';
  if (existsSync(manifest)) {
    const m = JSON.parse(readFileSync(manifest));
    if (m.version===version && [...m.cells,'walk','water','trees'].every(k=>existsSync(dir+k+'.bin'))) return;
  }
  mkdirSync(dir,{recursive:true});
  const pack = (key,data)=>writeFileSync(dir+key+'.bin',gzipSync(data,{level:4}));
  // Adjacent centimetre heights tend to differ by just a few units.
  const h = new Int16Array(walk.buffer,walk.byteOffset,walk.length/2), delta = Buffer.alloc(walk.length);
  for (let i=0;i<h.length;i++) {
    const d = h[i]-(i?h[i-1]:0);
    delta[i]=d; delta[h.length+i]=d>>8;
  }
  pack('walk',delta); pack('water',water); pack('trees',trees);
  const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(model.buffer,'');
  const count = o=>(o.geometry.index || o.geometry.attributes.position).count/3;
  let before=0, after=0;
  scene.traverse(o=>{if(o.isMesh) before+=count(o);});
  const size=800;
  tileScene(scene,{size,minTris:3000,keep:o=>/^(Far|Skyline|Horizon)/.test(o.name)});
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse(o=>{
    if (!o.isMesh) return;
    after+=count(o);
    const cell = o.name.match(/_tile_(-?\d+_-?\d+)_\d+$/)?.[1] || 'global';
    if (!groups.has(cell)) groups.set(cell,[]);
    groups.get(cell).push(o);
  });
  if (before!==after) throw Error('City tiling lost triangles');
  for (const [key,meshes] of groups) {
    const parts=[];
    let offset=0;
    const records=meshes.map(o=>{
      const attrs={...o.geometry.attributes,index:o.geometry.index};
      if (attrs.color_1) delete attrs.color;
      const fields=[];
      for (const [name,a] of Object.entries(attrs)) {
        if (!a) continue;
        let arr=a.array;
        if (a.isInterleavedBufferAttribute) {
          arr=new a.data.array.constructor(a.count*a.itemSize);
          for (let i=0;i<arr.length;i++) arr[i]=a.data.array[Math.floor(i/a.itemSize)*a.data.stride+a.offset+i%a.itemSize];
        }
        fields.push([name,arr.constructor.name,a.itemSize,a.normalized,offset,arr.length]);
        const pad=(-arr.byteLength)&3;
        parts.push(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength),Buffer.alloc(pad));
        offset+=arr.byteLength+pad;
      }
      return {name:o.name,matrix:o.matrixWorld.toArray(),material:o.material.name,color:o.material.color.toArray(),fields};
    });
    const json=Buffer.from(JSON.stringify(records)),header=Buffer.alloc(4+json.length+((-json.length)&3));
    header.writeUInt32LE(json.length); json.copy(header,4);
    pack(key,Buffer.concat([header,...parts]));
  }
  writeFileSync(manifest,JSON.stringify({version,size,cells:[...groups.keys()],triangles:after}));
  console.log('City cells',groups.size,'triangles',after);
}
