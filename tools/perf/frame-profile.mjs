// Where a frame's time goes in the city, walking at Xinjiekou in real time. Each world system's
// update is wrapped with a timer; the render is timed with a GPU wait (one-pixel read) after it.
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/frame-profile.mjs [quality] [place] [spawn]
import { chromium } from "@playwright/test";
const [quality = "balanced", place = "zifeng", spawn = "xinjiekou"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
// Keep both runs on the requested tier across the entire walking sample.
await page.addInitScript((q) => {
  localStorage.setItem("mufu-quality", q);
  localStorage.setItem("mufu-quality-chosen", "1");
}, quality);
// Isolate the canvas allocation flags on one production bundle.
if(process.env.SURFACE)await page.addInitScript(mode=>{
  const context=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,opts,...rest){
    if(type==='webgl2' && opts?.powerPreference==='high-performance'){
      opts={...opts, preserveDrawingBuffer:mode==='original',depth:mode!=='color'};
    }
    return context.call(this,type,opts,...rest);
  };
},process.env.SURFACE);
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 210000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
await page.evaluate((p) => window.__mufu.city.enter(p), place);
await page.waitForFunction((p) => { const c = window.__mufu.city; return c.selected?.id === p && c.world?.body; }, place, { timeout: 600000 });
// A pending traffic model is null. The previous undefined check could time
// an empty intersection against a fully populated one.
if (place === 'zifeng') {
  await page.waitForFunction(() => {
    const w=window.__mufu.city.world;
    return w.traffic && w.people?.figures && w.nav && w.taxi;
  }, null, {timeout:180000});
} else {
  await page.waitForFunction(() => window.__mufu.city.world.people?.figures, null, {timeout:30000}).catch(()=>{});
}
const errors=[];
page.on('pageerror', e=>errors.push(e.message));
const timeline=!!process.env.TIMELINE;
const events=[];
let cdp;
if(timeline){
  cdp=await page.context().newCDPSession(page);
  cdp.on('Tracing.dataCollected',({value})=>{
    for(const e of value){
      if(e.ph==='M' || e.name.startsWith('walk-') || e.dur>=1000)
        events.push([e.ts,e.dur,e.pid,e.tid,e.name,e.ph==='M'?e.args.name:null]);
    }
  });
  await cdp.send('Tracing.start',{categories:'blink.user_timing,devtools.timeline,gpu,viz,toplevel',transferMode:'ReportEvents'});
}
const res = await page.evaluate(async ([spawn,turn,probe,trace,fullTrees,holdView,sweep,timeline,longWalk,pin,miniProbe]) => {
  const frameCount=longWalk ? 720 : 240;
  const m = window.__mufu, w = m.city.world, T = {}, wrap = (name, obj, fn) => { if (!obj || !obj[fn]) return; const f = obj[fn].bind(obj);
    obj[fn] = (...a) => { const t0 = performance.now(); const r = f(...a); (T[name] ||= []).push(performance.now() - t0); return r; }; };
  m.setClock(11, { sky: "clear", season: "summer" });
  if(fullTrees) w.cullTrees=false;
  const startJump=performance.now(), prepareFrames=[];
  let lastPrepare=startJump, preparing=true;
  const duringPrepare=now=>{
    if(!preparing)return;
    const t=performance.now();prepareFrames.push(t-lastPrepare);lastPrepare=t;
    requestAnimationFrame(duringPrepare);
  };
  requestAnimationFrame(duringPrepare);
  const destination=w.spawn(spawn).feet;
  // PIN uses the game's neighbourhood radius. Keep the older full
  // preload for comparisons with historical walking profiles.
  const scenery=w.stream?.ensure(destination,pin ? undefined : 3800);
  if(w.stream) w.nav?.prepareArrival?.(destination);
  if(pin) w.preparePinTrees?.(destination);
  if(pin && w.stream) w.transit?.prepareArrival?.(destination);
  await scenery;
  preparing=false;
  w.placeAt(w.spawn(spawn));
  const prepareMs=performance.now()-startJump;
  for (const k of ["traffic", "people", "boats", "birds", "cyclists", "nav", "taxi", "transit", "keepsakes", "journeys"]) wrap(k, w[k], "update");
  wrap("world.frame", w, "frame"); wrap("world.walk", w, "walk"); wrap("world.placeCamera", w, "placeCamera");
  const r = m.renderer, gl = r.getContext(), px = new Uint8Array(4);
  wrap("renderer.render", r, "render");
  const cameraDistance=[], frames = [], startAt=w.body.clone();
  const live=[];
  if(trace && !sweep){
    w.arrivalCosts={fronts:0};
    // The RAF sampler runs after the game. Pair each sample with the
    // simulation and the complete composer submission in that callback.
    for(const [obj,key,label] of [[m.city,'frame','city'],[m.postfx,'render','submit']]){
      const original=obj[key].bind(obj);
      obj[key]=(...args)=>{
        if(frames.length>=frameCount) return original(...args);
        const row=live[frames.length] ||= {};
        const start=performance.now();
        const result=original(...args);
        row[label]=+(performance.now()-start).toFixed(2);
        return result;
      };
    }
  }
  // The street temporarily disables individual passes inside the game
  // loop. Capture their actual state before pausing for the replay.
  let streetPasses;
  if(sweep){
    const fx=m.postfx, render=fx.render.bind(fx);
    fx.render=()=>{
      streetPasses=[fx.bloom.enabled,fx.atmosphere.enabled];
      return render();
    };
  }
  // The first step includes the jump between two different neighbourhoods.
  // Keep the cold timings and report sustained walking independently.

  const draws=[], stalls=[], workload={};
  const seen=new Set(), uploads={}, reveal={}, textures=[];
  let currentDraw;
  const arrival={prepareMs,prepareFrames:prepareFrames.length,prepareMax:Math.max(0,...prepareFrames),gpuReadyMs:null};
  let fence;
  const pending=[],queue=[];
  if(trace){
    for(const fn of ['bufferData','texImage2D','texSubImage2D','compileShader','linkProgram']){
      const original=gl[fn].bind(gl);
      gl[fn]=(...args)=>{
        if(fn.includes('Image2D')){
          const src=args.at(-1);
          textures.push([frames.length,currentDraw,src?.constructor?.name,src?.width||args[4],src?.height||args[5],src?.byteLength]);
        }
        const stats=uploads[frames.length] ||= {};
        stats[fn]=(stats[fn]||0)+(fn==='bufferData'?args[1].byteLength||0:1);
        return original(...args);
      };
    }
  }
  const draw=r.renderBufferDirect.bind(r);
  const batches={empty:{},proxyCalls:0,proxyTriangles:0};
  r.renderBufferDirect=(...args)=>{
    const [,,g,mat,o]=args;
    if(trace && frames.length>=30 && frames.length<frameCount && o.isInstancedMesh){
      if(!o.count){
        const key=o.name||mat.type;
        batches.empty[key]=(batches.empty[key]||0)+1;
      }else if(!mat.colorWrite && !mat.depthWrite){
        batches.proxyCalls++;
        batches.proxyTriangles+=(g.index||g.attributes.position).count*o.count/3;
      }
    }
    if(trace && !seen.has(o)){
      seen.add(o);
      if(frames.length>30 && frames.length<115)
        (reveal[frames.length] ||= []).push([o.name||o.parent?.name,mat.name||mat.type,g.attributes.position.count]);
    }
    if(frames.length===40 || frames.length===120){
      const w=workload[frames.length] ||= {calls:0,tris:0};
      w.calls++;
      w.tris+=((g.index||g.attributes.position).count/3)*(o.isInstancedMesh?o.count:1);
    }
    if(frames.length===120) draws.push([o.name||mat.name||mat.type,((g.index||g.attributes.position).count/3)*(o.isInstancedMesh?o.count:1)]);
    const t0=performance.now(), n=r.info.programs.length;
    if(trace)currentDraw=o.name||o.parent?.name||mat.name||mat.type;
    const result=draw(...args);
    const ms=performance.now()-t0;
    if(ms>3 || r.info.programs.length>n) stalls.push([frames.length,+ms.toFixed(2),o.name,mat.name||mat.type,r.info.programs.length-n,mat.customProgramCacheKey().slice(0,55),o.parent?.name,g.attributes.position.count]);
    return result;
  };
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w", bubbles: true }));
  await new Promise((res) => { let last = performance.now(), n = 0; const f = () => { const now = performance.now(); frames.push(now - last); last = now;
    // Poll a fence without blocking. Include preparation, the first scene
    // submission and GPU completion, rounded to the next animation frame.
    if(!n){fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}
    else if(fence && gl.getSyncParameter(fence,gl.SYNC_STATUS)===gl.SIGNALED){
      arrival.gpuReadyMs=performance.now()-startJump;
      gl.deleteSync(fence);fence=null;
    }
    if(timeline){
      performance.mark('walk-'+n);
      while(pending.length && gl.getSyncParameter(pending[0].sync,gl.SYNC_STATUS)===gl.SIGNALED){
        const {sync,i}=pending.shift();
        gl.deleteSync(sync);
        queue[i].observed=n;
      }
      queue.push({outstanding:pending.length,quiet:document.body.classList.contains('quiet')});
      pending.push({i:n,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)});
    }
    if(!n && trace && !sweep){
      arrival.costs={...w.arrivalCosts,transit:T.transit?.[0],nav:T.nav?.[0],traffic:T.traffic?.[0]};
      delete w.arrivalCosts;
    }
    if(turn) cameraDistance.push(+m.camera.position.distanceTo(w.body).toFixed(3));
    // Keep the HUD awake for the middle lap, then let it fade normally.
    const tick=n%240;
    if(longWalk && n>=240 && n<480 && tick%20===0)
      document.dispatchEvent(new PointerEvent('pointermove',{buttons:0}));
    if(turn && !holdView && (tick===45 || tick===165)) w.toggleView();
    if(turn && tick>=75 && tick<135) m.camera.rotation.y+=Math.PI/60;
    if(turn && tick>=135 && tick<195) m.camera.rotation.y-=Math.PI/60;
    if (++n < (sweep ? 75 : frameCount)) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", key: "w", bubbles: true }));
  for(const {sync} of pending)gl.deleteSync(sync);
  if(sweep){
    // Stop immediately before the first turn. Repeat the identical yaw
    // with fixed actors and a fixed shadow map. Drain the GPU every frame
    // to attribute delayed work to the angle that submitted it.
    m.paused=true;
    [m.postfx.bloom.enabled,m.postfx.atmosphere.enabled]=streetPasses;
    const yaw=m.camera.rotation.y, passes=[];
    const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    drain();
    if(sweep==='fronts'){
      const a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4), b=a.slice();
      const capture=buf=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      const trims=w.scene.children.filter(o=>o.name==='Street entrances' && o.visible);
      const fronts=[];
      for(let i=0;i<12;i++){
        m.camera.rotation.y=yaw+i*Math.PI/6;
        const row={degrees:i*30};
        for(const enabled of [false,true]){
          w.cullFronts=enabled;
          m.postfx.render();
          capture(enabled?b:a);
          row[enabled?'after':'before']=trims.reduce((sum,o)=>sum+o.count*12,0);
        }
        row.different=a.reduce((n,v,k)=>n+(v!==b[k]),0);
        fronts.push(row);
      }
      m.camera.rotation.y=yaw;
      return {fronts,arrival,streetPasses};
    }
    for(let pass=0;pass<4;pass++){
      if(sweep==='paired')w.cullFronts=pass===1 || pass===2;
      const samples=[];
      for(let i=0;i<=20;i++){
        m.camera.rotation.y=yaw+i*Math.PI/60;
        const start=performance.now();
        m.postfx.render();
        const submitted=performance.now();
        drain();
        samples.push({degrees:i*3,cpu:+(submitted-start).toFixed(2),total:+(performance.now()-start).toFixed(2)});
      }
      passes.push(samples);
    }
    m.camera.rotation.y=yaw;
    return {passes,arrival,streetPasses};
  }
  // GPU: a frame's full work, waited for.
  const gpu = []; m.paused = true; for (let i = 0; i < 20; i++) { const a = performance.now(); m.step(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gpu.push(performance.now() - a); } m.paused = false;
  const stat = (a) => { const s = [...a].sort((x, y) => x - y); return { n: s.length, p50: +s[s.length >> 1].toFixed(2), p90: +s[Math.floor(s.length * .9)].toFixed(2), max: +s.at(-1).toFixed(1), sumPerFrame: +(a.reduce((x, y) => x + y, 0) / frameCount).toFixed(2) }; };
  const out = { frame: stat(frames), frameWithGpuWait: stat(gpu), info: { tris: r.info.render.triangles, calls: r.info.render.calls, programs: r.info.programs?.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries }, dpr: r.getPixelRatio(), shadow: r.shadowMap.enabled };
  for (const [k, v] of Object.entries(T)) out[k] = stat(v);
  // Long frames: how many over 100 ms.
  if(turn) out.cameraDistance=cameraDistance;
  if(holdView) out.holdView=true;
  if(turn) out.transitions=(holdView?[75,135,195]:[45,75,135,165,195]).map(i=>stat(frames.slice(i,i+15)));
  if(longWalk){
    out.navMs=T.nav.slice(0,frameCount).map(x=>+x.toFixed(2));
    if(turn) out.transitions=[0,240,480].flatMap(offset=>(holdView?[75,135,195]:[45,75,135,165,195]).map(i=>stat(frames.slice(offset+i,offset+i+15))));
  }
  out.distance=startAt.distanceTo(w.body);
  out.sustained=stat(frames.slice(30));
  out.sustained.overBudget=frames.slice(30).filter(f=>f>1000/30).length;
  out.workload=workload;
  out.arrival=arrival;
  out.pin=pin;
  if(timeline) out.queue=queue;
  out.context=gl.getContextAttributes(); out.cullTrees=w.cullTrees;
  if(trace) out.trace={uploads,reveal,textures,batches,live};
  out.stalls=stalls;
  out.intervals=frames.map(v=>+v.toFixed(2));
  delete out.sustained.sumPerFrame;
  out.sustained.mean=+(frames.slice(30).reduce((a,b)=>a+b)/(frameCount-30)).toFixed(2);
  out.width=m.postfx.composer.renderTarget1.width;
  out.overBudget=frames.filter(f=>f>1000/30).length;
  out.largest=draws.sort((a,b)=>b[1]-a[1]).slice(0,12);
  out.over200 = frames.filter(f => f > 200).length;
  out.over100 = frames.filter((f) => f > 100).length;
  if(miniProbe){
    m.paused=true;
    const canvas=document.getElementById('minimap'), ctx=canvas.getContext('2d');
    document.body.classList.remove('quiet');
    w.nav.show(true);
    const times=[], pixels=[];
    // Re-anchor both the road and water patches at the same point, independent
    // of how far the real-time walk travelled. Only the camera turns here.
    const saved=[w.body.x,w.body.z,m.camera.rotation.y];
    const heading=Object.getOwnPropertyDescriptor(w,'heading');
    Object.defineProperty(w,'heading',{configurable:true,value:0});
    for(const x of [500,-397]){
      w.body.x=x; w.body.z=-242;
      w.nav.update(1000,m.camera);
    }
    let samples=0;
    const water=w.grid.water;
    w.grid.water=(x,z)=>{samples++;return water(x,z);};
    for(let i=0;i<120;i++){
      m.camera.rotation.y=i*Math.PI/60;
      const start=performance.now();
      w.nav.update(1001+i/30,m.camera);
      times.push(performance.now()-start);
      if(i%15===0){
        const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        if(!rgba.some(Boolean))throw Error('Blank minimap');
        pixels.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba))));
      }
    }
    w.grid.water=water;
    [w.body.x,w.body.z,m.camera.rotation.y]=saved;
    Object.defineProperty(w,'heading',heading);
    out.miniProbe={times,pixels,samples};
    out.navMs=T.nav.slice(0,frameCount);
    m.paused=false;
  }
  if(probe){
    // Compare the very same frozen intersection and shadow map. Read back
    // both images and time alternating batches to reduce clock drift.
    m.paused=true;
    const fx=m.postfx, sky=w.sky, skyline=w.scene.getObjectByName('skyline');
    const before=sky.renderOrder, skylineOrder=skyline.renderOrder, streets=w.stream.scene.children.filter(o=>o.material.name==='facade');
    const initial=streets.map(o=>o.renderOrder);
    const set=stage=>{
      sky.renderOrder=stage>=1 ? 100 : -10;
      skyline.renderOrder=stage>=2 ? 1 : 0;
      streets.forEach((o,i)=>o.renderOrder=stage>=3 ? -1 : initial[i]);
    };
    const draw=()=>fx.render();
    const read=()=>{const buf=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf);return buf;};
    const times=[[],[],[],[]], diff=[];
    for(const angle of [0,Math.PI]){
      m.camera.rotation.y+=angle;
      set(0);draw();const base=read();
      for(const stage of [1,2,3]){
        set(stage);draw();const pixels=read();let total=0,max=0,changed=0;
        for(let i=0;i<base.length;i++){
          const delta=Math.abs(base[i]-pixels[i]);total+=delta;max=Math.max(max,delta);if(delta>2)changed++;
        }
        diff.push({angle,stage,mean:total/base.length,max,changed});
      }
      for(const stage of [0,1,2,3,3,2,1,0,2,0,3,1]){
        set(stage);draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const t=performance.now();
        for(let i=0;i<8;i++)draw();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        times[stage].push((performance.now()-t)/8);
      }
    }
    out.probe={diff,times:times.map(stat)};
    set(0);sky.renderOrder=before;skyline.renderOrder=skylineOrder;m.camera.rotation.y-=Math.PI;m.paused=false;
  }
  return out;
}, [spawn,!!process.env.TURN,!!process.env.PROBE,!!process.env.TRACE,!!process.env.FULL_TREES,!!process.env.HOLD_VIEW,process.env.SWEEP,timeline,!!process.env.LONG_WALK,!!process.env.PIN,!!process.env.MINI_PROBE]);
if(timeline){
  const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');
  await done;
  const {writeFile}=await import('node:fs/promises');
  await writeFile('test-results/timeline'+(process.env.RUN_ID||'')+'.json',JSON.stringify(events));
}
try {
  if(process.env.PIN_REPLAY){
    res.replay=await page.evaluate(async ({verifyTrees,preparedPins})=>{
      const m=window.__mufu,w=m.city.world,nav=w.nav,gl=m.renderer.getContext();
      m.paused=true;
      const rows=[],pixel=new Uint8Array(4), forests=new Map();
      const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const update=nav.update.bind(nav);
      const transit=w.transit.update.bind(w.transit);
      w.transit.update=(...args)=>{
        const start=performance.now();
        transit(...args);
        if(w.arrivalCosts)w.arrivalCosts.transit=performance.now()-start;
      };
      let navMs;
      nav.update=(...args)=>{
        const start=performance.now();
        update(...args);
        navMs=performance.now()-start;
      };
      // Exclude the first circuit. Test the normal pin flow separately
      // from the historical comparison that alternates road preparation.
      const trials=preparedPins ? Array(9).fill(true) : [false,false,true,true,false,false,true,true,false];
      for(const prepare of trials){
        for(const place of ['gulou','palace','xinjiekou']){
          const s=w.spawn(place);
          document.dispatchEvent(new PointerEvent('pointermove',{buttons:0}));
          m.step(2,1/60);
          drain();
          const start=performance.now(), scenery=w.stream.ensure(s.feet);
          if(prepare)nav.prepareArrival(s.feet);
          if(preparedPins)w.preparePinTrees?.(s.feet);
          await scenery;
          const ready=performance.now();
          w.placeAt(s);
          m.camera.position.fromArray(s.position);m.camera.lookAt(...s.look);
          w.arrivalCosts={fronts:0};
          m.step(1,1/60);
          const submitted=performance.now();
          drain();
          rows.push({place,prepare,navMs,...w.arrivalCosts,prepareMs:ready-start,submitMs:submitted-ready,totalMs:performance.now()-start,
            quiet:document.body.classList.contains('quiet')});
          if(verifyTrees){
            const buffers=[];
            w.scene.traverse(o=>{
              if(!o.isInstancedMesh || !o.name.endsWith(' far'))return;
              for(const a of [o.instanceMatrix,o.instanceColor])if(a)
                buffers.push(a.array.subarray(0,o.count*a.itemSize));
            });
            const previous=forests.get(place);
            if(!buffers.some(a=>a.length)) throw Error('No forest buffers at '+place);
            if(!previous)forests.set(place,buffers.map(a=>a.slice()));
            else if(previous.length!==buffers.length || buffers.some((a,j)=>
              a.length!==previous[j].length || a.some((v,i)=>v!==previous[j][i])))
              throw Error('Forest changed on return to '+place);
          }
          delete w.arrivalCosts;
          m.step(3,1/60);
        }
      }
      return rows.slice(3);
    },{verifyTrees:!!process.env.VERIFY_TREES,preparedPins:!!process.env.PREPARED_PINS});
  }
  if(process.env.CHECK_RIDES) {
    res.rides=await page.evaluate(async()=>{
      const m=window.__mufu,w=m.city.world,tr=w.transit;
      m.paused=true;
      const e=tr.entrances.find(e=>e.line.id==='subway-2'&&e.stop.name==='新街口');
      const to=e.line.stops.find(s=>s.name==='大行宫');
      const dest=tr.entrances.find(x=>x.stop===to&&x.line===e.line);
      if(w.view!=='first') w.toggleView();
      const seconds=w.rideMetro(e.line,e.stop,to,{});
      m.step(2,.1);
      const inside=tr.inCarriage;
      await w.stream.ensure([dest.spot[0],0,dest.spot[1]],400);
      m.step(Math.ceil(seconds/.2)+5,.2);
      const metro=inside && !tr.metroRide && !tr.inCarriage && w.stream.ready(w.body.x,w.body.z) &&
        Math.hypot(w.body.x-dest.spot[0],w.body.z-dest.spot[1])<20;
      const line=tr.lines.find(l=>l.id==='bus-34'), stops=line.runs[0].stops;
      const index=stops.findIndex(q=>q.stop.name==='鼓楼医院');
      const stop=stops[index].stop,exit=stops[index+1].stop;
      await w.stream.ensure([stop.spot[0],0,stop.spot[1]]);
      w.body.set(stop.spot[0],w.ground(...stop.spot),stop.spot[1]);
      let boarded=false, arrived=false;
      w.waitForBus(stop,()=>{boarded=true;w.rideTo(exit,at=>{arrived=at.name===exit.name;});},line,0);
      // Render key frames of the wait and ride, still driving the entire simulation.
      const render=m.postfx.render.bind(m.postfx);
      let frame=0;
      m.postfx.render=()=>{if(frame++%20===0) render();};
      try {while(!arrived && frame<2400) m.step(1,.2);}
      finally {m.postfx.render=render;}
      m.step(3,.1);
      return {metro,boarded,arrived,ground:w.ground(w.body.x,w.body.z),ready:w.stream.ready(w.body.x,w.body.z)};
    });
    const v=res.rides;
    if(!v.metro||!v.boarded||!v.arrived||v.ground==null||!v.ready) throw Error(JSON.stringify(v));
  }
  if(errors.length) throw Error(errors.join(' '));
  console.log(JSON.stringify(res, null, 1));
}finally{await browser.close();}
