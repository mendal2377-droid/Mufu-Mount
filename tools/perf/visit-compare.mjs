// After first-map.mjs runs for dist-ux-base and dist-check (including --city).
import {readFile, writeFile} from 'node:fs/promises';

const city=process.argv.includes('--stream');
const views=city ? [
  ['people','People','Five walkers staged at the same steps of their walk cycles. Look at the faces, shirts and hands.'],
  ['street','Xinjiekou','Look at the retail frontage, tower trim and the depth of the tree line. The decorative entrances are artistic additions.'],
  ['entry','Gulou arrival','The first three simulation steps. The new view starts with nearby cells while the rest stream in.']
] : [
  ['metro','Inside Line 2','Separate seats and door bays, grips, poles, a gangway and window frames. The fittings are an artistic interpretation.'],
  ['people','Walkers','Five of the ten animated figures, staged for comparison. Proportions and shoes changed across all eight poses.'],
  ['street','Xinjiekou','Look at the trunks and forks, the near windows at right and the distant canopy. Some towers still have plain walls.'],
  ['map','The first choice','The place selector reaches all 18 destinations, including closely spaced pins.']
];
let report=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tiny Nanjing · Before and after</title>
<style>
*{box-sizing:border-box}body{max-width:1180px;margin:auto;padding:3vw;background:#f6f1e4;color:#193d34;font:16px/1.5 system-ui}
h1,h2{font:normal clamp(28px,4vw,48px)/1.1 Georgia,serif;margin:.5em 0}h2{font-size:30px}
article{margin:3em 0 5em}figure{position:relative;margin:0;isolation:isolate}img{width:100%;display:block}
.after{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split,50%))}
figure:after{content:'';position:absolute;left:var(--split,50%);top:0;bottom:0;width:2px;background:#fff}
label{display:flex;align-items:center;gap:15px;margin-top:8px}input{flex:1;accent-color:#286150;cursor:ew-resize;height:32px}
small{letter-spacing:.14em;text-transform:uppercase}p{max-width:760px}strong{font-weight:600}
</style><small>Tiny Nanjing &nbsp; / &nbsp; Local Chrome captures</small><h1>Before and after</h1>
<p>Move a slider left to see the revised view, or right to see the original. Each pair uses the same camera setup. Lighting and moving street activity can differ between runs.</p>`;
if(city){
  const data=async name=>JSON.parse(await readFile('test-results/'+name+'.json','utf8'));
  const entry=await Promise.all(['dist-city-base','dist-stream','dist-check'].map(d=>data(d+'-entry')));
  const stages=[
    ['dist-city-base','Before this pass'],['dist-stream','Streamed city'],
    ['dist-pace','Street visibility and lighting'],['dist-check','Traffic, lake, faces and 78% street resolution'],
    ['dist-check-r1','Full blocks of new trim · rejected'],['dist-check-r2','Local trim, camera refresh and tree range'],
    ['dist-check-r3','Transit and cuffs'],['dist-check-r4','Exit prefetch'],['dist-check-r5','Repeat with ride checks'],
    ...[6,7,8].map(i=>['dist-check-r'+i,'Final walk '+(i-5)])
  ];
  const samples=await Promise.all(stages.map(async ([key,name])=>({name,...await data(key+'-walk')})));
  const seconds=t=>(t/1000).toFixed(2)+' s';
  report+=`<style>table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
    th,td{padding:10px;border-bottom:1px solid #193d3425;text-align:right;white-space:nowrap}
    th:first-child,td:first-child{text-align:left}section{overflow:auto}summary{cursor:pointer;padding:12px 0}
    tr:last-child{font-weight:bold}svg{display:block;width:100%;background:#fffaf0;margin:6px 0 16px}
    </style><h2>Choosing Zifeng Tower</h2><p>Cold city visit from a ready atlas, 10 Mbps and 80 ms latency. The movement check includes three controlled steps and a GPU readback.</p>
    <section><table><tr><th>Build</th><th>Completed transfers</th><th>World ready</th><th>Movement checked</th></tr>
    ${entry.map((e,i)=>`<tr><td>${['Before','Streaming only','Final'][i]}</td><td>${(e.bytes/1e6).toFixed(2)} MB</td><td>${seconds(e.ready)}</td><td>${seconds(e.ms)}</td></tr>`).join('')}</table></section>
    <h2>Walking at Xinjiekou</h2><p>Local Chrome, Balanced, 1280 × 720. Each run starts at the same junction. A 30 FPS frame has 33.3 ms. Red bars exceed that budget. The thin line marks the budget and bars above 100 ms are clipped.</p>`;
  for(const s of samples.slice(-3)){
    const bars=s.intervals.map((ms,i)=>{
      const h=Math.min(100,ms);
      return `<rect x="${4*i}" y="${100-h}" width="3.3" height="${h}" fill="${ms>1000/30?'#b5482d':'#32765d'}"><title>Frame ${i+1} · ${ms} ms</title></rect>`;
    });
    report+=`<strong>${s.name}</strong> · ${(1000/s.frame.sumPerFrame).toFixed(1)} FPS · ${240-s.overBudget} of 240 frames within budget
    <svg viewBox="0 0 960 100" role="img" aria-label="Frame intervals for ${s.name}">${bars.join('')}<path stroke="#112f2b" stroke-width="1" d="M0 66.67H960"/></svg>`;
  }
  report+=`<details open><summary>All measured passes</summary><section><table><tr><th>Stage</th><th>Avg FPS</th><th>Median ms</th><th>P90 ms</th><th>Worst ms</th><th>Over 100 ms</th></tr>
    ${samples.map(s=>`<tr><td>${s.name}</td><td>${(1000/s.frame.sumPerFrame).toFixed(1)}</td><td>${s.frame.p50}</td><td>${s.frame.p90}</td><td>${s.frame.max}</td><td>${s.over100}</td></tr>`).join('')}</table></section></details>
    <p>These are successive builds. Some changes were tested together. Traffic, machine load and time spent compiling shaders varied. Final street rendering uses 998 × 562 internally, with the interface at full resolution.</p>`;
}
for(const [id,title,caption] of views){
  const pair=await Promise.all([city?'dist-city-base':'dist-ux-base','dist-check'].map(async dir=>
    (await readFile('test-results/'+dir+'-'+id+'.jpg')).toString('base64')));
  report+=`<article><h2>${title}</h2><p>${caption}</p><figure>
  <img alt="Before · ${title}" src="data:image/jpeg;base64,${pair[0]}">
  <img class="after" alt="After · ${title}" src="data:image/jpeg;base64,${pair[1]}">
  </figure><label>Before<input aria-label="Compare ${title}" type="range" min="0" max="100" value="50"
  oninput="this.closest('article').style.setProperty('--split',this.value+'%')">After</label></article>`;
}
await writeFile(city?'test-results/city-comparison.html':'test-results/visit-comparison.html',report+'</html>');
