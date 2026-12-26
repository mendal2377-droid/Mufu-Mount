// BLOCK_STUDY=1 SHOTS=block-<build> with first-map.mjs --city, then
// PIN=1 TRACE=1 TURN=1 RUN_ID=-block{1,2,3} with compare-walk.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
const image=(build,name)=>'data:image/jpeg;base64,'+readFileSync('test-results/block-'+build+'-'+name+'.jpg').toString('base64');
const stages=[['walkerfit','Original'],['loggia','Upper floors'],['shopfront','Upper floors and shops']];
let html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mufu Mount · A city block</title>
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
</style><small>MUFU MOUNT &nbsp; / &nbsp; ARCHITECTURE</small>
<h1>A city block</h1>
<p>Drag the slider under each game capture to compare the same view. The background can vary as the city loads.</p>`;
for(const [name,title,before,after] of [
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
html+='<h2>Walking and camera movement</h2><div><table><tr><th>Build</th><th>Run</th><th>Walk FPS</th><th>Late</th><th>Worst, ms</th><th>Camera FPS</th><th>Camera late</th><th>Arrival peak, ms</th></tr>';
const fps=t=>(1000*t.length/t.reduce((s,v)=>s+v,0)).toFixed(1);
const late=t=>t.filter(v=>v>1000/30).length+' / '+t.length;
for(const [build,name] of stages){
  const runs=[1,2,3].map(i=>{
    const r=JSON.parse(readFileSync('test-results/dist-'+build+'-block'+i+'-walk.json','utf8'));
    if(!r.pin || !r.shadow || r.dpr!==1 || r.width!==896 || r.cameraDistance.length!==240 || r.intervals.length!==240)
      throw Error('Check settings for '+build);
    return r.intervals;
  });
  for(const [i,samples] of [...runs.map(r=>[r]),runs].entries()){
    const walk=samples.flatMap(t=>t.slice(30));
    const camera=samples.flatMap(t=>t.slice(46,61).concat(t.slice(76,211)));
    const arrival=samples.flatMap(t=>t.slice(0,30));
    const row=[name,i===3?'All':i+1,fps(walk),late(walk),Math.max(...walk).toFixed(1),
      fps(camera),late(camera),Math.max(...arrival).toFixed(1)];
    console.log(row.join('  '));
    html+='<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }
}
html+=`</table></div><p>Local Chrome, Balanced, shadows enabled, 1280 × 720 viewport. Each walk excludes the first 30 arrival intervals. Camera turns and switches are a subset of walking. Late frames exceed 33⅓ ms.</p>
<p>Each build adds to the previous one. Run order varied. Unit tests ran during the first shop build check. Differences between repeats make it hard to isolate the rendering cost of these details. The buildings and shop names are artistic additions.</p></html>`;
writeFileSync('test-results/block-study.html',html);
