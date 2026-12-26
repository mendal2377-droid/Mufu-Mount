// Entry after the atlas is ready, using the protocol in design/ARRIVAL-RESULTS.md.
// For the entire visit from navigation use cold-entry.mjs.
import {basename} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {preview} from 'vite';
import {chromium} from '@playwright/test';

const [outDir,place='zifeng']=process.argv.slice(2);
const motion=process.env.MOTION||'reduce';
const stem='test-results/'+basename(outDir)+(place!=='zifeng'?'-'+place:motion==='no-preference'?'-normal':'')+(process.env.RUN_ID||'')+'-entry';
await mkdir('test-results',{recursive:true});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4194,strictPort:true}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:motion});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
  await p.addInitScript(()=>{
    localStorage.setItem('mufu-quality','balanced');
    localStorage.setItem('mufu-quality-chosen','1');
  });
  await p.goto('http://127.0.0.1:4194/',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.__mufu?.city?.atlas,null,{timeout:180000});
  await p.evaluate(async()=>{window.__mufu.paused=true;await window.__mufu.city.atlas.ready;});
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:1250000});
  const {jpg,...result}=await p.evaluate(async id=>{
    const m=window.__mufu;
    m.city.atlas.pick(id);
    performance.clearResourceTimings();
    const start=performance.now();
    document.querySelector('#atlas-card [data-go="now"]').click();
    while(!m.city.world?.body){
      if(performance.now()-start>150000||document.querySelector('#journey-load button:last-child:not([hidden])'))
        throw Error('Unable to enter '+id);
      await new Promise(requestAnimationFrame);
    }
    const ready=performance.now()-start,w=m.city.world,origin=w.body.clone();
    const key=type=>document.body.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'w',bubbles:true}));
    key('keydown');m.step(3,.1);key('keyup');
    const gl=m.renderer.getContext();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    const ms=performance.now()-start;
    const files=performance.getEntriesByType('resource').filter(r=>r.startTime>=start)
      .map(r=>[new URL(r.name).pathname,r.transferSize]);
    return {ready,ms,gliding:w.gliding,distance:w.body.distanceTo(origin),
      bytes:files.reduce((sum,f)=>sum+f[1],0),files,jpg:m.renderer.domElement.toDataURL('image/jpeg',.9)};
  },place);
  console.log(result);
  if(errors.length||!result.distance)throw Error(errors.join(' ')||'No movement');
  await writeFile(stem+'.json',JSON.stringify(result,null,2));
  await writeFile(stem+'.jpg',Buffer.from(jpg.split(',')[1],'base64'));
}finally{await browser.close();await server.httpServer.close()}
