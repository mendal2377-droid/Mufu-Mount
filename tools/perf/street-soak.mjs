// Simulate thirty minutes between two loaded neighbourhoods. Step all
// systems at 5 Hz and sample the renderer every two simulation seconds.
// This is a resource lifetime check, never a frame rate measurement.
import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const [outDir,label='street']=process.argv.slice(2);
await mkdir('test-results',{recursive:true});
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4193,strictPort:true}});
const args=['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11'];
// Diagnostic control for stalls in DXGISwapChainImageBacking::Present.
// Keep ANGLE and WebGL on the GPU. Only the disposable test browser gets the flag.
if(process.env.NO_DCOMP)args.push('--disable-direct-composition');
const browser=await chromium.launch({channel:'chrome',args});
if(process.env.STREET_TRACE){
  const session=await browser.newBrowserCDPSession();
  const {gpu}=await session.send('SystemInfo.getInfo');
  console.log('Presentation',gpu.auxAttributes.directComposition,gpu.auxAttributes.glRenderer);
  await session.detach();
}
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[],samples=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.addInitScript(()=>{
    localStorage.setItem('mufu-quality','balanced');
    localStorage.setItem('mufu-quality-chosen','1');
  });
  await page.goto('http://127.0.0.1:4193/',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__mufu?.city?.atlas,null,{timeout:180000});
  await page.evaluate(()=>window.__mufu.city.enter('zifeng'));
  await page.waitForFunction(()=>{
    const w=window.__mufu.city.world;
    return w?.people?.figures && w.traffic && w.taxi && w.nav;
  },null,{timeout:300000});
  const cdp=await page.context().newCDPSession(page);
  await page.evaluate(async()=>{
    const m=window.__mufu,w=m.city.world;
    m.paused=true;
    m.setClock(11,{sky:'clear',season:'summer'});
    for(const place of ['gulou','xinjiekou'])await w.stream.ensure(w.spawn(place).feet,3800);
    document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}));
  });
  // REALTIME=1 measures actual RAF intervals with every frame rendered.
  // Start once and keep moving. A turn every few seconds helps free a
  // walker against a wall. Report distance so blocked walks are visible.
  if(process.env.REALTIME){
    await page.evaluate(stationary=>{
      const m=window.__mufu,w=m.city.world;
      if(stationary)document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w',bubbles:true}));
      const s=w.spawn('xinjiekou');
      w.placeAt(s);
      m.camera.position.fromArray(s.position);m.camera.lookAt(...s.look);
      m.step(2,1/60);
    },!!process.env.STATIONARY);
    const minutes=Number(process.env.MINUTES||10);
    if(!Number.isSafeInteger(minutes)||minutes<1)throw Error('Invalid MINUTES');
    const trace=!!process.env.STREET_TRACE;
    if(process.env.ALLOC)await cdp.send('HeapProfiler.startSampling',{
      samplingInterval:65536,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true
    });
    const events=[];
    if(trace){
      cdp.on('Tracing.dataCollected',({value})=>{
        for(const e of value){
          if(e.name==='thread_name')events.push([e.tid,e.args.name]);
          else if(e.name.startsWith('walk-start-')||e.dur>=3000)
            events.push([e.tid,e.name,e.ts,e.dur]);
        }
      });
      await cdp.send('Tracing.start',{categories:'gpu,viz,cc,blink.user_timing,devtools.timeline',
        options:'record-continuously'});
    }
    for(let minute=1;minute<=minutes;minute++){
      const sample=await page.evaluate(async ({minute,trace,flushTrial,stationary})=>{
        const m=window.__mufu,w=m.city.world,r=m.renderer;
        const previous=w.body.clone(),frames=[],switches=[],stalls=[];
        let previousStep=null;
        const gl=r.getContext(),pending=[],backlog=[],flushed=[];
        if(trace)performance.mark('walk-start-'+minute);
        const tasks=[],origin=performance.now();
        const collect=entries=>{
          for(const entry of entries)tasks.push({start:entry.startTime-origin,ms:entry.duration});
        };
        const observer=new PerformanceObserver(list=>collect(list.getEntries()));
        observer.observe({type:'longtask'});
        let elapsed=0,distance=0,last=origin,nextSwitch=5000;
        while(elapsed<60000){
          await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
          const now=performance.now(),ms=now-last;
          last=now;elapsed+=ms;
          frames.push(+ms.toFixed(2));
          // Poll once per RAF without forcing the driver to finish.
          if(trace){
            while(pending.length && gl.getSyncParameter(pending[0],gl.SYNC_STATUS)===gl.SIGNALED)
              gl.deleteSync(pending.shift());
            backlog.push(pending.length);
          }
          // A RAF gap includes the preceding step and any wait for the next callback.
          if(ms>50)stalls.push({frame:frames.length,ms:frames.at(-1),elapsed,previousStep});
          if(!stationary && elapsed>=nextSwitch){
            w.toggleView();switches.push(frames.length);nextSwitch+=10000;
          }
          const phase=elapsed%8000;
          if(!stationary && phase<2000)m.camera.rotation.y+=Math.min(ms,100)*Math.PI/4000;
          const start=performance.now();
          m.step(1,ms/1000);
          // Ten-second ABBA blocks keep the same number of view changes
          // in each arm. The following interval measures this submission.
          if(flushTrial){
            const block=(Math.floor(elapsed/10000)+6*(minute-1))%4;
            const flush=block===1 || block===2;
            if(flush)gl.flush();
            flushed.push(flush);
          }
          if(trace)pending.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));
          previousStep={stepMs:performance.now()-start,updateMs:performance.now()-now,
            switched:switches.at(-1)===frames.length,x:w.body.x,z:w.body.z};
          distance+=previous.distanceTo(w.body);previous.copy(w.body);
        }
        for(const sync of pending)gl.deleteSync(sync);
        collect(observer.takeRecords());
        observer.disconnect();
        if(!Number.isFinite(distance)||r.getContext().isContextLost())throw Error('Invalid walk');
        const late=a=>a.filter(v=>v>1000/30).length;
        const views=switches.flatMap(i=>frames.slice(i,i+15));
        return {minute,elapsed,metres:+distance.toFixed(1),fps:+(frames.length*1000/elapsed).toFixed(1),
          n:frames.length,late:late(frames),worst:Math.max(...frames),over100:frames.filter(t=>t>100).length,
          views:views.length,lateViews:late(views),width:m.postfx.composer.renderTarget1.width,
          ...r.info.memory,frames,stalls,tasks,backlog,flushed,switches,stationary};
      },{minute,trace,flushTrial:!!process.env.FLUSH_TRIAL,stationary:!!process.env.STATIONARY});
      const {frames,stalls,tasks,backlog,flushed,switches,...summary}=sample;
      console.log(summary);
      samples.push(sample);
      await writeFile('test-results/'+label+'-realtime.json',JSON.stringify(samples));
      if(process.env.ALLOC && minute===minutes){
        const {profile}=await cdp.send('HeapProfiler.stopSampling');
        await writeFile('test-results/'+label+'-alloc.json',JSON.stringify(profile));
      }
      if(trace && minute===minutes){
        const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
        await cdp.send('Tracing.end');
        const status=await done;
        await writeFile('test-results/'+label+'-trace.json',JSON.stringify({events,status}));
      }
      if(errors.length)throw Error(errors.join(' '));
    }
  }else for(let minute=-2;minute<30;minute++){
    const snapshot=await page.evaluate(index=>{
      const m=window.__mufu,w=m.city.world,r=m.renderer,gl=r.getContext();
      w.placeAt(w.spawn(index%2?'xinjiekou':'gulou'));
      const render=m.postfx.render;
      let n=0;
      m.postfx.render=function(){ if(++n%10===0)render.call(this); };
      try{
        for(let i=0;i<300;i++){
          if(i%75===0)w.toggleView();
          m.camera.rotation.y+=Math.PI/150;
          m.step(1,.2);
        }
      }finally{m.postfx.render=render;}
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      if(gl.isContextLost() || !Number.isFinite(w.body.y))throw Error('Invalid scene');
      return {minute:index+1,...r.info.memory,programs:r.info.programs.length,tiles:w.stream.scene.children.length};
    },minute);
    if(minute%2){
      await cdp.send('HeapProfiler.collectGarbage');
      const {usedSize}=await cdp.send('Runtime.getHeapUsage');
      samples.push({...snapshot,heapMiB:+(usedSize/1048576).toFixed(2)});
      console.log(samples.at(-1));
    }
  }
  if(errors.length)throw Error(errors.join(' '));
  if(!process.env.REALTIME)await writeFile('test-results/'+label+'-soak.json',JSON.stringify(samples,null,2));
}finally{await browser.close();await server.httpServer.close()}
