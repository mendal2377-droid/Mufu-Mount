import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {showInstances} from '../src/instance-upload.js';

test('empty groups skip the renderer and return with fresh transforms and colours', () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 8);
  mesh.setColorAt(0, new THREE.Color('red'));
  showInstances(mesh, 4);
  const version = mesh.instanceMatrix.version;
  showInstances(mesh, 0);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.count, 0);
  assert.equal(mesh.instanceMatrix.version, version);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(1, 2, 3));
  showInstances(mesh, 1);
  assert.equal(mesh.visible, true);
  assert.equal(mesh.count, 1);
  assert.equal(mesh.instanceMatrix.version, version + 1);
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [{start: 0, count: 16}]);
  assert.deepEqual(mesh.instanceColor.updateRanges, [{start: 0, count: 3}]);
});
