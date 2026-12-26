// Local Chrome captures and frame timings from the successive production builds.
import {readFile, writeFile} from 'node:fs/promises';
const data=async name=>JSON.parse(await readFile('test-results/'+name+'.json','utf8'));
const final=process.argv[2]||'dist-ease';
const indexed=final==='dist-indexed', turn=indexed||final==='dist-turn', depth=turn||final==='dist-edges', frames=depth||final==='dist-street';
const views=depth ? [
  ['street','Xinjiekou','Check the skyline, tree line and distant windows.'],
  ['upper','Upper floors','The trim now uses cached wall edges.'],
  ['shops','Street-level shops','Check the signs, entrances and glass.'],
  ['portrait','People','Unchanged geometry, hair and clothing.']
] : frames ? [
  ['portrait','Hands and hair','The fingers curl toward the palm. Look at the wrists and the different directions of the hair highlights.'],
  ['people','Walking poses','Five of ten figures, shown at fixed phases of their stride.'],
  ['upper','Above the shops','Compare the metal roof screens, stone fins, blinds and sun ledges.'],
  ['shops','Shop level','The new upper floors frame the existing shops. These are decorative interpretations.'],
  ['street','Street view','The Balanced preset spends less work on distant crowns, pavement and shadows.']
] : [
  ['entry','First steps at Zifeng','The distant city continues loading. Compare the tree beside the starting camera and the shops on the left.'],
  ['people','Five walkers','Same poses in each frame. Look at the head silhouettes, light across the sleeves and the four clothing treatments.'],
  ['shops','At the shop doors','New canopies, sills, signs and illustrated displays. The six fictional shops are decorative and cannot be entered.'],
  ['street','Across Xinjiekou','Check the buildings at walking distance. Moving traffic, weather and light can differ.']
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
report+=`<style>table{border-collapse:collapse;min-width:100%}td,th{padding:.52em;text-align:right;border-bottom:1px solid #ccc;font-variant-numeric:tabular-nums}td:first-child,th:first-child{text-align:left}section{overflow:auto}svg{width:100%;display:block;background:#fffcf3}details{margin-top:24px}</style>
`;
if(!frames){
report+=`<h2>Go to first movement</h2><p>From the interactive atlas at 10 Mbps and 80 ms latency. Verified by moving the player and reading a rendered pixel. Bytes cover completed requests at that point. Full-city streaming continues.</p>
<section><table><tr><th>Zifeng unless specified</th><th>World ready</th><th>Moved</th><th>MB</th></tr>`;
const entry=[['dist-check','Before'],['dist-arrival','Local rows · blocked camera, rejected'],['dist-walk','Trunk check'],['dist-detail','Shop and figure detail'],[final,'Final · reduced motion'],[final+'-normal','Final · default motion']];
for(const [id,title] of entry){
  const d=await data(id+'-entry');
  report+=`<tr><td>${title}</td><td>${(d.ready/1000).toFixed(2)} s</td><td>${(d.ms/1000).toFixed(2)} s</td><td>${(d.bytes/1e6).toFixed(2)}</td></tr>`;
}
for(const [id,title] of Object.entries({mufu:'Mufu',mochou:'Mochou',yuejiang:'Yuejiang',zijin:'Zijin'})){
  const d=await data(final+'-'+id+'-entry');
  report+=`<tr><td>${title} · default motion</td><td>${(d.ready/1000).toFixed(2)} s</td><td>${(d.ms/1000).toFixed(2)} s</td><td>${(d.bytes/1e6).toFixed(2)}</td></tr>`;
}
report+='</table></section>';
}
if(depth){
  const pixels=await data(final+'-pixels');
  const probe=(await data('dist-street-probe-walk')).probe;
  report+=`<h2>Rendering the same scene</h2>
  <p>Balanced at 896 × 504 internally and 1280 × 720 on screen throughout. Four frozen camera directions compared against the original sky order and projection gave ${pixels.reduce((n,x)=>n+x.changed,0)} changed RGBA channels. The independent screenshots below can differ in light and traffic.</p>
  <section><table><tr><th>Draw order</th><th>Median ms per frame</th></tr>
  ${['Original','Sky last','Skyline late and sky last · kept','Façades first as well · rejected'].map((name,i)=>`<tr><td>${name}</td><td>${probe.times[i].p50}</td></tr>`).join('')}</table></section>
  <p>Six batches per variant, eight draws each, two camera angles and GPU readback per batch. These timings isolate rendering. The walking tests below include simulation and frame scheduling.</p>
  <h2>Storefront updates</h2><p>Across 48 positions, median CPU time fell from 3.13 to 0.89 ms. The 90th percentile fell from 7.23 to 2.65 ms. Indexing the seven test meshes took 16.61 ms once. All 104,577 trim instances retained their colours and the maximum transform difference was below 0.00001.</p>`;
}
if(turn){
  const stages=['dist-edges-trace',...(indexed?['dist-turn']:[]),final,final+'-r2',final+'-r3'];
  report+=`<h2>Beginning the turn</h2><section><table><tr><th>Trial</th><th>New buffer bytes on frames 77–79</th><th>Frame 79</th><th>Frame 81</th></tr>`;
  for(const [i,name] of stages.entries()){
    const d=await data(name+'-walk');
    const bytes=[77,78,79].reduce((n,j)=>n+(d.trace.uploads[j]?.bufferData||0),0);
    report+=`<tr><td>${i===0?'Before prefetch':indexed && i===1?'Vertices alone':'Final '+(i-Number(indexed))}</td><td>${bytes.toLocaleString('en-US')}</td><td>${d.intervals[79]} ms</td><td>${d.intervals[81]} ms</td></tr>`;
  }
  report+='</table></section><p>These are new WebGL buffers during the first turn. Existing buffers, textures and data transferred earlier are excluded.</p>';
}
report+=`<h2>Walking and switching views</h2>
<p>Balanced, 1280 × 720, with traffic and the crowd loaded. Each trial starts with a jump to Xinjiekou. All 240 frames count toward FPS and peak time. Camera windows cover frames 46–60 and 76–210, including both switches and the turns. Walk columns exclude the first 30 frames. Camera frames overlap with walking. Lower times are better.</p>
<section><table><tr><th>Build</th><th>FPS</th><th>Peak ms</th><th>Walk p90 ms</th><th>Walk late / 210</th><th>Camera p90 ms</th><th>Camera peak ms</th><th>Camera over 33.3 ms</th></tr>`;
let charts='', summaries=[];
const followup=turn ? [['dist-edges','Cached edges 1'],['dist-edges-r2','Cached edges 2'],['dist-edges-r3','Cached edges 3'],['dist-edges-trace','Turn trace before prefetch']] : [];
if(turn && !indexed) followup.push(['dist-indexed','Vertex and index prefetch 1 · rejected'],['dist-indexed-r2','Vertex and index prefetch 2 · rejected'],['dist-indexed-r3','Vertex and index prefetch 3 · rejected']);
if(indexed) followup.push(['dist-turn','Vertex prefetch 1'],['dist-turn-r2','Vertex prefetch 2'],['dist-turn-r3','Vertex prefetch 3']);
const runs=depth ? [
 ['dist-street','Previous 1'],['dist-street-r2','Previous 2'],['dist-street-r3','Previous 3'],
 ['dist-street-probe','Before'],['dist-depth','Draw order and padding 1'],['dist-depth-r2','Draw order and padding 2'],['dist-depth-r3','Draw order and padding 3'],...followup,
 [final,'Final 1'],[final+'-r2','Final 2'],[final+'-r3','Final 3']
] : frames ? [
 ['dist-ease-repeat','Before'],['dist-shadow','Street shadows'],['dist-portraits','Hands and hair · first fit'],
 ['dist-blocks','Elbows and façades'],['dist-stop','Camera and grade · disk transfer active'],
 ['dist-ease-control','Previous build · control'],['dist-frame','Visibility limits'],['dist-frame-r2','Visibility limits · repeat'],['dist-frame-r3','Visibility limits · third run'],[final,'Final 1'],[final+'-r2','Final 2'],[final+'-r3','Final 3']
] : [['dist-check-turn','Before'],['dist-walk','Local landing'],['dist-detail','Figures, shops and tree shaders'],['dist-rank','Taxi and sectors'],['dist-rank-r2','Taxi and sectors · repeat'],[final,'Final 1'],[final+'-r2','Final 2'],[final+'-r3','Final 3']];
for(const [id,title] of runs){
  const d=await data(id+'-walk'), a=d.intervals;
  if(title.startsWith('Final')){
    const v=d.cameraDistance;
    if(!(d.distance>1 && v[45]>4 && v[74]<2 && v[210]>4 &&
      v.slice(46,74).some(x=>x>2 && x<4) && v.slice(166,210).some(x=>x>2 && x<4)))
      throw Error('Incomplete camera or walking sample '+id);
  }
  const c=[...a.slice(46,61),...a.slice(76,211)].sort((a,b)=>a-b);
  if(frames && title.startsWith('Final')){
    const switches=[...a.slice(46,61),...a.slice(166,181)];
    summaries.push({late:d.overBudget,turn:c.filter(t=>t>1000/30).length,
      switches:switches.filter(t=>t>1000/30).length,walk:d.sustained.overBudget,
      jump:a.indexOf(Math.max(...a)),fps:1000/d.frame.sumPerFrame});
  }
  const row=[title,(1000/d.frame.sumPerFrame).toFixed(1),d.frame.max,d.sustained.p90,d.sustained.overBudget,c[135],c.at(-1),c.filter(t=>t>1000/30).length+' / 150'];
  console.log(...row,d.sustained.overBudget,d.sustained.p90,d.cameraDistance?.[0]);
  report+='<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  if(title==='Before'||title.startsWith('Final')||id==='dist-ease-control') charts+=`<p>${title}</p><svg viewBox="0 0 960 135" role="img" aria-label="${title} frame intervals">
    <path fill="#dfeae1" d="M184 0h60v135h-60Z M304 0h540v135h-540Z"/>
    <path stroke="#b35128" d="M0 96.67h960"/>
    <polyline stroke="#164f42" stroke-width="1.8" fill="none" points="${a.map((v,i)=>[i*4,130-Math.min(128,v)].join(',')).join(' ')}"/></svg>`;
}
report+='</table></section><p>Green shading marks the camera windows. The orange line is the 30 FPS budget. Peaks above 128 ms are clipped in the plot and listed in the table. Builds group related changes and machine load varies.</p>'+charts;
if(frames){
  const total=k=>summaries.reduce((sum,row)=>sum+row[k],0);
  const hits=(k,n)=>((1-total(k)/(n*summaries.length))*100).toFixed(1)+'%';
  report+=`<h2>How often did frames arrive on time?</h2>
  <p>Across three final runs, <strong>${hits('walk',210)}</strong> of sustained walking frames, <strong>${hits('turn',150)}</strong> of camera frames and <strong>${hits('switches',30)}</strong> of view-switch frames met the 33.33 ms budget. The windows overlap. Across all frames, including arrival, the figure was <strong>${hits('late',240)}</strong>.</p>
  <p>Balanced now renders the street at 896 × 504 internally, upscaled to 1280 × 720. The controls stay at native resolution. ${depth?'The final build keeps the original packed vertex layout and caches storefront edges.':'The final build also removes hidden forest shadows and simplifies material calculations.'} The comparison uses local Chrome on this PC. Timings vary with machine load.</p>`;
}
for(const [id,title,caption] of views){
  const pair=await Promise.all([depth?'dist-street':frames?'v4-before':id==='entry'?'dist-check':'pass-before',final].map(async dir=>
    (await readFile('test-results/'+dir+'-'+id+'.jpg')).toString('base64')));
  report+=`<article><h2>${title}</h2><p>${caption}</p><figure>
  <img alt="Before · ${title}" src="data:image/jpeg;base64,${pair[0]}">
  <img class="after" alt="After · ${title}" src="data:image/jpeg;base64,${pair[1]}">
  </figure><label>Before<input aria-label="Compare ${title}" type="range" min="0" max="100" value="50"
  oninput="this.closest('article').style.setProperty('--split',this.value+'%')">After</label></article>`;
}
await writeFile(depth?'test-results/frame-comparison.html':frames?'test-results/street-comparison.html':'test-results/arrival-comparison.html',report+'</html>');
