import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {courtyard,inWutangBed} from '../src/wutang-courtyard.js';

test('Wutang leaves the postcard approach and doorway clear at walking height',()=>{
  const group=courtyard();
  group.updateMatrixWorld(true);
  const start=new Vector3(-1168,23.45,-7655);
  const end=new Vector3(-1159.5,24,-7653);
  const ray=new Raycaster(start,end.clone().sub(start).normalize(),0,start.distanceTo(end));
  assert.equal(ray.intersectObject(group).length,0);
  for(let i=0;i<=40;i++){
    const p=start.clone().lerp(end,i/40);
    assert.equal(inWutangBed(p.x,p.z),false);
  }
  assert.ok(group.children.length<=7);
  assert.ok(group.children.every(o=>!o.castShadow));
});

test('The two Wutang planters block movement where their trunks stand',()=>{
  const group=courtyard();
  group.updateMatrixWorld(true);
  for(const [x,z] of [[-1162.6,-7659.3],[-1163,-7648]]){
    assert.ok(inWutangBed(x,z));
    const ray=new Raycaster(new Vector3(x,24,z-1),new Vector3(0,0,1),0,1.1);
    assert.ok(ray.intersectObject(group).length);
    assert.equal(inWutangBed(x-1.6,z),false);
  }
});
