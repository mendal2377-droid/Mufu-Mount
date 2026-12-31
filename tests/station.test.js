import test from 'node:test';
import assert from 'node:assert/strict';
import {stationFaces} from '../src/transit.js';

test('metro name faces the entrance and both pavements with upright readable text',()=>{
  const g=stationFaces(),{position:p,normal:n,uv}=g.attributes;
  assert.equal(g.index.count,24);
  for(const [face,x,z] of [[0,0,1],[1,-1,0],[2,1,0],[3,0,1]]){
    const i=face*4;
    assert.ok(n.getX(i)*x+n.getZ(i)*z>.999);
    // Reading left to right on a side panel runs along the local Z axis.
    assert.ok((p.getX(i+1)-p.getX(i))*z-(p.getZ(i+1)-p.getZ(i))*x>0);
    assert.ok(uv.getX(i+1)>uv.getX(i) && uv.getY(i)>uv.getY(i+2));
    for(let j=i;j<i+4;j++){
      assert.equal(uv.getY(j)<.5,face===3);
      if(face===3)assert.ok(uv.getX(j)<.125 && p.getZ(j)>2.705);
      else assert.ok(p.getY(j)>2.2);
    }
  }
});
