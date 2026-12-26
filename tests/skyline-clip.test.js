import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {clipSkyline} from '../src/skyline-clip.js';

test('only wholly covered towers are removed from the local skyline', () => {
  const shared = new THREE.BufferGeometry();
  shared.setAttribute('position', new THREE.Int16BufferAttribute([
    0,0,0, 1000,0,0, 0,1000,0,
    6000,0,0, 4500,0,0, 0,0,-6000,
  ], 3, true));
  shared.setIndex([0,1,2, 0,3,2, 0,4,2, 0,5,2]);
  const root = new THREE.Group(), part = new THREE.Mesh(shared);
  root.position.x = 100;
  part.scale.setScalar(32767 / 1000);
  root.add(part);
  clipSkyline(root, [95,105,-5,5]);
  assert.deepEqual([...part.geometry.index.array], [0,3,2, 0,4,2, 0,5,2]);
  assert.equal(shared.index.count, 12);
  assert.equal(part.geometry.attributes.position, shared.attributes.position);
});
