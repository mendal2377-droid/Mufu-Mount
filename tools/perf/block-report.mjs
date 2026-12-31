// BLOCK_STUDY=1 SHOTS=block-<build> with first-map.mjs --city, then
// PIN=1 TRACE=1 TURN=1 RUN_ID=-block{1,2,3} with compare-walk.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
// --avenue uses AVENUE_STUDY=1 BLOCK_STUDY=1 SHOTS=<build> and RUN_ID=-avenue{1,2}.
// --station uses STATION_STUDY=1 SHOTS=station-<build> and RUN_ID=-station{1,2}.
const trees=process.argv.includes('--avenue'),station=process.argv.includes('--station');
// --ped uses FIGURE_STUDY=1 FIGURE_COST=1 and RUN_ID=-ped{1,2}.
const ped=process.argv.includes('--ped');
// --shops uses BLOCK_STUDY=1 and RUN_ID=-shoprun{1,2}.
const canopy=process.argv.includes('--canopy');
const shops=canopy || process.argv.includes('--shops');
const study=canopy?'canopyrun':shops?'shoprun':ped?'ped':station?'station':trees?'avenue':'block';
const title=canopy?'Xinjiekou · Balconies and trees':shops?'Xinjiekou · Along the shop windows':ped?'Walking through Nanjing':station?'Xinjiekou · Line 2':trees?'Trees across the street':'A city block';
const image=(build,name)=>'data:image/jpeg;base64,'+readFileSync('test-results/'+(ped||shops?'dist-':trees?'':study+'-')+build+'-'+name+'.jpg').toString('base64');
const stages=canopy?[['storefront','Original'],['trimfast','Building buffers'],['terraces','Balconies'],['lindens','Trees'],['laterturn','Delayed background uploads']]:shops?[['naturalwalk','Original'],['earlyled','Prepared signs'],['shopday','Shop interiors'],['storefront','Displays and plinths']]:
  ped?[['metrogate','Original'],['stride','Turns and stride'],['tailored','Clothing and faces']]:
  station?[['canopy','Original'],['pavilion','Pavilion'],['wayfinding','Signs before shader fix'],['metrogate','Final entrance']]:
  trees?[['frontview','Original'],['forks','Branches and crowns'],['canopy','Final silhouettes']]:
  [['walkerfit','Original'],['loggia','Upper floors'],['shopfront','Upper floors and shops']];
let html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mufu Mount · ${title}</title>
<style>
body{max-width:1040px;margin:40px auto;padding:0 4%;font:16px/1.5 system-ui;background:#f7f3e8;color:#153f36}
h1,h2{font:normal clamp(28px,4vw,44px) Georgia,serif;margin:24px 0 10px}h2{font-size:27px}
small{letter-spacing:.12em;font-weight:bold}figure{margin:0 0 36px}section{position:relative}
img{display:block;width:100%;border-radius:10px}.old{position:absolute;inset:0;clip-path:inset(0 50% 0 0)}
section:after{content:'';position:absolute;left:var(--x,50%);top:0;bottom:0;border-left:2px solid white}
input{width:100%;margin:14px 0 0;accent-color:#156951;cursor:ew-resize}
header{display:flex;justify-content:space-between}div{overflow:auto}
table{width:100%;white-space:nowrap;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px;border-bottom:1px solid #c1cbbe}
th:first-child,td:first-child{text-align:left}tr:last-child td{background:#e0ebdc}
</style><small>MUFU MOUNT &nbsp; / &nbsp; ${ped?'PEDESTRIANS':trees?'STREET TREES':'ARCHITECTURE'}</small>
<h1>${title}</h1>
<p>Drag the slider under each game capture to compare the same view. The background can vary as the city loads.</p>`;
if(trees)html+='<p>The isolated model views show a plane, broadleaf, willow and sunlit broadleaf from left to right. The intersection shows them at normal viewing distance. The new models use 108 triangles per broadleaf and 160 per willow, up from 30 each.</p>';
if(station)html+='<p>These stylized entrances use the game’s station names and line colours. The stairs are decorative. Press F at the entrance to choose a ride.</p>';
if(ped){
  const {walkPoint}=await import('../../src/world-people.js');
  const way={pts:[[0,0],[5,0],[5,5]],cum:[0,5,10]};
  const previous=d=>d<5?{x:d,z:.7}:{x:4.3,z:d-5};
  const current=d=>walkPoint(way,d,1,.7,{});
  const jump=f=>{
    const a=f(4.98),b=f(5.02);
    return (100*Math.hypot(a.x-b.x,a.z-b.z)).toFixed(1);
  };
  html+=`<h2>Turning a corner</h2><p>On a test path with a 90° bend, a walker travels 4 cm along the route, 70 cm off its centre. The old position jumped ${jump(previous)} cm. The new position moves ${jump(current)} cm on the inside curve. Dots show equal increments of route distance.</p><header>`;
  for(const [label,f,col] of [['Before',previous,'#a54b31'],['After',current,'#156951']]){
    html+=`<figure style="width:49%"><b>${label}</b><svg viewBox="0 0 320 235"><path d="M20 32 H270 V230" fill="none" stroke="#adb9ac" stroke-dasharray="6 5"/>`;
    for(let i=0;i<32;i++){
      const {x,z}=f(2.52+i*.16);
      html+=`<circle cx="${270+(x-5)*78}" cy="${32+z*78}" r="3.7" fill="${col}"/>`;
    }
    html+='</svg></figure>';
  }
  html+='</header>';
  html+='<h2>Portrait rendering</h2><p>Median full frame including GPU readback, across 24 renders after four warmups. These were separate Chrome sessions.</p>';
  for(const [build,name] of [stages[0],stages[2]]){
    const {times,triangles,draws}=JSON.parse(readFileSync('test-results/dist-'+build+'-figures.json','utf8'));
    if(times.length!==24)throw Error('Incomplete portrait');
    times.sort((a,b)=>a-b);
    html+='<p>'+name+' · '+((times[11]+times[12])/2).toFixed(1)+' ms · '+triangles+' triangles in '+draws+' draws</p>';
  }
}
for(const [name,title,before,after] of canopy?[
  ['roofline','Open railings and sunshades','trimfast','terraces'],
  ['avenue','Tree silhouettes','terraces','lindens'],
  ['corner','Street corner','storefront','lindens'],
  ['entry','From the pavement','storefront','lindens']
]:shops?[
  ['bakery','Bakery and café','naturalwalk','storefront'],
  ['books','Stationery and books','naturalwalk','storefront'],
  ['entry','Across the street','naturalwalk','storefront'],
  ['bakery','Second pass · menu and foundation','shopday','storefront']
]:ped?[
  ['backs','Back seams and straps','metrogate','tailored'],
  ['jackets','Pockets, lapels and stitching','metrogate','tailored'],
  ['heads','Eyes, brows and expressions','metrogate','tailored'],
  ['people','Full figures','metrogate','tailored']
]:station?[
  ['door','From the pavement','canopy','metrogate'],
  ['side','Along the road','canopy','metrogate'],
  ['door','Glass, stair treads and roof','canopy','pavilion'],
  ['door','Station signs and threshold','pavilion','metrogate']
]:trees?[
  ['avenue','Original to final','frontview','canopy'],
  ['corner','Across the intersection','frontview','canopy'],
  ['avenue','First pass · branches and layered foliage','frontview','forks'],
  ['avenue','Second pass · crown edges and trunk height','forks','canopy']
]:[
  ['corner','Both changes from the intersection','walkerfit','shopfront'],
  ['roofline','Balconies, blinds and rooftop screens','walkerfit','loggia'],
  ['entry','Awnings and entrance lighting','loggia','shopfront']
]){
  html+=`<figure><h2>${title}</h2><section>
  <img alt="Updated ${title}" src="${image(after,name)}">
  <img class="old" alt="Original ${title}" src="${image(before,name)}"></section>
  <input type="range" aria-label="Compare ${title}" oninput="const s=this.previousElementSibling;s.style.setProperty('--x',this.value+'%');s.lastElementChild.style.clipPath='inset(0 '+(100-this.value)+'% 0 0)'">
  <header><b>Before</b><b>After</b></header></figure>`;
}
if(station){
  html+='<h2>Station rendering</h2><p>Median side view frame including GPU readback across 24 renders after four warmups. Separate browser sessions can vary.</p>';
  for(const [build,name] of stages){
    const a=JSON.parse(readFileSync('test-results/station-'+build+'-station.json','utf8')).sort((a,b)=>a-b);
    if(a.length!==24)throw Error('Incomplete side view');
    html+='<p>'+name+' · '+((a[11]+a[12])/2).toFixed(2)+' ms</p>';
    console.log(name,(a[11]+a[12])/2);
  }
}
const repeats=build=>canopy && ['storefront','lindens','laterturn'].includes(build) ? [1,2,3] : trees||station||ped||shops ? [1,2] : [1,2,3];
if(shops){
  html+='<h2>Arrival</h2><p>Milliseconds per run. GPU readiness includes preparation and the wait until the first submitted street frame completes.</p><div><table><tr><th>Build</th><th>Run</th><th>Preparation</th><th>Building trim</th><th>Transit update</th><th>First frame</th><th>Fourth frame</th><th>GPU ready</th></tr>';
  for(const [build,name] of stages)for(const run of repeats(build)){
    const {arrival:a,intervals}=JSON.parse(readFileSync('test-results/dist-'+build+'-'+study+run+'-walk.json','utf8'));
    const row=[name,run,...[a.prepareMs,a.costs.fronts,a.costs.transit,intervals[0],intervals[3],a.gpuReadyMs].map(v=>v.toFixed(1))];
    html+='<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }
  html+='</table></div>';
}
html+='<h2>Walking and camera movement</h2><div><table><tr><th>Build</th><th>Run</th><th>Walk FPS</th><th>Late</th><th>Worst, ms</th><th>Camera FPS</th><th>Camera late</th><th>Arrival peak, ms</th></tr>';
const fps=t=>(1000*t.length/t.reduce((s,v)=>s+v,0)).toFixed(1);
const late=t=>t.filter(v=>v>1000/30).length+' / '+t.length;
for(const [build,name] of stages){
  const runs=repeats(build).map(i=>{
    const r=JSON.parse(readFileSync('test-results/dist-'+build+'-'+study+i+'-walk.json','utf8'));
    if(!r.pin || !r.shadow || r.dpr!==1 || r.width!==896 || r.cameraDistance.length!==240 || r.intervals.length!==240)
      throw Error('Check settings for '+build);
    return r.intervals;
  });
  for(const [i,samples] of [...runs.map(r=>[r]),runs].entries()){
    const walk=samples.flatMap(t=>t.slice(30));
    const camera=samples.flatMap(t=>t.slice(46,61).concat(t.slice(76,211)));
    const arrival=samples.flatMap(t=>t.slice(0,30));
    const row=[name,i===runs.length?'All':i+1,fps(walk),late(walk),Math.max(...walk).toFixed(1),
      fps(camera),late(camera),Math.max(...arrival).toFixed(1)];
    console.log(row.join('  '));
    html+='<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }
}
html+=`</table></div><p>Local Chrome, Balanced, shadows enabled, 1280 × 720 viewport. Each walk excludes the first 30 arrival intervals. Camera turns and switches are a subset of walking. Late frames exceed 33⅓ ms.</p>
<p>Each build adds to the previous one. Differences between repeats make it hard to isolate the rendering cost of these details. ${canopy?'Two runs per build plus a third run for the original, trees and delayed uploads. The last change affects upload timing only. Building details are artistic additions. The avenue view isolates the models above the city. Broadleaf trees went from 108 to 148 triangles and willows stayed at 160.':shops?'The first comparison ran in both orders. The shop names and window displays are fictional.':ped?'The second comparison ran in reverse order.':station?'The first three builds ran in both orders. The final build ran twice after those tests.':trees?'The final tree build ran last in both comparisons.':'Run order varied. Unit tests ran during the first shop build check. The buildings and shop names are artistic additions.'}</p></html>`;
writeFileSync('test-results/'+study+'-study.html',html);
