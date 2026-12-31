import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {treeBatch, treeInstances} from '../src/tree-view.js';
import {treeGeometry} from '../src/landmark-world.js';

test('avenue trees keep stable forks and seasonal colour on leaves only',()=>{
  const spec={h:14,r:5,crown:'#5E8F3A',trunk:'#5A4636',lobes:5};
  const bark=new THREE.Color(spec.trunk);
  for(const hang of [false,true]){
    const make=()=>treeGeometry({...spec,hang},186,true);
    const tree=make(),{position,crown,color,normal}=tree.attributes;
    assert.deepEqual(position.array,make().attributes.position.array);
    assert.ok(position.count/3<=160);
    let low=Infinity,forks=0;
    const shades=new Set();
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5);
      if(crown.getX(i)){
        low=Math.min(low,position.getY(i));
        shades.add(color.getY(i));
      }else{
        assert.ok(Math.abs(color.getY(i)-bark.g)<1e-6);
        if(Math.hypot(position.getX(i),position.getZ(i))>spec.r*.3)forks++;
      }
    }
    assert.ok(forks>0 && shades.size>4);
    assert.ok(hang ? low<spec.h*.45 : low>spec.h*.45);
  }
});

test('a narrow ginkgo trunk reaches the upper canopy',()=>{
  const spec={h:15,r:3.4,crown:'#8DB34A',trunk:'#6B5A48'};
  const {position,crown}=treeGeometry(spec,203,true).attributes;
  let leader=0;
  for(let i=0;i<position.count;i++){
    if(!crown.getX(i) && Math.hypot(position.getX(i),position.getZ(i))<spec.r*.1)
      leader=Math.max(leader,position.getY(i));
  }
  assert.ok(leader>spec.h*.8-spec.r*.4);
});

test('Repacking and masking crowns does not overwrite the complete forest', () => {
  const packed = treeInstances(3);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
  const reference = new THREE.InstancedMesh(mesh.geometry, mesh.material, 3);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i=0;i<3;i++) {
    m.makeRotationY(i / 3).setPosition(1.234+i, 2, -3);
    c.setScalar(.91+i/20);
    packed.set(i, m, c);
    reference.setMatrixAt(i, m);
    reference.setColorAt(i, c);
  }
  packed.restore(mesh);
  mesh.setMatrixAt(0, m.makeScale(0,0,0));
  mesh.setColorAt(2, c.setScalar(0));
  packed.restore(mesh);
  assert.deepEqual(mesh.instanceMatrix.array, reference.instanceMatrix.array);
  assert.deepEqual(mesh.instanceColor.array, reference.instanceColor.array);
});

test('Turning preserves tree colours and order, including after an empty view', () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
  const batch = treeBatch(mesh);
  const mats = [-20, 0, 20].map(x => new THREE.Matrix4().makeTranslation(x, 0, -10));
  const cols = [0xff0000, 0x00ff00, 0x0000ff].map(x => new THREE.Color(x));
  const instances = treeInstances(3);
  mats.forEach((m,i)=>instances.set(i,m,cols[i]));
  batch.indices.set([0, 1, 2]);
  batch.count = 3;
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 100);
  const view = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const check = (frustum, expected) => {
    batch.draw(frustum, instances);
    assert.equal(mesh.visible, !!expected.length);
    assert.equal(mesh.count, expected.length);
    expected.forEach((id, i) => {
      const c = new THREE.Color(), m = new THREE.Matrix4();
      mesh.getMatrixAt(i, m);
      mesh.getColorAt(i, c);
      assert.ok(c.equals(cols[id]));
      assert.ok(m.equals(mats[id]));
    });
  };
  check(null, [0, 1, 2]);
  check(view, [1]);
  const version = mesh.instanceMatrix.version;
  check(view, [1]);
  assert.equal(mesh.instanceMatrix.version, version);
  batch.indices.set([0, 2]);
  batch.count = 2;
  check(view, []);
  check(null, [0, 2]);
  batch.indices.set([2, 1, 0]);
  batch.count = 3;
  check(view, [1]);
  check(null, [2, 1, 0]);
});

test('Wind and the full billboard corner count at the edge of the lens', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute([3, 4], 2));
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 1);
  const batch = treeBatch(mesh);
  batch.count = 1;
  const m = new THREE.Matrix4().makeScale(2, 2, 2);
  const half = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const view = {intersectsSphere: s => half.distanceToSphere(s) + 2*s.radius >= 0};
  for (const x of [-12, -13]) {
    const instances = treeInstances(1);
    instances.set(0,m.setPosition(x, 0, 0),new THREE.Color());
    batch.draw(view, instances);
    assert.equal(mesh.count, x === -12 ? 1 : 0);
  }
});
