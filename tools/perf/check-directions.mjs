import {preview} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const dir=process.argv[2],before=process.argv.includes('--baseline');
const server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:4196,strictPort:true}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
 await p.goto('http://127.0.0.1:4196/');
 await p.waitForFunction(()=>window.__mufu?.city);
 await p.evaluate(()=>{const m=window.__mufu;m.paused=true;m.city.enter('zifeng')});
 await p.waitForFunction(()=>window.__mufu.city.world?.nav && window.__mufu.city.world?.transit,null,{timeout:240000});
 const result=await p.evaluate(async()=>{
  const m=window.__mufu,w=m.city.world;
  await w.stream?.ensure([1355,12,-6986],300);
  m.step(3,.1);
  const runs=w.transit.lines.filter(l=>l.runs).flatMap(l=>l.runs.map(r=>r.stops.filter(q=>q.stop.name.includes('珠江路南')).map(q=>q.stop.name)));
  const paths=[];
  for(const [x,z,tx,tz] of [[-5262,-800,-5276,-602],[-5262,-800,-5264,-775],[-460,-150,-644,-2312],[-644,-2312,-460,-150],[1430,-6982,1355,-6986]]){
   w.body.set(x,w.grid.height(x,z)??5,z);
   const r=w.nav.setWaypoint(tx,tz,{car:false});
   paths.push({requested:[tx,tz],end:r?.target,valid:r && w.grid.height(...r.target)!==null,points:r?.pts.length});
  }
  return {runs,paths};
 });
 console.log(JSON.stringify(result));
 if(!before){
  assert.equal(result.runs.length,6);
  for(const stops of result.runs)assert.deepEqual(stops,['中山路·珠江路南']);
  assert.ok(result.paths[0].valid);
  assert.deepEqual(result.paths[0].end,result.paths[0].requested);
  for(const p of result.paths.slice(2,4))assert.ok(p.valid && p.points>5);
  assert.ok(result.paths[4].valid);
  assert.deepEqual(result.paths[4].end,result.paths[4].requested);
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close();await server.close()}
