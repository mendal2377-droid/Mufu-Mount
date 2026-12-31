import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {indexFronts,streetFronts} from '../src/street-fronts.js';
import {displayGeometry} from '../src/shop-windows.js';

test('large frontage batches keep their own colours and transforms across refits',()=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,28,0,0,0,0,30,0,0],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,-27,0,1,30,1],2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(12).fill(.2),4));
  g.setIndex(Array.from({length:240},(_,i)=>i%3));
  const wall=new THREE.Mesh(g),eye=new THREE.Vector3(15,1,8);
  const batch=streetFronts(wall,new THREE.MeshBasicMaterial(),eye);
  assert.ok(batch.count>2048);
  const matrices=batch.instanceMatrix.array.slice(), colours=batch.instanceColor.array.slice();
  wall.position.x=17;
  wall.updateMatrixWorld();
  indexFronts(wall);
  const next=streetFronts(wall,batch.material,eye);
  assert.notEqual(next.instanceMatrix.array[12],matrices[12]);
  assert.deepEqual(batch.instanceMatrix.array,matrices);
  assert.deepEqual(batch.instanceColor.array,colours);
});

test('street view restores hidden wall transforms and colours after a turn',()=>{
  const geometry=new THREE.BufferGeometry(),positions=[],uv=[],indices=[];
  for(let i=0;i<12;i++){
    const x=(i%6)*40,z=i<6?0:-20;
    positions.push(x,28,z,x,0,z,x+30,0,z);
    uv.push(0,-27,0,1,30,1);
    indices.push(i*3,i*3+1,i*3+2);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Array(indices.length*4).fill(.2),4));
  geometry.setIndex(indices);
  const batch=streetFronts(new THREE.Mesh(geometry),new THREE.MeshBasicMaterial(),new THREE.Vector3(100,0,10));
  const all=batch.count, transforms=batch.instanceMatrix.array.slice(), colors=batch.instanceColor.array.slice();
  const sphere=batch.boundingSphere.clone();
  const camera=new THREE.OrthographicCamera(-16,16,34,-2,.1,80);
  function look(x){
    camera.position.set(x,0,20);
    camera.updateMatrixWorld();
    batch.fitView(new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)));
  }
  look(-100);
  assert.equal(batch.count,0);
  look(95);
  assert.ok(batch.count>0 && batch.count<all);
  for(let i=0;i<batch.count;i++)assert.ok(Math.abs(batch.instanceMatrix.array[i*16+12]-95)<16);
  const version=batch.instanceMatrix.version;
  look(96);
  assert.equal(batch.instanceMatrix.version,version);
  look(135);
  assert.ok(batch.instanceMatrix.version>version);
  batch.fitView(null);
  assert.equal(batch.count,all);
  assert.deepEqual(batch.instanceMatrix.array,transforms);
  assert.deepEqual(batch.instanceColor.array,colors);
  assert.ok(batch.boundingSphere.equals(sphere));
});

test('projecting balconies and roof screens stay local and repeat on return',()=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,28,0,0,0,0,30,0,0],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,-27,0,1,30,1],2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(12).fill(.2),4));
  g.setIndex([0,1,2]);
  const wall=new THREE.Mesh(g), material=new THREE.MeshBasicMaterial();
  const visit=z=>streetFronts(wall,material,new THREE.Vector3(15,1,z));
  const near=visit(8),far=visit(95);
  assert.ok(near.count>far.count);
  near.computeBoundingBox();
  assert.ok(near.boundingBox.max.y>29 && near.boundingBox.max.z>1.35);
  assert.equal(near.children.length,0);
  assert.deepEqual(near.instanceMatrix.array,visit(8).instanceMatrix.array);
});

test('shop fabric faces both street and pavement and stays in its atlas row',()=>{
  const panel={a:new THREE.Vector3(),x:0,z:1,start:2,base:0,w:6,style:5};
  const g=displayGeometry([panel,{...panel,transom:true}]);
  g.computeVertexNormals();
  const {normal,uv,position}=g.attributes;
  assert.equal(position.count,30);
  assert.ok(normal.getY(6)>0 && normal.getY(12)<0);
  assert.ok(normal.getX(18)<0 && position.getY(18)>2.3);
  for(let i=0;i<uv.count;i++){
    assert.ok(uv.getY(i)>0 && uv.getY(i)<1/6);
    assert.equal(uv.getX(i)<768/896,i<6);
  }
});

test('rotated street trim follows the exported wall and survives a round trip',()=>{
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,8,0,0,0,0,10,0,0],3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,-7,0,1,10,1],2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Array(12).fill(0),4));
  geometry.setIndex([0,1,2]);
  const wall=new THREE.Mesh(geometry), material=new THREE.MeshBasicMaterial();
  wall.rotation.y=Math.PI/3;
  wall.position.set(132,5,181);
  wall.updateMatrixWorld(true);
  const indexed=indexFronts(wall);
  assert.equal(indexed.length,1);
  const eye=wall.position.clone();
  const first=streetFronts(wall,material,eye);
  assert.equal(streetFronts(wall,material,new THREE.Vector3(500,0,500)),undefined);
  const next=streetFronts(wall,material,eye);
  assert.deepEqual(first.instanceMatrix.array,next.instanceMatrix.array);
  assert.deepEqual(first.instanceColor.array,next.instanceColor.array);
  const expected=new THREE.Vector3(5,7.76,.09).applyMatrix4(wall.matrixWorld);
  const matrix=new THREE.Matrix4();
  first.getMatrixAt(0,matrix);
  assert.ok(expected.distanceTo(new THREE.Vector3().setFromMatrixPosition(matrix))<.00002);
  const tangent=new THREE.Vector3(1,0,0);
  assert.ok(tangent.clone().transformDirection(matrix).distanceTo(tangent.transformDirection(wall.matrixWorld))<.00001);
});
