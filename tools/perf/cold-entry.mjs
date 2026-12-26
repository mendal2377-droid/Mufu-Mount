import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

const [outDir,label]=process.argv.slice(2);
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4195,strictPort:true}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.text().startsWith('[city]'))console.log(m.text())});
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
  await p.addInitScript(()=>{
    localStorage.setItem('mufu-quality','balanced');
    localStorage.setItem('mufu-quality-chosen','1');
    const t=window.timings={};
    let fence;
    function sample(){
      const m=window.__mufu,w=m?.city.world;
      const picker=document.querySelector('#atlas-place');
      if(!t.click && picker?.closest('dialog').open && picker.options.length>1){
        t.map=performance.now();
        picker.value='zifeng';picker.dispatchEvent(new Event('change'));
        const go=document.querySelector('#atlas-card [data-go="now"]');
        if(!go)throw Error('No Go button');
        t.click=performance.now();go.click();
      }
      if(m && !t.engine)t.engine=performance.now();
      if(w && !t.world){
        t.world=performance.now();
        document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));
        t.start=w.body.toArray();
      }
      if(w && !t.gpu){
        const gl=m.renderer.getContext();
        if(!fence && w.body.distanceTo(m.camera.position)<30 && m.state.frames>0){
          fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
        }else if(fence && gl.getSyncParameter(fence,gl.SYNC_STATUS)===gl.SIGNALED){
          t.gpu=performance.now();gl.deleteSync(fence);
        }
      }
      if(w && !t.move && Math.hypot(w.body.x-t.start[0],w.body.z-t.start[2])>.03){
        t.move=performance.now();
        document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));
      }
      if(t.move && t.gpu){t.ready=Math.max(t.move,t.gpu);return}
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  if(process.argv.includes('--network')){
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:1250000});
  }
  if(process.argv.includes('--fallback'))await p.route('**/atlas-relief-*.bin',r=>r.fulfill({status:503,body:''}));
  await p.goto('http://127.0.0.1:4195/',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.timings.ready,null,{timeout:160000}).catch(async e=>{console.log(await p.evaluate(()=>[timings,window.__mufu?.city?.selected?.id,document.querySelector('#journey-load')?.innerText]));throw e});
  const result=await p.evaluate(()=>({...timings,clickToWalk:timings.ready-timings.click,place:__mufu.city.selected.id}));
  if(errors.length||result.place!=='zifeng')throw Error(JSON.stringify(errors));
  console.log(result);
  await writeFile('test-results/'+label+'-entry.json',JSON.stringify(result,null,2));
}finally{await browser.close();await server.httpServer.close()}
