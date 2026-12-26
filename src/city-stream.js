import {openCells} from './landing-data.js';
import * as THREE from 'three';

export function unpackLanding(data,noWalk) {
  const size=new DataView(data).getUint32(0,true);
  const local=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  const heights=new Int16Array(local.bytes/2).fill(noWalk);
  const bytes=new Uint8Array(heights.buffer);
  let at=4+size;
  for(const [index,n] of local.rows){
    bytes.set(new Uint8Array(data,at,n*2),index*2);
    at+=n*2;
  }
  if(at!==data.byteLength) throw Error('Incomplete landing');
  return {...local,heights};
}

export function heightsFromDelta(data) {
  const d=new Uint8Array(data), heights=new Int16Array(d.length/2);
  let y=0;
  for(let i=0;i<heights.length;i++) heights[i]=y=(y+d[i]+(d[i+heights.length]<<8))&65535;
  return heights.buffer;
}

const types={Float32Array,Int16Array,Int8Array,Uint16Array,Uint32Array,Uint8Array};
export function unpackCity(data) {
  const length=new DataView(data).getUint32(0,true), base=4+((length+3)&~3);
  const records=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,length)));
  return records.map(({name,matrix,material,color,fields})=>{
    const g=new THREE.BufferGeometry();
    for(const [key,type,size,normalized,offset,count] of fields) {
      const attr=new THREE.BufferAttribute(new types[type](data,base+offset,count),size,normalized);
      if(key==='index') g.setIndex(attr);
      else g.setAttribute(key,attr);
    }
    const o=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:new THREE.Color().fromArray(color)}));
    o.name=name; o.material.name=material;
    o.matrix.fromArray(matrix); o.matrixAutoUpdate=false;
    if(name.includes('_tile_')) {o.userData.tileOf=name; g.computeBoundingSphere();}
    return o;
  });
}

export async function cityStream(base,progress,source) {
  const {cells,size,nearby,read}=source || await openCells(base);
  const scene=new THREE.Group(), jobs=new Map(), cooldown=new Map();
  const loaded=new Set(), known=new Set(cells);
  function ready(x,z) {
    const key=Math.floor(x/size)+'_'+Math.floor(z/size);
    return !known.has(key)||loaded.has(key);
  }
  const stream={scene,read,ensure,update,ready,prepare:null};
  function request(key) {
    if(!jobs.has(key)) jobs.set(key,read(key).then(data=>{
      for(const mesh of unpackCity(data)) {
        scene.add(mesh);
        stream.prepare?.(mesh);
      }
      cooldown.delete(key); loaded.add(key);
    }).catch(e=>{jobs.delete(key);throw e;}));
    return jobs.get(key);
  }
  // Await a complete neighbourhood on *every* pin change, even on a cached world.
  function ensure([x,,z],range=850,global=true) {
    let n=0;
    const keys=nearby(x,z,range).map(c=>c.key);
    if(global) keys.unshift('global');
    return Promise.all(keys.map(key=>request(key).then(()=>progress?.(++n/keys.length))));
  }
  let busy=0, settled=null;
  function update(eye,range) {
    if(busy>=3 || (settled && range===settled.range && Math.hypot(eye.x-settled.x,eye.z-settled.z)<90)) return;
    settled=null;
    for(const {key} of nearby(eye.x,eye.z,range)) {
      if(jobs.has(key)||performance.now()<cooldown.get(key)) continue;
      busy++;
      request(key).catch(e=>{cooldown.set(key,performance.now()+5000);console.warn(e);}).finally(()=>busy--);
      if(busy>=3) break;
    }
    if(!busy && !cooldown.size) settled={x:eye.x,z:eye.z,range};
  }
  return stream;
}
