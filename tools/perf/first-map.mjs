import {basename} from 'node:path';
import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const dir=process.argv[2],server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:4196,strictPort:true}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
await mkdir('test-results',{recursive:true});
try {
const p=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
p.on('console',m=>{if(m.text().includes('Shader Error')){errors.push(m.text());console.log(m.text().slice(0,600))}});
await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
if(process.argv.includes('--network')){
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Network.enable');
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:1250000});
}
await p.goto('http://127.0.0.1:4196/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>document.querySelector('#atlas-map')?.open && document.querySelector('#atlas-map canvas').width>0,null,{timeout:90000});
console.log('interactive',await p.evaluate(()=>({ms:performance.now(),bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)})));
if(process.argv.includes('--network')){
 // Mufu Mountain at the fixed 1280 by 720 comparison viewport.
 await p.mouse.click(605,199);
 await p.waitForSelector('#atlas-card [data-go=now]');
 if(!/Mufu/i.test(await p.textContent('#atlas-card h3')))throw Error('Wrong pin');
 console.log('map receives clicks',await p.evaluate(()=>performance.now()));
}else{
await p.waitForFunction(()=>window.__mufu?.city,null,{timeout:90000});
console.log(await p.evaluate(async()=>{
 const m=window.__mufu;m.paused=true;await m.city.atlas.ready;m.city.atlas.draw();
 const rs=performance.getEntriesByType('resource');
 return {ms:performance.now(),pins:m.city.atlas.pins.length,bytes:rs.reduce((a,r)=>a+r.transferSize,0),largest:rs.sort((a,b)=>b.transferSize-a.transferSize).slice(0,8).map(r=>[r.name,r.transferSize])};
}));
await p.screenshot({path:'test-results/'+(process.env.SHOTS||basename(dir))+'-map.jpg'});
if(process.argv.includes('--city')){
 await p.evaluate(()=>{window.__mufu.city.enter('zifeng')});
 await p.waitForFunction(()=>window.__mufu.city.world?.people?.figures && window.__mufu.city.world.transit,null,{timeout:420000});
 if(process.env.CHECK_DEPTH){
   const depth=await p.evaluate(()=>{
     const {renderer:r,postfx:{composer:c,bloom:b}}=window.__mufu;
     const gl=r.getContext(),prior=r.getRenderTarget();
     function inspect(target){
       r.setRenderTarget(target);
       if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
         throw Error('Incomplete framebuffer');
       return [gl.getParameter(gl.DEPTH_BITS),gl.getParameter(gl.SAMPLES)];
     }
     try{
       return {canvas:inspect(null),scene:inspect(c.renderTarget1),post:inspect(c.renderTarget2),
         bloom:[b.renderTargetBright,...b.renderTargetsHorizontal,...b.renderTargetsVertical].map(inspect)};
     }finally{r.setRenderTarget(prior);}
   });
   console.log('depth bits and samples',JSON.stringify(depth));
   // Judge shots and raw model checks also draw geometry directly to the canvas.
   if(!depth.scene[0] || !depth.canvas[0])throw Error('Missing geometry depth');
   if(process.env.CHECK_DEPTH==='scene' && [depth.post,...depth.bloom].some(([bits])=>bits))
     throw Error('Unexpected post-processing depth');
 }
 let original;
 if(process.env.CHECK_PIXELS==='skyline'){
   const {GLTFLoader}=await import('three/examples/jsm/loaders/GLTFLoader.js');
   const {MeshoptDecoder}=await import('three/examples/jsm/libs/meshopt_decoder.module.js');
   const data=await (await import('node:fs/promises')).readFile('public/scenes/skyline/skyline.glb');
   const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
     .parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
   original={};
   scene.traverse(o=>{if(o.isMesh)original[o.name]=Array.from(o.geometry.index.array);});
 }
 for(const view of ['street','people','portrait','shops','upper','metro']){
 const result=await p.evaluate(async ([view,check,original])=>{
   const m=window.__mufu,w=m.city.world;
   if(view==='street'){
     m.setQuality('balanced');m.setClock(14,{sky:'clear',season:'summer'});
     const destination=w.spawn('xinjiekou');
     if(w.stream) w.transit?.prepareArrival?.(destination.feet);
     await w.stream?.ensure(destination.feet,3800);
     w.preparePinTrees?.(destination.feet);
     w.placeAt(destination);m.step(3,.1);
     if(w.stream){
       const roads=w.stream.scene.children.filter(o=>o.material.name==='road_city' && o.visible);
       if(!roads.some(o=>o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld).distanceToPoint(w.body)<100))
         throw Error('Missing road after teleport');
       console.log('lineup',roads.length,w.scene.children.filter(o=>o.name==='Street entrances'&&o.visible).reduce((n,o)=>n+o.count,0));
     }
   }else if(view==='people'){
     const f=w.people.figures,b=w.body;
     f.begin();
     for(let i=0;i<5;i++)f.put(i,1,0,1,b.x+(i-2)*.85,b.y,b.z-3,.12*i,.3,.2*i);
     f.end(true);w.traveller.root.visible=false;m.camera.position.set(b.x,b.y+1.35,b.z);m.camera.lookAt(b.x,b.y+1,b.z-3);m.postfx.render();
   }else if(view==='portrait'){
     const b=w.body;
     m.camera.position.set(b.x-.4,b.y+1.16,b.z-1.42);
     m.camera.lookAt(b.x-.4,b.y+1.08,b.z-3);m.postfx.render();
   }else if(view==='upper'){
     m.camera.position.set(-385,14,-210);
     m.camera.lookAt(-397,24,-242);m.postfx.render();
   }else if(view==='shops'){
     // Fit the block from the actual shop pavement. Moving just the lens
     // leaves the trim selected by the intersection a hundred metres away.
     const previous=w.body.clone(), here=w.ground(-397,-226)??7;
     w.body.set(-397,here,-226);
     m.camera.position.set(-397,here+1.6,-226);
     m.step(2,.1);
     w.body.copy(previous);
     w.people.figures.end(false);
     w.traveller.root.visible=false;
     if(!w.scene.getObjectByName('Shop displays')) throw Error('Missing shop displays');
     m.camera.position.set(-397,8,-226);
     m.camera.lookAt(-397,10,-242);
     m.postfx.render();
   }else{
     const e=w.transit.entrances.find(x=>x.line.id==='subway-2'&&x.stop.name==='新街口');
     if(w.view!=='first')w.toggleView();
     w.rideMetro(e.line,e.stop,e.line.stops.find(s=>s.name==='大行宫'),{});m.step(2,.1);
   }
   let comparison, before;
   if(view==='street' && check==='skyline'){
     const parts=[], gl=m.renderer.getContext(), camera=m.camera;
     w.scene.getObjectByName('skyline').traverse(o=>{
       if(!o.isMesh)return;
       const g=o.geometry, trimmed=g.index;
       const full=new trimmed.constructor(new trimmed.array.constructor(original[o.name]),1);
       parts.push({g,trimmed,full});
     });
     const total=key=>parts.reduce((n,p)=>n+p[key].count/3,0);
     if(total('full')!==69228 || total('trimmed')>=total('full'))throw Error('Missing skyline comparison');
     const rotation=camera.rotation.clone(),height=camera.position.y;
     function capture(key){
       for(const p of parts)p.g.setIndex(p[key]);
       m.postfx.render();
       const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
       gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
       return bytes;
     }
     comparison=[];
     for(let i=0;i<16;i++){
       camera.position.y=i<8?height:280;
       camera.rotation.y=rotation.y+(i%8)*Math.PI/4;
       const a=capture('full');
       if(!i)before=m.renderer.domElement.toDataURL('image/jpeg',.9);
       const b=capture('trimmed');
       let changed=0;
       for(let j=0;j<a.length;j++)if(a[j]!==b[j])changed++;
       comparison.push({i,changed,full:total('full'),trimmed:total('trimmed')});
     }
     camera.rotation.copy(rotation);camera.position.y=height;m.postfx.render();
     if(comparison.some(p=>p.changed))throw Error('Skyline changed '+JSON.stringify(comparison));
   }else if(view==='street' && (check==='turn' || check==='empty')){
     // Compare the same pose with and without the selected culling rule.
     // Keep all shadows live and use the same simulation time for both.
     const tiles=[];
     const field=check==='empty'?'visible':'frustumCulled';
     if(check==='empty'){
       w.scene.traverse(o=>{
         if(o.isInstancedMesh && !o.visible && !o.count &&
           (['Birds','Cyclists','Xuanwu boats'].includes(o.name) ||
             (o.castShadow && o.material.colorWrite===false))) tiles.push(o);
       });
     }else tiles.push(...w.stream.scene.children.filter(o=>o.userData.tileOf && o.visible));
     const saved=tiles.map(o=>o[field]);
     const setup=w.scene.onBeforeRender;
     const gl=m.renderer.getContext(),yaw=m.camera.rotation.y;
     const sun=w.scene.children.find(o=>o.isDirectionalLight && o.castShadow);
     function capture(cull){
       // Override after the production edge selection so the reference
       // really uses ordinary frustum culling for every tile.
       w.scene.onBeforeRender=function(...args){
         setup.apply(this,args);
         for(const o of tiles)o[field]=cull;
       };
       sun.shadow.needsUpdate=true;
       m.postfx.render();
       const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
       gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
       return bytes;
     }
     comparison=[];
     if(!tiles.length)throw Error('No tiles in view');
     for(let i=0;i<8;i++){
       m.camera.rotation.y=yaw+i*Math.PI/4;
       const a=capture(true);
       if(!i) before=m.renderer.domElement.toDataURL('image/jpeg',.9);
       const b=capture(false);
       let changed=0,max=0;
       for(let j=0;j<a.length;j++)if(a[j]!==b[j]){changed++;max=Math.max(max,Math.abs(a[j]-b[j]));}
       comparison.push({i,changed,max,tiles:tiles.length});
     }
     w.scene.onBeforeRender=setup;
     tiles.forEach((o,j)=>o[field]=saved[j]);
     m.camera.rotation.y=yaw;
     m.postfx.render();
     if(comparison.some(p=>p.changed))throw Error(check+' culling changed the image');
   }else if(view==='street' && (check==='tiles' || check==='trees')){
     // Compare each view against the union of all eight directions, including
     // the distant lake boards. Keep the shadow pass live for both draws.
       const trees=check==='trees';
       if(trees && !w.cullTrees)throw Error('No tree culling in this build');
       const limit=w.treeBatchLimit;
       if(trees)w.treeBatchLimit=0; // force both paths even on a quiet block
       const scene=w.scene, before=scene.onBeforeRender, camera=m.camera;
       const sun=scene.children.find(o=>o.isDirectionalLight && o.castShadow);
       const lake=scene.getObjectByName('Xuanwu life');
       const signs=lake.children.filter(o=>o.isGroup), saved=signs.map(o=>o.visible);
       const yaw=camera.rotation.y, union=new Set(), gl=m.renderer.getContext();
       const render=i=>{
         camera.rotation.y=yaw+i*Math.PI/4;
         sun.shadow.needsUpdate=true;
         m.postfx.render();
       };
       for(let i=0;i<8;i++){
         render(i);
         for(const o of w.stream.scene.children) if(o.visible && o.userData.tileOf)union.add(o);
       }
       const capture=(i,full)=>{
         scene.onBeforeRender=function(...args){
           before.apply(this,args);
           if(full)for(const o of union)o.visible=true;
         };
         if(trees) w.cullTrees=!full;
         else signs.forEach((o,j)=>o.visible=full||saved[j]);
         render(i);
         const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
         gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
         return bytes;
       };
       comparison=[];
       for(let i=0;i<8;i++){
         const instances=()=>scene.children.filter(o=>o.isInstancedMesh && o.visible &&
           /^(trees |avenue )/.test(o.name) && !o.name.endsWith(' far')).reduce((sum,o)=>sum+o.count,0);
         const a=capture(i,true), all=instances(), b=capture(i,false), kept=instances();
         let changed=0,max=0;
         for(let j=0;j<a.length;j++)if(a[j]!==b[j]){changed++;max=Math.max(max,Math.abs(a[j]-b[j]));}
         comparison.push({i,changed,max,all,kept,tiles:union.size,hidden:[...union].filter(o=>!o.visible).length,signs:signs.length});
       }
       // Alternate order to reduce thermal drift, timing eight directions
       // per batch with one blocking read at the end.
       const pixel=new Uint8Array(4);
       if(trees || comparison.some(p=>p.hidden)) for(let k=0;k<6;k++)for(const full of [!!(k%2),!(k%2)]){
         scene.onBeforeRender=function(...args){
           before.apply(this,args);
           if(full)for(const o of union)o.visible=true;
         };
         if(trees)w.cullTrees=!full;
         const start=performance.now();
         for(let i=0;i<8;i++)render(i);
         gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
         (comparison[k].timing ||= {})[full?'union':'culled']=(performance.now()-start)/8;
       }
       if(trees){w.cullTrees=true;w.treeBatchLimit=limit;}
       scene.onBeforeRender=before;
       render(0);
       if(comparison.some(p=>p.changed))throw Error('Visibility changed the street image');
   }else if(view==='street' && check){
     // Hold simulation and camera fixed while comparing both sky passes.
     const sky=w.sky, horizon=w.scene.getObjectByName('skyline');
     const gl=m.renderer.getContext(), yaw=m.camera.rotation.y;
     const capture=()=>{
       m.postfx.render();
       const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
       gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
       return bytes;
     };
     const slots=w.scene.children.filter(o=>o.name==='Street vertex upload' && o.visible);
     function mode(stage){
       for(const slot of slots) slot.visible=!!stage;
       sky.renderOrder=stage ? 100 : -10;
       horizon.renderOrder=stage ? 1 : 0;
       if(stage)sky.material.defines.SKY_AT_FAR_PLANE=1;
       else delete sky.material.defines.SKY_AT_FAR_PLANE;
       sky.material.needsUpdate=true;
     }
     comparison=[];
     for(let i=0;i<4;i++){
       m.camera.rotation.y=yaw+i*Math.PI/2;
       mode(0);const original=capture();
       for(const stage of [1]){
         mode(stage);const now=capture();let changed=0,max=0;
         for(let j=0;j<now.length;j++){
           const d=Math.abs(now[j]-original[j]);max=Math.max(max,d);if(d)changed++;
         }
         if(w.stream.scene.children.some(o=>o.geometry.drawRange.count===0))
           throw Error('A buffer upload changed the visible draw range');
         comparison.push({i,stage,changed,max,slots:slots.length});
       }
     }
     m.camera.rotation.y=yaw;
     m.postfx.render();
   }
   return {comparison,before,jpg:m.renderer.domElement.toDataURL('image/jpeg',.9),trees:w.scene.children.filter(c=>c.name.endsWith(' far')).reduce((n,c)=>n+c.count,0),inside:w.transit.inCarriage};
 },[view,process.env.CHECK_PIXELS,view==='street'?original:null]);
 if(view==='street' && process.env.AVENUE_STUDY){
   const study=await p.evaluate(()=>{
     const m=window.__mufu,w=m.city.world,c=m.camera;
     const position=c.position.clone(),rotation=c.quaternion.clone();
     const objects=w.scene.children.filter(o=>o.name.startsWith('avenue '));
     const copies=[],counts={};
     const selected=objects.sort((a,b)=>b.count-a.count).slice(0,4);
     for(const [i,o] of selected.entries()){
       const tree=new o.constructor(o.geometry,o.material,1);
       const matrix=c.matrix.clone().makeRotationY(i*1.37);
       tree.setMatrixAt(0,matrix.setPosition((i-1.5)*11,900,0));
       tree.setColorAt(0,o.material.color);
       copies.push(tree);w.scene.add(tree);
       counts[o.name]=o.geometry.attributes.position.count/3;
     }
     c.position.set(0,908,31);c.lookAt(0,908,0);m.postfx.render();
     const jpg=m.renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1];
     for(const o of copies){w.scene.remove(o);o.dispose();}
     c.position.copy(position);c.quaternion.copy(rotation);m.postfx.render();
     return {counts,jpg};
   });
   console.log('Avenue',JSON.stringify(study.counts));
   await (await import('node:fs/promises')).writeFile('test-results/'+process.env.SHOTS+'-avenue.jpg',Buffer.from(study.jpg,'base64'));
 }
 if(view==='shops' && process.env.BLOCK_STUDY){
   const {shots,trim,panels}=await p.evaluate(()=>{
     const m=window.__mufu,w=m.city.world,c=m.camera,shots={};
     const panels=w.scene.children.filter(o=>o.visible && o.name==='Street entrances');
     for(const [key,eye,focus] of [
       ['entry',[-397,10.2,-226],[-397,10.8,-242]],
       ['bakery',[-407,10.4,-235],[-407,10.5,-242]],
       ['books',[-387,10.4,-235],[-387,10.5,-242]],
       ['corner',[-380,11,-222],[-397,13,-242]],
       ['roofline',[-390,20,-211],[-397,29,-242]],
     ]){
       c.position.set(...eye);c.lookAt(...focus);m.postfx.render();
       shots[key]=m.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
     }
     return {shots,trim:panels.reduce((n,b)=>n+b.count,0),panels:panels.length};
   });
   console.log('Block',trim,panels);
   for(const [key,bytes] of Object.entries(shots))await (await import('node:fs/promises')).writeFile(
     'test-results/'+(process.env.SHOTS||basename(dir))+'-'+key+'.jpg',Buffer.from(bytes,'base64'));
 }
 if(view==='upper' && process.env.STATION_STUDY){
   const {shots,times}=await p.evaluate(()=>{
     const m=window.__mufu,w=m.city.world,c=m.camera,shots={},times=[];
     const e=w.transit.entrances.find(x=>x.line.id==='subway-2'&&x.stop.name==='新街口');
     const local=(x,y,z)=>w.body.clone().set(x,y,z).applyMatrix4(e.matrix);
     w.body.copy(local(0,0,4));c.position.copy(local(0,1.6,4));
     m.step(4,.1);
     w.traveller.root.visible=false;w.people.figures.end(false);
     for(const [key,x,y,z] of [['approach',6,2.5,10],['door',0,1.6,7],['side',8,2,3]]){
       c.position.copy(local(x,y,z));c.lookAt(local(0,1.5,key==='door'?2.6:0));
       m.postfx.render();
       shots[key]=m.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
     }
     const gl=m.renderer.getContext(),pixel=new Uint8Array(4);
     for(let i=0;i<28;i++){
       const start=performance.now();
       m.postfx.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
       if(i>=4)times.push(performance.now()-start);
     }
     return {shots,times};
   });
   const {writeFile}=await import('node:fs/promises'),prefix='test-results/'+process.env.SHOTS;
   for(const [key,bytes] of Object.entries(shots))await writeFile(prefix+'-'+key+'.jpg',Buffer.from(bytes,'base64'));
   await writeFile(prefix+'-station.json',JSON.stringify(times));
 }
 if(view==='portrait' && process.env.FIGURE_COST){
   const cost=await p.evaluate(()=>{
     const m=window.__mufu,r=m.renderer,gl=r.getContext(),pixel=new Uint8Array(4);
     const times=[];
     for(let i=0;i<28;i++){
       const start=performance.now();
       m.postfx.render();
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
       if(i>=4)times.push(performance.now()-start);
     }
     const meshes=m.city.world.people.figures.meshes;
     const triangles=meshes.reduce((sum,o)=>sum+o.count*o.geometry.index.count/3,0);
     return {triangles,times,draws:meshes.filter(o=>o.count).length};
   });
   console.log('Portrait',cost.triangles,cost.draws);
   await (await import('node:fs/promises')).writeFile('test-results/'+basename(dir)+'-figures.json',JSON.stringify(cost));
 }
 if(process.env.TREE_BUFFERS){
   const trees=await p.evaluate(async()=>{
     const buffers=[];
     window.__mufu.city.world.scene.traverse(o=>{
       if(!o.isInstancedMesh || !/^(trees |avenue )/.test(o.name) || !o.count)return;
       for(const a of [o.instanceMatrix,o.instanceColor])if(a){
         const bytes=a.array.subarray(0,o.count*a.itemSize);
         buffers.push(crypto.subtle.digest('SHA-256',bytes).then(hash=>[
           o.name,o.count,a.itemSize,Array.from(new Uint8Array(hash)).join(',')
         ]));
       }
     });
     return Promise.all(buffers);
   });
   if(!trees.length)throw Error('No tree instances for '+view);
   await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-'+view+'-trees.json',JSON.stringify(trees));
 }
 if(process.env.CHECK_DEPTH==='scene'){
   const changed=await p.evaluate(()=>{
     const {postfx:fx,renderer}=window.__mufu,gl=renderer.getContext(),b=fx.bloom;
     const targets=[fx.composer.renderTarget2,b.renderTargetBright,...b.renderTargetsHorizontal,...b.renderTargetsVertical];
     // Recreate only the scratch buffers. Keep the same people, traffic,
     // lighting, time and camera for both sides of each pixel comparison.
     const capture=depth=>{
       for(const target of targets){
         target.dispose();
         target.depthBuffer=depth;
       }
       fx.render();
       const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
       if(gl.getError()!==gl.NO_ERROR || gl.isContextLost())throw Error('Invalid depth comparison');
       return pixels;
     };
     const bloom=b.enabled,atmosphere=fx.atmosphere.enabled;
     try{
       return [false,true].map(enabled=>{
         b.enabled=fx.atmosphere.enabled=enabled;
         const a=capture(true),c=capture(false);
         let different=0;
         for(let i=0;i<a.length;i++)if(a[i]!==c[i])different++;
         return different;
       });
     }finally{b.enabled=bloom;fx.atmosphere.enabled=atmosphere;}
   });
   console.log('Depth comparison',view,changed);
   if(changed.some(Boolean))throw Error('Depth affected '+view);
 }
 if(view==='street' && process.env.CHECK_LED){
   // Compare the actual texture with the old individual-dot recipe.
   // Use the live timetable text because train arrivals vary by run.
   const boards=await p.evaluate(()=>{
     const samples=[];
     window.__mufu.city.world.scene.traverseVisible(o=>{
       const key=o.material?.userData?.led;
       if(!key)return;
       const [title,times,accent]=JSON.parse(key);
       const {data,width,height}=o.material.map.image;
       const c=document.createElement('canvas');
       c.width=width;c.height=height;
       const g=c.getContext('2d',{willReadFrequently:true});
       g.fillStyle='#0b0d0e';g.fillRect(0,0,width,height);
       g.fillStyle='#16191b';
       for(let y=3;y<height;y+=6)for(let x=3;x<width;x+=6)g.fillRect(x,y,3,3);
       g.fillStyle=accent;g.fillRect(14,22,10,height-44);
       g.fillStyle='#ffb547';g.shadowColor='#ff9d1f';g.shadowBlur=10;g.textBaseline='middle';
       g.font='600 50px "Noto Sans SC", "Microsoft YaHei", sans-serif';
       g.fillText(title,44,46,width-64);
       g.font='500 30px "Noto Sans SC", "Microsoft YaHei", sans-serif';
       g.fillStyle='#ffd08a';g.fillText(times,44,104,width-64);
       const expected=g.getImageData(0,0,width,height);
       if(data.some((v,i)=>v!==expected.data[i]))throw Error('Changed transit sign: '+title);
       expected.data.set(data);
       g.putImageData(expected,0,0);
       samples.push(c.toDataURL());
     });
     if(!samples.length)throw Error('No active timetable at intersection');
     return samples;
   });
   for(const [i,image] of boards.entries())await (await import('node:fs/promises')).writeFile(
     'test-results/'+basename(dir)+'-led'+i+'.png',Buffer.from(image.split(',')[1],'base64'));
 }
 if(view==='street' && process.env.CHECK_MINI){
   await p.waitForFunction(()=>window.__mufu.city.world.nav);
   const {shots:maps,paints}=await p.evaluate(()=>{
     const m=window.__mufu,w=m.city.world,mini=document.querySelector('#minimap');
     const yaw=m.camera.rotation.y, quiet=document.body.classList.contains('quiet');
     const hidden=mini.hidden, shots=[], paints=[];
     try{
       document.body.classList.remove('quiet');
       w.nav.show(true);
       for(const degrees of [0,15,45,90]){
         m.camera.rotation.y=yaw+degrees*Math.PI/180;
         m.step(1,1/60);
         shots.push(mini.toDataURL());
       }
       if(new Set(shots).size!==shots.length)throw Error('Minimap did not rotate');
       // Redraw at fixed time. Cross the road patch boundary gradually,
       // then jump home and check both the first and settled maps.
       const start=w.body.clone();
       const at=dx=>{
         w.body.x=start.x+dx;
         w.nav.update(0,m.camera);
         return mini.toDataURL();
       };
       try{
         const home=at(0);
         if(w.nav.prepareArrival){
           w.nav.prepareArrival([start.x-240,start.y,start.z]);
           w.nav.prepareArrival([start.x+240,start.y,start.z]);
           if(at(0)!==home)throw Error('Pending pin changed the current map');
         }
         const edge=at(59), across=at(65), far=at(240);
         const first=at(0), settled=at(0);
         if(new Set([home,edge,across,far]).size!==4 || first===far || first!==settled ||
            settled!==at(0))throw Error('Minimap failed to refresh across a jump');
         // Count actual road repaints without adding counters to game code.
         // Move beyond the cache capacity, then verify the map on return.
         const proto=CanvasRenderingContext2D.prototype, clear=proto.clearRect;
         let draws=0;
         proto.clearRect=function(...args){
           if(this.canvas.width===mini.width*3)draws++;
           return clear.apply(this,args);
         };
         try{
           const images=new Map();
           for(const offsets of [[480,720,960],[480,720,960],[1200,1440,1680,1920,2160,2400,2640],[480,720,960]]){
             draws=0;
             for(const dx of offsets){
               w.nav.prepareArrival([start.x+dx,start.y,start.z]);
               const map=at(dx);
               if(images.has(dx) && images.get(dx)!==map)throw Error('Stale minimap on return to '+dx);
               images.set(dx,map);
             }
             paints.push(draws);
           }
           shots.push(...images.values());
         }finally{proto.clearRect=clear;}
       }finally{w.body.copy(start);}
       return {shots,paints};
     }finally{
       m.camera.rotation.y=yaw;
       w.nav.show(!hidden);
       document.body.classList.toggle('quiet',quiet);
     }
   });
   console.log('Minimap road paints',paints);
   if(process.env.CHECK_MINI==='reuse' && (paints[1]!==0 || paints[3]!==3))
     throw Error('Unexpected road reuse or eviction');
   for(const [i,map] of maps.entries())await (await import('node:fs/promises')).writeFile(
     'test-results/'+basename(dir)+'-mini'+i+'.png',Buffer.from(map.split(',')[1],'base64'));
 }
 if(result.comparison){
   if(result.before)await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-before.jpg',Buffer.from(result.before.split(',')[1],'base64'));
   console.log(result.comparison);
   await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-pixels.json',JSON.stringify(result.comparison));
 }
 if(view==='street' && process.env.CHECK_CARD){
   const card=await p.evaluate(async()=>{
     const m=window.__mufu;
     await m.city.postcard();
     const [photo]=await m.city.albumStore.list();
     const bitmap=await createImageBitmap(photo.image);
     const canvas=document.createElement('canvas');
     canvas.width=64;canvas.height=36;
     const g=canvas.getContext('2d');
     // Sample only the picture, excluding the paper border and caption.
     g.drawImage(bitmap,60,60,1080,590,0,0,64,36);
     const pixels=g.getImageData(0,0,64,36).data;
     const values=pixels.filter((_,i)=>i%4===1);
     const range=Math.max(...values)-Math.min(...values);
     if(range<35)throw Error('Blank postcard');
     return {range,width:bitmap.width,height:bitmap.height,bytes:photo.image.size};
   });
   console.log('postcard',card);
   await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-card.json',JSON.stringify(card));
 }
 console.log(view,result.trees,result.inside);
 await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-'+view+'.jpg',Buffer.from(result.jpg.split(',')[1],'base64'));
 }
 if(process.env.HEAP_CHECK){
   // Keep forced collections out of every measured walk.
   const cdp=await p.context().newCDPSession(p);
   const samples=[];
   for(let i=0;i<3;i++){
     const start=performance.now();
     await cdp.send('HeapProfiler.collectGarbage');
     const ms=performance.now()-start;
     samples.push({ms,...await cdp.send('Runtime.getHeapUsage')});
   }
   await (await import('node:fs/promises')).writeFile('test-results/'+(process.env.SHOTS||basename(dir))+'-heap.json',JSON.stringify(samples));
   console.log('retained',samples.at(-1));
 }
 if(process.env.FIGURE_STUDY){
   const shots=await p.evaluate(()=>{
     const m=window.__mufu,w=m.city.world,f=w.people.figures,c=m.camera;
     w.placeAt(w.spawn('xinjiekou'));
     m.setClock(14,{sky:'clear',season:'summer'});
     m.step(3,.1);
     const b=w.body;
     w.traveller.root.visible=false;
     m.postfx.setStreet(false);
     m.postfx.atmosphere.enabled=false;
     const shots={};
     for(const [name,ids,yaw,height,distance,time,stride=0] of [
       ['suitzero',[8],0,1.4,1.2,0,0],
       ['suithalf',[8],0,1.4,1.2,0,.5],
       ['suitwalk',[8,8,8],0,1.4,1.56,1.05,.46],
       ['regular',[0,1,2],0,1.4,1.56,1.05,.46],
       ['glance',[0,1,2],0,1.4,1.56,1.05],
       ['blink',[0],0,1.44,.67,3.11],
       ['strideglance',[6,7,8],0,1.4,1.56,1.05,.46],
       ['heads',[0,1,2,3],-.3,1.46,1.72],
       ['jackets',[0,1,2,3],0,1.12,2.18],
       ['backs',[0,1,2,3],Math.PI,1.12,2.18],
       ['profiles',[4,5,6,7,8,9],1.12,1.44,2.68],
       ['side',[0,4,8],1.35,1.43,1.55],
       ['elders',[6,7,8,9],-.38,1.41,2.1],
       ['hand',[0],-1.27,.73,.68],
     ]){
       f.begin();
       ids.forEach((id,i)=>f.put(id,Math.cos(yaw),Math.sin(yaw),1,b.x+(i-(ids.length-1)/2)*.68,b.y,b.z-3,stride,.3,.2*i,time,.31*i));
       f.end(true);
       let x=0,y=height,z=0;
       if(name==='hand'){
         const mesh=f.meshes[0],g=mesh.geometry.attributes.position;
         const palm=g.count-7*108;
         const px=g.getX(palm),pz=g.getZ(palm);
         x=Math.cos(yaw)*px+Math.sin(yaw)*pz;
         z=-Math.sin(yaw)*px+Math.cos(yaw)*pz;
         y=g.getY(palm)-.05;
       }
       c.fov=44;c.updateProjectionMatrix();
       c.position.set(b.x+x,b.y+y,b.z-3+z+distance);
       c.lookAt(b.x+x,b.y+y,b.z-3+z);
       m.postfx.render();
       shots[name]=m.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
     }
     return shots;
   });
   for(const [name,jpg] of Object.entries(shots))await (await import('node:fs/promises')).writeFile(
     'test-results/'+(process.env.SHOTS||basename(dir))+'-'+name+'.jpg',Buffer.from(jpg,'base64'));
 }
}else{
if(dir!=='dist-ux-base'){
 await p.click('[data-act=first]');
 await p.route('**/zhongshan/walk.bin',r=>r.fulfill({status:503,body:''}),{times:1});
 await p.click('[data-go=now]');
 await p.waitForSelector('#journey-load button:last-child:visible');
 await p.click('#journey-load button:last-child');
 await p.waitForFunction(()=>window.__mufu.city.world?.id==='zhongshan',null,{timeout:90000});
 console.log('Retry OK');
 await p.evaluate(()=>window.__mufu.city.showPlan());
}
await p.evaluate(()=>{window.__mufu.city.enter('mufu',{walk:true})});
await p.waitForFunction(()=>!window.__mufu.city.active&&document.querySelector('#access-0'),null,{timeout:60000});
console.log(await p.evaluate(()=>{let m=window.__mufu;m.step(3,.1);let b=document.querySelector('#access-0').getBoundingClientRect();return [m.getStats().geometryBytes,b.x,b.y,document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.outerHTML.slice(0,100)]}));
}
}
if(errors.length)throw Error(errors.join("; "));
}finally{await browser.close();server.httpServer.close()}
