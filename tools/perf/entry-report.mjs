import {readFileSync,writeFileSync} from 'node:fs';
const load=name=>JSON.parse(readFileSync('test-results/'+name+'.json'));
const median=xs=>{const s=xs.toSorted((a,b)=>a-b);return (s[(s.length-1)>>1]+s[s.length>>1])/2};
const repeat=name=>[name,name+'2',name+'3'];
const stages=[
  ['Local · prior build',repeat('previous')],
  ['Bake relief',repeat('relief')],
  ['Index paths',repeat('paths')],
  ['Start landing on click',repeat('early')],
  ['Compress relief',['packed-local']],
  ['Local · clean build',['verify-local']],
  ['10 Mbps · indexed paths',['slow']],
  ['Start landing on click',repeat('early-slow')],
  ['Compress relief',repeat('packed')],
  ['10 Mbps · clean build',repeat('verify')],
  ['10 Mbps · small batch check',['mixed']],
  ['Local · forced cache failure',['fallback']]
];
const link=(s,i)=>'<a href="'+s+'.json">'+(i+1)+'</a>';
const row=xs=>'<tr>'+xs.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
const entries=stages.map(([label,names])=>{
  const files=names.map(n=>n+'-entry'),ds=files.map(load);
  const m=k=>(median(ds.map(d=>d[k]))/1000).toFixed(2);
  const worst=(Math.max(...ds.map(d=>d.ready))/1000).toFixed(2);
  console.log(label,m('map'),m('clickToWalk'),m('ready'),worst);
  return row([label,files.map(link).join(' '),m('map'),m('clickToWalk'),m('ready'),worst,
    '<meter min="0" max="20" value="'+m('ready')+'"></meter>']);
}).join('');
const walkGroups=[
  ['Prior build',['final','final-r2','final-r3']],
  ['Bake relief',['relief']],['Index paths',['paths']],['Early landing',['early']],['Compressed relief',['packed']],
  ['Reuse canvas · rejected',repeat('led')],['Direct pixels',repeat('pixels')]
];
const late=a=>a.filter(x=>x>1000/30).length+'/'+a.length;
walkGroups.push(['Clean · full batches',repeat('all')],['Clean · filtered batches',repeat('view')]);
walkGroups.push(['Small batch check',['r1','r2','r3']]);
const walks=walkGroups.map(([label,names])=>{
  const prefix=label==='Small batch check'?'dist-mixed-':label.startsWith('Clean')?'dist-cold-verify-':'dist-lens-';
  const files=names.map(n=>prefix+n+'-walk'),ds=files.map(load),runs=ds.map(d=>d.intervals);
  if(label.startsWith('Clean') && ds.some(d=>d.cullTrees!==label.includes('filtered')))throw Error(label);
  const walk=runs.flatMap(a=>a.slice(30)),cam=runs.flatMap(a=>a.slice(46,61).concat(a.slice(76,211)));
  const fields=[label,files.map(link).join(' '),(1000*walk.length/walk.reduce((a,b)=>a+b)).toFixed(1),
    late(walk),late(cam),late(runs.flatMap(a=>a.slice(46,61).concat(a.slice(166,181)))),
    Math.max(...cam),Math.max(...runs.flatMap(a=>a.slice(0,30))),Math.round(median(ds.map(d=>d.arrival.gpuReadyMs)))];
  console.log(label,fields.slice(2));return row(fields);
}).join('');
const led=load('led-compare'),memory=load('pixels-soak');
const table=(titles,rows)=>'<table><thead><tr>'+titles.split('|').map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>';
writeFileSync('test-results/city-progress.html',`<!doctype html><meta charset=utf-8><title>Zifeng · City performance</title>
<style>body{font:16px/1.55 system-ui;max-width:1100px;margin:3vw auto;padding:20px;color:#173535;background:#faf7ef}h1,h2{font-family:Georgia}table{font-size:14px;width:100%;font-variant-numeric:tabular-nums;border-collapse:collapse}td,th{text-align:right;padding:9px 6px;border-bottom:1px solid #cbdad2}td:first-child,th:first-child{text-align:left}tr:hover{background:#e0ece6}a{color:#08685c;padding:3px}meter{width:100%}p{max-width:88ch}img{width:49%}h2{margin-top:2em}</style>
<h1>From the map to Zifeng</h1>
<p>Chrome on Windows, Balanced, 1280 × 720. Each number under Runs links to a fresh session. Medians in seconds unless marked worst. The map time is the first frame the place selector accepts a choice. Walking requires movement of more than 3 cm and an observed GPU fence. Background traffic and forest work can continue. The network simulation uses 10 Mbps and 80 ms latency. External font requests were stubbed.</p>
${table('Stage|Runs|Map|Click to walk|Full visit|Worst visit|0–20 seconds',entries)}
<p>The atlas now uses a build-time copy of the original mesh, with exact byte deltas reducing its compressed payload from 1,003,751 to 389,068 bytes. Local path checks use a grid. A queued pin starts loading before the engine takes over. When the mesh download failed, the original generator recovered with a longer wait.</p>
<h2>Walking and camera turns</h2>
<p>Each 240-frame test holds W at Xinjiekou. Late means over 33.33 ms. Walking covers frames 30–239. Camera samples cover 46–60 and 76–210, including the two switches at 46–60 and 166–180. Jump is the worst interval during frames 0–29. Ready includes neighbourhood loading through the first observed GPU fence.</p>
${table('Stage|Runs|Walk FPS|Walk late|Camera late|Switch late|Camera max ms|Jump max ms|Ready median ms',walks)}
<p>The clean build alternated all nearby tree instances with camera filtering in the order full, filtered, filtered, full, full, filtered. Both keep the same shadows. Small batch check keeps nearby batches intact for up to 144 instances, using the original visibility filter in denser locations. Timing varied widely. The first direct-pixel trial alone missed 95 walking frames. All trials count. Neither the camera nor walking reached a steady 30 FPS. Sign drawing matched in all four size comparisons. Median sign redraw with GPU readback was ${median(led.time[0]).toFixed(2)} ms using a canvas and ${median(led.time[1]).toFixed(2)} ms using bytes. <a href="led-compare.json">Sign checks</a></p>
<h2>Thirty simulated minutes</h2>
<p>Gulou and Xinjiekou alternated each minute. Simulation ran at five steps per second and rendered every tenth step. JavaScript heap after forced collection changed from ${memory[0].heapMiB} to ${memory.at(-1).heapMiB} MiB. Geometry count held at 655, programs at 41 and textures at 42–43. This test does not measure full GPU memory or prolonged real-time frame pacing. <a href="pixels-soak.json">Session samples</a></p>
<h2>Street and shop views</h2><p>Previous build on the left, clean production build on the right. Separate captures can vary in traffic and lighting.</p>
${['street','shops','people','metro'].map(view=>['dist-lens-final','dist-mixed'].map(build=>'<img alt="'+build+' '+view+'" src="'+build+'-'+view+'.jpg">').join(' ')).join('<br>')}`);
