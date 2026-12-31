import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {walkPoint} from '../src/world-people.js';

test('an offset walker turns gradually in both directions without crossing the pavement',()=>{
  const way={pts:[[0,0],[5,0],[5,5]],cum:[0,5,10]};
  for(const dir of [-1,1]){
    const at=d=>walkPoint(way,d,dir,.7,{});
    const a=at(4.98),b=at(5.02);
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.05);
    assert.ok(a.fx*b.fx+a.fz*b.fz>.998);
    assert.ok(Math.abs(at(5).fx-dir*Math.SQRT1_2)<1e-8);
    assert.equal(at(2).z,.7*dir);
    assert.equal(at(8).x,5-.7*dir);
  }
});

test('mapped city corners keep continuous positions and unit facing vectors',()=>{
  const {ways}=JSON.parse(readFileSync('public/scenes/core/paths.json','utf8'));
  let checked=0;
  for(const [,,flat] of ways){
    const pts=[],cum=[];
    for(let i=0;i<flat.length;i+=2){
      const a=pts.at(-1),point=[flat[i],flat[i+1]];
      const length=a?Math.hypot(a[0]-point[0],a[1]-point[1]):0;
      if(a && !length)continue;
      pts.push(point);cum.push((cum.at(-1)??0)+length);
    }
    for(let j=1;j<pts.length-1;j++){
      const epsilon=Math.min(1e-6,(cum[j]-cum[j-1])*1e-6,(cum[j+1]-cum[j])*1e-6);
      const a=walkPoint({pts,cum},cum[j]-epsilon,1,.8,{});
      const b=walkPoint({pts,cum},cum[j]+epsilon,1,.8,{});
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.0001);
      assert.ok(Math.abs(Math.hypot(b.fx,b.fz)-1)<1e-6);
      checked++;
    }
  }
  assert.ok(checked>1000);
});
