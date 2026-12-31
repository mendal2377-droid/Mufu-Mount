import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Vector3, Raycaster, DoubleSide} from 'three';
import {unpackCity} from '../../src/city-stream.js';
import {fitDongjingRoof, restoreDongjing} from '../../src/dongjing-road.js';

const read = f => readFileSync((process.argv[2] || 'public')+'/scenes/core/'+f);
const b = gunzipSync(read('stream/1_-9.bin'));
const meshes = unpackCity(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
for (const o of meshes) {
  o.updateMatrixWorld(true);
  o.material.side = DoubleSide;
}
const building = meshes.find(o => o.name === 'City_tile_1_-9_0');
const roads = meshes.filter(o => o.material.name === 'road_city');
const {walk} = JSON.parse(read('scene.json'));
const west = walk.grids.find(g => g.name === 'viaduct');
const h = new Int16Array(read('walk.bin').buffer);
const water = new Int16Array(read('water.bin').buffer);
const ray = (x,y) => new Raycaster(new Vector3(x,60,-y),new Vector3(0,-1,0));
function check() {
  let covered=0, blocked=0, mismatch=0;
  for (let x=1290; x<=1422; x++) {
    const y = 6989.03 - (x-1284.61)*8.62/187.47;
    const r = ray(x,y);
    if (r.intersectObject(building).length) covered++;
    const index = west.offset + Math.floor((y-west.y0)/4)*west.nx + Math.floor((x-west.x0)/4);
    assert.equal(water[index],walk.noWalk);
    const [road] = r.intersectObjects(roads);
    assert.ok(road);
    if (h[index] === walk.noWalk) blocked++;
    else mismatch = Math.max(mismatch,Math.abs(road.point.y-h[index]/100));
  }
  return {covered,blocked,mismatch};
}
console.log('Before',check());
assert.ok(fitDongjingRoof(building));
restoreDongjing(walk,h);
const result = check();
console.log('After',result);
assert.equal(result.covered,0);
assert.equal(result.blocked,0);
assert.ok(result.mismatch<.2);
for (const [x,y] of [[1355,6960],[1278,7025]]) {
  const hits = ray(x,y).intersectObject(building);
  assert.equal(hits.length,1);
  assert.ok(hits[0].face.normal.y>.99 && hits[0].normal.y>.99);
}
