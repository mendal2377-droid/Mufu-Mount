import {preview} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:4196,strictPort:true}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
  const page=await browser.newPage({viewport:{width:1024,height:650}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.goto('http://127.0.0.1:4196/');
  await page.waitForFunction(()=>window.__mufu?.city);
  const tag=process.argv[3];
  const start=Date.now();
  await page.evaluate(()=>{const m=window.__mufu;m.paused=true;m.city.enter('yuejiang')});
  await page.waitForFunction(()=>!!window.__mufu.city.world?.journeys,null,{timeout:240000});
  console.log('entry to full journeys ms',Date.now()-start);
  await page.evaluate(async()=>{
    const m=window.__mufu,w=m.city.world;
    await w.stream?.ensure([-4028,31,-6032],350);
    m.setClock(10,{sky:'clear',season:'summer'});
    if(w.view==='third')w.toggleView();
    m.step(8,.1);
  });
  const style=await page.addStyleTag({content:'body * {visibility:hidden!important} canvas[data-engine] {visibility:visible!important}'});
  for(const [view,x,z,pitch] of [['north',-4028,-6033,.59],['west',-4037,-6015,.43]]){
    await page.evaluate(([x,z,pitch])=>{
      const m=window.__mufu,w=m.city.world;
      w.body.set(x,w.grid.height(x,z),z);
      m.camera.rotation.set(pitch,Math.atan2(x+4018,z+6006),0,'YXZ');
      m.step(10,.1);
    },[x,z,pitch]);
    await page.screenshot({path:'test-results/shots/yuejiang-'+view+'-'+tag+'.png'});
  }
  await style.evaluate(s=>s.remove());
  const result=await page.evaluate(async()=>{
    const m=window.__mufu,w=m.city.world;
    const key=type=>document.body.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'KeyW',bubbles:true}));
    w.body.set(-4028,w.grid.height(-4028,-6036),-6036);
    m.camera.rotation.set(.55,Math.PI,0,'YXZ');
    m.step(12,.05);
    const result={detail:!!w.scene.getObjectByName('Yuejiang joinery')};
    for(const mode of ['walk','camera']){
      const times=[];
      if(mode==='walk')key('keydown');
      let prev=performance.now();
      for(let i=0;i<90;i++){
        if(mode==='camera' && i%15===0)w.toggleView();
        m.step(1,1/30);
        await new Promise(requestAnimationFrame);
        const t=performance.now();times.push(t-prev);prev=t;
      }
      key('keyup');
      times.sort((a,b)=>a-b);
      result[mode]={median:times[45],p95:times[85],max:times[89],over50:times.filter(t=>t>50).length,z:w.body.z};
    }
    return result;
  });
  console.log(result);
  assert.equal(result.detail,tag==='after');
  assert.ok(result.walk.z>-6033);
  assert.deepEqual(errors,[]);
} finally {await browser.close();await server.close()}
