import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldNav} from '../src/world-nav.js';

test('minimap reuses terrain through turns and refreshes at travel and zoom boundaries',async t=>{
  const noop=()=>{};
  let patches=0,frames=0;
  const labels=[];
  const context={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:()=>patches++,getImageData:noop,
    setTransform:noop,clearRect:noop,save:noop,restore:noop,beginPath:noop,
    arc:noop,clip:noop,fillRect:noop,translate:noop,scale:noop,rotate:noop,
    drawImage:noop,moveTo:noop,lineTo:noop,closePath:noop,fill:noop,stroke:noop,strokeRect:noop,
    fillText:label=>labels.push(label)
  };
  const document={
    body:{append:noop,classList:{contains:()=>false}},
    createElement:()=>({setAttribute:noop,getContext(){return this.id==='minimap'?
      {...context,putImageData:()=>frames++}:{...context};}})
  };
  for(const [key,value] of Object.entries({document,window:{devicePixelRatio:1},
    fetch:async()=>({ok:true,json:()=>({ways:[]})})})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
    globalThis[key]=value;
  }
  const world={scene:{add:noop},grid:{water:()=>null,height:()=>0},
    body:{x:0,z:0},vehicle:'walk',heading:0};
  const nav=await createWorldNav({world});
  nav.show(true);
  for(let i=0;i<10;i++){
    world.body.x=i*10;
    nav.update(i,{rotation:{y:i}});
  }
  assert.equal(frames,10);
  assert.equal(patches,1);
  world.vehicle='car';
  nav.update(10);
  assert.equal(patches,2);
  world.body.z=-25;
  nav.update(10.1);
  assert.equal(patches,3);
  nav.show(false);
  world.body.x=500;
  nav.update(11);
  assert.equal(patches,3);
  nav.show(true);
  nav.update(11.1);
  assert.equal(patches,4);

  // Both markers touch the rim. The diagonal lies inside the old square
  // query but completely outside the visible disc, even while turning.
  world.vehicle='walk';
  world.body.x=world.body.z=0;
  world.transit={nearest:()=>null,stops:[{spot:[153,0]},{spot:[140,140]}],
    entrances:[{spot:[0,-154],line:{colour:'#888'}},{spot:[-140,140],line:{colour:'#444'}}]};
  labels.length=0;
  nav.update(12,{rotation:{y:Math.PI/4}});
  assert.deepEqual(labels,['B','M','N']);
});
