import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {installJourney,legRunner} from './journey-kit.mjs';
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
  await page.evaluate(()=>{const m=window.__mufu;m.paused=true;m.city.enter('zifeng')});
  await page.waitForFunction(()=>!!window.__mufu.city.world?.journeys,null,{timeout:240000});
  await page.evaluate(()=>window.__mufu.city.journeys());
  await page.locator('[data-id="wutang"] button').click();
  await page.waitForFunction(()=>window.__mufu.city.world?.body.z < -7800,null,{timeout:120000});
  await installJourney(page);
  const start=await page.evaluate(()=>{
    const m=window.__mufu,w=m.city.world;m.step(4,.1);
    return [w.body.x,w.body.z];
  });
  console.log('Square',start);
  assert.deepEqual(await page.evaluate(()=>{
    const m=window.__mufu;
    return [m.city.nearView?.pc.id,m.city.world.scene.getObjectByName('Postcard wutang-square').visible];
  }),['wutang-square',false]);
  await page.screenshot({path:'test-results/shots/wutang-square.png'});
  const leg=legRunner(page,{legs:[]});
  const end=await leg('Village',start,[-1168,-7655],'walk',1500);
  assert.ok(end.done);
  const result=await page.evaluate(()=>{
    const m=window.__mufu,w=m.city.world;
    // The shared route runner stops within six metres of the last cell.
    // Continue into postcard range using the same walking controls.
    const key=type=>document.body.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'KeyW',bubbles:true}));
    key('keydown');
    for(let i=0;i<80 && Math.hypot(w.body.x+1168,w.body.z+7655)>1;i++){
      m.camera.rotation.set(0,Math.atan2(w.body.x+1168,w.body.z+7655),0,'YXZ');
      m.step(1,.1);
    }
    key('keyup');
    m.camera.rotation.set(0,Math.atan2(w.body.x+1158.65,w.body.z+7653.43),0,'YXZ');
    m.step(5,.1);
    return [w.journeys.view().find(j=>j.id==='wutang').done,!!w.scene.getObjectByName('Wutang Village'),m.city.nearView?.pc.id];
  });
  await page.screenshot({path:'test-results/shots/wutang-village.png'});
  console.log(result,errors);
  assert.deepEqual(result,[3,true,'wutang-village']);
  assert.deepEqual(errors,[]);
} finally {await browser.close();await server.close()}
