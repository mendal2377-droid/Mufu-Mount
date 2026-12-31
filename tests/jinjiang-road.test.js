import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Raycaster, Vector3, MeshBasicMaterial} from 'three';
import {jinjiangRoad, restoreJinjiang} from '../src/jinjiang-road.js';

test('Jinjiang Road has continuous asphalt and matching ground across the west margin', () => {
  const read = file => readFileSync('public/scenes/core/'+file);
  const {walk} = JSON.parse(read('scene.json'));
  const heights = new Int16Array(read('walk.bin').buffer);
  const water = new Int16Array(read('water.bin').buffer);
  const west = walk.grids.find(g => g.name === 'west');
  const cell = (x,y) => west.offset + Math.floor((y-west.y0)/4)*west.nx + Math.floor((x-west.x0)/4);
  const road = jinjiangRoad(({name}) => new MeshBasicMaterial({name}));
  restoreJinjiang(walk,heights);
  // Independent samples from way 96673809, including the tile boundary.
  const points = [[-5288.02,367.61],[-5279.18,511.31],[-5274.12,653.09],[-5263.58,772.89]];
  let last;
  for (let y=498; y<=772; y++) {
    const i = points.findIndex(p => p[1]>=y);
    const [x0,y0] = points[i-1], [x1,y1] = points[i];
    const x = x0+(x1-x0)*(y-y0)/(y1-y0);
    if (x < west.x0) continue;
    const index = cell(x,y), h = heights[index];
    assert.equal(water[index],walk.noWalk);
    assert.equal(h & 1,1,'missing road at '+y);
    const ray = new Raycaster(new Vector3(x,20,-y),new Vector3(0,-1,0));
    const [hit] = ray.intersectObject(road);
    assert.equal(hit?.object.material.name,'road_city');
    assert.ok(Math.abs(h/100-hit.point.y)<.08,'surface mismatch at '+y);
    if (last !== undefined) assert.ok(Math.abs(last-h)<=12);
    last = h;
  }
  assert.equal(heights[cell(-5278,754)],walk.noWalk);
  const pin = cell(-5276,602);
  heights[pin] = 450;
  restoreJinjiang(walk,heights);
  assert.equal(heights[pin],450);
});
