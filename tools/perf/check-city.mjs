// Run after a Vite build. Audit every emitted cell with the browser's decoder.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {unpackCity,heightsFromDelta,unpackLanding} from '../../src/city-stream.js';
import {WORLDS} from '../../src/destinations.js';
import {streetFronts} from '../../src/street-fronts.js';
import {MeshBasicMaterial} from 'three';
const root=(process.argv[2]||'dist')+'/scenes/core/';
const raw=key=>readFileSync(root+key);
const read=key=>gunzipSync(raw('stream/'+key+'.bin'));
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const {cells,triangles}=JSON.parse(raw('stream/index.json'));
assert.ok(Buffer.from(heightsFromDelta(buffer(read('walk')))).equals(raw('walk.bin')));
assert.ok(read('water').equals(raw('water.bin')));
assert.ok(read('trees').equals(raw('trees.json')));
const original=raw('walk.bin'), meta=JSON.parse(raw('scene.json'));
const forest=JSON.parse(raw('trees.json'));
for(const [id,p] of Object.entries(WORLDS)){
  if(p.world!=='core') continue;
  const local=unpackLanding(buffer(read('start-'+id)),meta.walk.noWalk);
  const a=Buffer.from(local.heights.buffer);
  assert.equal(a.length,original.length);
  let count=0;
  for(const [offset,n] of local.rows){
    count+=n;
    assert.ok(a.subarray(offset*2,(offset+n)*2).equals(original.subarray(offset*2,(offset+n)*2)));
  }
  assert.ok(count>0);
  const expected=forest.filter(t=>Math.hypot(t[1]-local.x,t[3]-local.z)<470);
  assert.equal(local.trees.length,expected.length);
  // JSON.stringify normalizes negative zero. Compare numeric coordinates.
  expected.forEach((t,i)=>assert.ok(local.trees[i].length===t.length && t.every((v,j)=>v===local.trees[i][j])));
  console.log(id,count,'exact heights',local.trees.length,'exact trees');
}
let total=0,parts=0;
const material=new MeshBasicMaterial();
for (const key of cells) {
  for (const mesh of unpackCity(buffer(read(key)))) {
    const g=mesh.geometry;
    total+=(g.index||g.attributes.position).count/3;
    g.computeBoundingSphere();
    assert.ok(Number.isFinite(g.boundingSphere.radius));
    if(mesh.material.name==='facade') {
      if(g.attributes.color_1) g.setAttribute('color',g.attributes.color_1);
      mesh.updateMatrixWorld(true);
      const trim=streetFronts(mesh,material);
      if(trim) {
        assert.ok(trim.instanceMatrix.array.every(Number.isFinite));
        parts+=trim.count;
      }
    }
  }
}
assert.equal(total,triangles);
assert.ok(parts>0);
console.log({cells:cells.length,total,parts,grids:'exact',trees:'exact'});
