// Run against a production build. Hold the renderer bundle to exercise early input.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {mkdir} from 'node:fs/promises';

const server = await preview({build:{outDir:'dist-check'}, preview:{host:'127.0.0.1', port:4197, strictPort:true}});
const browser = await chromium.launch({channel:'chrome', args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true});
  const errors = [], early = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await page.addInitScript(() => Object.defineProperty(window,'indexedDB',{value:undefined}));
  const gate = Promise.withResolvers();
  await page.route('**/assets/main-*.js', async r => { await gate.promise; await r.continue(); });
  page.on('request', r => { if (/\/(world|memories|vegetation)\/|\.glb/.test(r.url())) early.push(r.url()); });
  await page.goto('http://127.0.0.1:4197/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#atlas-map[open]');
  await mkdir('test-results',{recursive:true});
  await page.screenshot({path:'test-results/phone-map.jpg'});
  const ids = await page.locator('#atlas-place option').evaluateAll(options=>options.slice(1).map(o=>o.value));
  assert.equal(ids.length,18);
  for(const id of ids){
    await page.selectOption('#atlas-place',id);
    assert.ok(await page.isVisible('#atlas-card [data-go=now]'),id);
  }
  await page.tap('[data-act=first]');
  await page.tap('[data-go=now]');
  await page.tap('#opening-place button');
  assert.ok(await page.isVisible('#atlas-map'));
  assert.deepEqual(early,[]);
  console.log('ok 18 cards, no 3D or walk requests before renderer, early Back');
  await page.tap('[data-act=first]');
  await page.tap('[data-go=now]');
  gate.resolve();
  await page.waitForFunction(()=>window.__mufu?.city,null,{timeout:150000});
  await page.evaluate(()=>{window.__mufu.paused=true});
  await page.waitForFunction(()=>window.__mufu.city.world?.id==='zhongshan',null,{timeout:150000});
  await page.evaluate(()=>{const m=window.__mufu;m.city.enter('zhongshan');});
  await page.waitForFunction(()=>window.__mufu.city.world?.body);
  await page.evaluate(()=>window.__mufu.step(2,.1));
  await page.screenshot({path:'test-results/phone-walk.jpg'});
  const arrow=page.locator('[data-move=forward]');
  assert.ok(await arrow.isVisible());
  const rect=await arrow.boundingBox();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.mouse.down();
  const moved=await page.evaluate(()=>{const m=window.__mufu,b=m.city.world.body,was=b.clone();m.step(5,.1);return was.distanceTo(b)});
  await page.mouse.up();
  assert.ok(moved>.1);
  console.log('ok visible walk control moved',moved);
  await page.tap('#walk-camera');
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#album-temporary a')]);
  assert.match(file.suggestedFilename(),/jpg$/);
  assert.equal(await file.failure(),null);
  console.log('ok queued entry, denied storage and JPEG download');
  await page.click('#album-close');
  await page.evaluate(()=>window.__mufu.city.showPlan());
  await page.waitForSelector('#atlas-map[open]');
  assert.match(await page.textContent('[data-act=first]'), /Return to Zhongshan/i);
  await page.setViewportSize({width:1024,height:640});
  await page.evaluate(()=>{window.__mufu.city.enter('mufu',{walk:true})});
  await page.waitForSelector('#access-0',{timeout:150000});
  await page.evaluate(()=>window.__mufu.step(3,.1));
  await page.click('#access-0',{timeout:8000});
  assert.ok(await page.evaluate(()=>window.__mufu.state.playing));
  assert.deepEqual(errors,[]);
  console.log('ok Mufu entrance at 1024 x 640');
} finally { await browser.close();server.httpServer.close(); }
