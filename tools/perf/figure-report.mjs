// node tools/perf/figure-report.mjs after FIGURE_STUDY and FIGURE_COST
import {readFileSync,writeFileSync} from 'node:fs';
const file=(build,suffix)=>'test-results/dist-'+build+'-'+suffix;
const read=(build,suffix)=>JSON.parse(readFileSync(file(build,suffix),'utf8'));
const image=(build,name)=>'data:image/jpeg;base64,'+readFileSync(file(build,name+'.jpg')).toString('base64');
const stages=[['pinroads','Original'],['handcurl','Hands'],['hairflow','Hair'],['newfaces','Eyes and brows'],['facefit','First profile adjustment'],['pinroads','Original · retest',[3,4]],['walkerfit','Final fit']];
let html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mufu Mount · People on foot</title>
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
</style><small>MUFU MOUNT &nbsp; / &nbsp; CHARACTER STUDY</small>
<h1>People on foot</h1>
<p>Drag the slider under each game capture to compare the same pose and camera. The background can vary as the city loads.</p>`;
for(const [name,title] of [['portrait','At street level'],['hand','Wrist, thumb and fingertips'],['heads','Hairlines and expressions'],['profiles','Side views'],['people','Walking poses']]){
  html+=`<figure><h2>${title}</h2><section>
  <img alt="Updated ${title}" src="${image('walkerfit',name)}">
  <img class="old" alt="Original ${title}" src="${image('pinroads',name)}"></section>
  <input type="range" aria-label="Compare ${title}" oninput="const s=this.previousElementSibling;s.style.setProperty('--x',this.value+'%');s.lastElementChild.style.clipPath='inset(0 '+(100-this.value)+'% 0 0)'">
  <header><b>Before</b><b>After</b></header></figure>`;
}
html+='<h2>Performance by build</h2><div><table><tr><th>Build</th><th>Triangles</th><th>Portrait, ms</th><th>Walk FPS</th><th>Late / 420</th><th>Worst, ms</th></tr>';
for(const [build,name,runs=[1,2]] of stages){
  const cost=read(build,'figures.json'),times=cost.times.sort((a,b)=>a-b);
  const walk=runs.flatMap(i=>read(build,'model'+i+'-walk.json').intervals.slice(30));
  if(walk.length!==420 || times.length!==24 || cost.draws!==5)throw Error('Incomplete '+build);
  html+='<tr>'+[name,cost.triangles,runs[0]===3?'—':((times[11]+times[12])/2).toFixed(1),
    (420000/walk.reduce((s,t)=>s+t,0)).toFixed(1),walk.filter(t=>t>1000/30).length,
    Math.max(...walk).toFixed(1)].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
}
html+=`</table></div><p>Each stage includes the preceding changes. The portrait test counts triangles for five characters in five draws. It times the whole frame including GPU readback, using the median of 24 renders after four warmups.</p>
<p>Walking uses two Balanced runs at 1280 × 720 in local Chrome. Each excludes the first 30 arrival intervals. Late frames exceed 33.3 ms. The original retest used the unchanged build interleaved with the final build. The large difference between the two baseline samples limits conclusions about FPS.</p></html>`;
writeFileSync('test-results/figure-study.html',html);
