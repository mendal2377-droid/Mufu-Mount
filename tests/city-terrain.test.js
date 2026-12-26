import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cityPoint,cityRiverSurfaces} from '../src/city-geography.js';
import {createCityTerrain} from '../src/city-terrain.js';

const data=JSON.parse(fs.readFileSync(new URL('../public/city/nanjing.json',import.meta.url)));
const places=data.landmarks.map(p=>({...p,position:cityPoint(p.coord,data)}));
const rivers=cityRiverSurfaces(data);
const lakes=data.lakes.map(l=>({...l,outer:l.outer.map(r=>r.map(p=>cityPoint(p,data))),inner:l.inner.map(r=>r.map(p=>cityPoint(p,data)))}));
const terrain=createCityTerrain(places,rivers,lakes,data.boundary.map(r=>r.map(p=>cityPoint(p,data))));

test('Atlas relief gives mountain walks substantial elevation without changing geographic anchors',()=>{
  for(const id of ['zijin','niushou','qixia']){
    const p=places.find(p=>p.id===id),[x,,z]=p.position;
    assert.ok(terrain.ground(x,z)>90,id);
    assert.deepEqual(p.position,cityPoint(p.coord,data));
  }
  const mufu=terrain.hills.find(h=>h.height===138);
  assert.ok(terrain.ground(mufu.x,mufu.z)>60);
  assert.ok(terrain.ridges.length>terrain.hills.length);
});

test('A single finite terrain mesh stays bounded and walking samples match rendered triangles',()=>{
  const g=terrain.geometry,p=g.attributes.position,ids=g.index.array;
  assert.equal(terrain.stats.singleSurface,true);
  assert.ok(terrain.stats.terrainTriangles>20000&&terrain.stats.terrainTriangles<400000);
  assert.ok(Array.from(p.array).every(Number.isFinite));
  assert.ok(Array.from(g.attributes.normal.array).every(Number.isFinite));
  for(let i=0;i<ids.length;i+=Math.ceil(ids.length/900/3)*3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
    assert.ok(Math.abs(terrain.ground(x,z)-y)<.001,`surface at ${x},${z}`);
  }
});

test('Mapped river beds lie below water instead of overlapping a flat lawn',()=>{
  for(const r of rivers.filter(r=>r.width===110))for(const p of r.points.slice(1,-1)){
    assert.ok(terrain.analytic(p[0],p[2])<1.31);
    assert.equal(terrain.wet(p[0],p[2]),true);
  }
});

test('Lake islands remain dry while the surrounding basin is carved below water',()=>{
  const square=r=>[[-r,0,-r],[r,0,-r],[r,0,r],[-r,0,r],[-r,0,-r]];
  const t=createCityTerrain([],[],[{outer:[square(60)],inner:[square(20)]}],[square(128)]);
  assert.equal(t.wet(0,0),false);
  assert.equal(t.wet(40,0),true);
  assert.ok(t.analytic(40,0)<0);
  assert.ok(t.ground(0,0)>t.ground(40,0));t.geometry.dispose();
});

// Lowland entrance pads must survive the lake-shoulder treatment. Otherwise a
// hill covers the palace arches and hides Jiming's temple from the arrival path.
test('lowland landmark forecourts keep their architecture above the approach ground',()=>{
  for(const id of ['palace','jiming']){
    const [x,,z]=places.find(p=>p.id===id).position,base=terrain.ground(x,z);
    for(const dz of [20,35,50])assert.ok(terrain.ground(x,z+dz)<base+1.2,id+' approach rise');
  }
});

test('Nanjing Eye stands above mapped Jiajiang water while Jiangxinzhou remains dry',()=>{
 const point=coord=>cityPoint(coord,data);
 const [x,,z]=point(data.landmarks.find(p=>p.id==='eye').coord);
 assert.equal(terrain.wet(x,z),true);assert.ok(terrain.ground(x,z)<1.31);
 const [ix,,iz]=point([118.686,32.012]);assert.equal(terrain.wet(ix,iz),false);
});

test('Baked atlas preserves terrain buffers, normals and walking heights',async()=>{
  const {encodeRelief}=await import('../tools/build-relief.mjs');
  const {decodeRelief}=await import('../src/atlas-relief.js');
  const bytes=Uint8Array.from(encodeRelief(terrain));
  const decoded=decodeRelief(bytes.buffer);
  const restored=createCityTerrain(places,rivers,lakes,data.boundary.map(r=>r.map(p=>cityPoint(p,data))),decoded);
  assert.deepEqual(restored.stats,terrain.stats);
  for(const [key,attr] of Object.entries(terrain.geometry.attributes))
    assert.deepEqual(restored.geometry.attributes[key].array,attr.array,key);
  assert.deepEqual(restored.geometry.index.array,terrain.geometry.index.array);
  for(const {position:[x,,z]} of places) assert.equal(restored.ground(x,z),terrain.ground(x,z));
  assert.equal(decodeRelief(null),null);
  assert.equal(decodeRelief(bytes.buffer.slice(0,-1)),null);
  bytes[16+terrain.stats.terrainVertices*32+terrain.geometry.index.count]=255;
  assert.equal(decodeRelief(bytes.buffer),null);
});

test('Indexed route margins agree with full scans at grid edges and path ends',async()=>{
  const {routeClearance,distanceToLine}=await import('../src/city-geography.js');
  const routes=[{points:[[-64,0,-129],[-64,0,0],[-64,0,0],[195,0,72]]},{points:[[0,0,-88],[0,0,0]]}];
  const blocked=routeClearance(routes);
  for(let x=-128;x<=256;x+=4)for(let z=-156;z<160;z+=4)for(const d of [4.5,8,30,40])
    assert.equal(blocked(x,z,d),routes.some(r=>distanceToLine(x,z,r.points)<d));
});
