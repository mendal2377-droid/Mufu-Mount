import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createXuanwuLife} from '../src/xuanwu-life.js';

test('Lake signs follow the haze, return on approach and keep both full-sized faces', t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  globalThis.document = {createElement: () => ({
    getContext: () => ({fillRect() {}, strokeRect() {}, fillText() {}}),
  })};
  const scene = new THREE.Scene();
  const life = createXuanwuLife(scene, {
    nearest: (_, x, z) => [x, z], heightAt: () => 0, waterAt: () => 0, shared: {},
  });
  const signs = scene.getObjectByName('Xuanwu life').children.filter(o => o.isGroup);
  assert.equal(signs.length, 10);
  const eye = new THREE.Vector3();
  life.cullSigns(eye, 2000);
  assert.ok(signs.every(o => !o.visible));
  for (const sign of signs) {
    const texture = sign.children[0].material.map;
    assert.equal(sign.children[1].material.map, texture);
    assert.deepEqual([texture.image.width, texture.image.height], [1024, 420]);
    eye.copy(sign.position);
    eye.x += 2040;
    life.cullSigns(eye, 2000);
    assert.ok(sign.visible);
    eye.x += 20;
    life.cullSigns(eye, 2000);
    assert.ok(!sign.visible);
    life.cullSigns(sign.position, 400);
    assert.ok(sign.visible);
    assert.equal(sign.children[0].material.map, texture);
  }
  life.cullSigns(eye, Infinity);
  assert.ok(signs.every(o => o.visible));
});
