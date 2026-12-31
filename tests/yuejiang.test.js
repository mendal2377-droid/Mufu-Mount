import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4, Vector3} from 'three';
import {yuejiangJoinery} from '../src/yuejiang-joinery.js';

test('Yuejiang side panels stay inside the columns and leave the original entrances clear', t=>{
  let lettering;
  t.after(()=>{delete globalThis.document;});
  globalThis.document={createElement:()=>({
    getContext:()=>({fillRect(){},fillText(text){lettering=text;}})
  })};
  const group=yuejiangJoinery();
  const [panels,sign]=group.children;
  assert.equal(group.children.length,2);
  assert.equal(lettering.replaceAll(' ',''),'阅江楼');
  assert.equal(panels.count,550);
  const m=new Matrix4(),p=new Vector3();
  for(let i=0;i<panels.count;i++){
    panels.getMatrixAt(i,m);
    p.setFromMatrixPosition(m);
    const width=p.y<10?24:p.y<21?19.5:p.y<31?15.5:11.5;
    assert.ok(Math.abs(p.x)+m.elements[0]/2 < width/2);
    assert.ok(Math.abs(p.x)-m.elements[0]/2 >= width/2-.81);
  }
  const world=group.localToWorld(sign.position.clone());
  assert.ok(world.z < -6016 && Math.abs(world.y-41.63)<.01);
});
