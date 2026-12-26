import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {cityStream,heightsFromDelta,unpackLanding} from '../src/city-stream.js';

test('city heights span signed wrap, water and blocked-cell sentinels',()=>{
  const delta=new Uint8Array([255,1,255,1,127,0,255,128]);
  assert.deepEqual([...new Int16Array(heightsFromDelta(delta.buffer))],[32767,-32768,32767,0]);
});

test('landing cells share requests, stop an unloaded crossing and allow retry',async t=>{
  const hits=[];
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('.json')) return Response.json({size:800,version:'test',cells:['global','-1_0','4_0']});
    const key=url.split('/').pop().split('.')[0];
    const fail=key==='4_0'&&!hits.includes(key);
    hits.push(key);
    return fail ? new Response('',{status:503}) : new Response(gzipSync(Uint8Array.of(2,0,0,0,91,93,0,0)));
  });
  const s=await cityStream('/');
  await Promise.all([s.ensure([-400,0,200]),s.ensure([-410,0,200])]);
  assert.deepEqual(hits,['global','-1_0']);
  assert.ok(s.ready(-1,15));
  assert.ok(!s.ready(3300,200));
  await assert.rejects(s.ensure([3300,0,200]),/Missing city/);
  assert.ok(!s.ready(3300,200));
  await s.ensure([3300,0,200]);
  assert.ok(s.ready(3300,200));
  assert.deepEqual(hits,['global','-1_0','4_0','4_0']);
});

test('initial heights use absolute offsets and leave absent streets blocked',()=>{
  const header=Buffer.from(JSON.stringify({bytes:14,rows:[[1,2],[5,1]]}));
  const size=Buffer.alloc(4);
  size.writeUInt32LE(header.length);
  const data=Uint8Array.from(Buffer.concat([size,header,Buffer.of(1,0,254,255,255,127)]));
  const {heights}=unpackLanding(data.buffer,-32768);
  assert.deepEqual([...heights],[-32768,1,-2,-32768,-32768,32767,-32768]);
  assert.throws(()=>unpackLanding(data.slice(0,-1).buffer,-32768));
});

test('A queued pin shares landing requests with the renderer and retries failed water',async t=>{
  const {startLanding}=await import('../src/landing-data.js');
  const hits=[];
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('scene.json'))return Response.json({spawns:{test:{position:[400,0,400]}}});
    if(url.endsWith('index.json'))return Response.json({size:800,version:'test',cells:['0_0','global','8_8']});
    const key=url.split('/').pop().split('.')[0];
    hits.push(key);
    if(key==='water'&&hits.filter(x=>x==='water').length===1)return new Response('',{status:503});
    return new Response(gzipSync(Uint8Array.of(2,0,0,0,91,93,0,0)));
  });
  const {source}=await startLanding('test','test').ready;
  assert.deepEqual(hits,['start-test','water','0_0']);
  const stream=await cityStream('/',null,source);
  await Promise.all([stream.ensure([400,0,400],300,false),stream.read('start-test'),stream.read('water')]);
  assert.deepEqual(hits,['start-test','water','0_0','water']);
  assert.ok(stream.ready(400,400));
  assert.ok(!stream.ready(6800,6800));
});

test('Back cancels outstanding map landing requests',async t=>{
  const {startLanding}=await import('../src/landing-data.js');
  const signals=[];
  t.mock.method(globalThis,'fetch',(url,{signal})=>new Promise((resolve,reject)=>{
    signals.push(signal);
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  }));
  const landing=startLanding('test','test');
  landing.cancel();
  assert.equal(await landing.ready,null);
  assert.equal(signals.length,2);
  assert.ok(signals.every(s=>s.aborted));
});
