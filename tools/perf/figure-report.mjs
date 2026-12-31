// node tools/perf/figure-report.mjs after FIGURE_STUDY and FIGURE_COST
import {readFileSync,writeFileSync} from 'node:fs';
const file=(build,suffix)=>'test-results/dist-'+build+'-'+suffix;
const read=(build,suffix)=>JSON.parse(readFileSync(file(build,suffix),'utf8'));
const image=(build,name)=>'data:image/jpeg;base64,'+readFileSync(file(build,name+'.jpg')).toString('base64');
const motion=process.argv.includes('--motion');
const profiles=motion || process.argv.includes('--profiles');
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
if(motion)html+='<p>Compare the blink and glance against the original. The final build adds one invisible zero-area triangle per figure to keep the pose lookup aligned. The last view isolates the first frame after switching to the suited pedestrian. The portrait benchmark uses walkers 0 through 4, so the walking route provides the broader crowd comparison.</p>';
const views=motion?[
  ['blink','At the midpoint of a blink'],['glance','A glance from the left walker'],['strideglance','Head turn and repaired suit mid-stride'],
  ['suitzero','First appearance of the suited walker','glance']
]:profiles?[
  ['side','Jaw and fringe'],['heads','From the front'],['hand','Thumb and fingertips'],
  ['profiles','Side views'],['elders','Older walkers'],['side','First fit to final shape','jawline']
]:[['portrait','At street level'],['hand','Wrist, thumb and fingertips'],['heads','Hairlines and expressions'],['profiles','Side views'],['people','Walking poses']];
for(const [name,title,before=motion?'profilefinal':profiles?'tailored':'pinroads'] of views){
  html+=`<figure><h2>${title}</h2><section>
  <img alt="Updated ${title}" src="${image(motion?'naturalwalk':profiles?'contour':'walkerfit',name)}">
  <img class="old" alt="Original ${title}" src="${image(before,name)}"></section>
  <input type="range" aria-label="Compare ${title}" oninput="const s=this.previousElementSibling;s.style.setProperty('--x',this.value+'%');s.lastElementChild.style.clipPath='inset(0 '+(100-this.value)+'% 0 0)'">
  <header><b>Before</b><b>After</b></header></figure>`;
}
const fits=motion?[['profilefinal','Before'],['glance','Blink and glance'],['activefig','Skip empty groups (discarded)'],['suitfit','Replacement rig (discarded)'],['poseinit','Early upload (discarded)'],['poseatlas','Shared texture (discarded)'],['poseid','Shared texture by instance (discarded)'],['vertexid','Explicit vertex IDs (discarded)'],['basezero','Zero-based draw, late compilation'],['profilefinal','Original retest',[3,4]],['basezero','Late compilation retest',[3,4]],['naturalwalk','Zero-based draw, early compilation']]:[['tailored','Original'],['jawline','First fit'],['posecache','Vertex sharing · discarded'],['contour','Final fit']];
html+='<h2>Performance by build</h2><div><table><tr><th>Build</th><th>Triangles</th><th>Portrait, ms</th><th>Walk FPS</th><th>Late / 420</th><th>Worst, ms</th>'+(profiles?'<th>Camera FPS</th><th>Late / 300</th>'+(motion?'<th>Arrival peak, ms</th>':''):'')+'</tr>';
for(const [build,name,runs=[1,2]] of profiles?fits:stages){
  const cost=read(build,'figures.json'),times=cost.times.sort((a,b)=>a-b);
  const samples=runs.map(i=>read(build,(motion?'motion':profiles?'modelpass':'model')+i+'-walk.json').intervals);
  const arrival=Math.max(...samples.flatMap(a=>a.slice(0,30)));
  const walk=samples.flatMap(a=>a.slice(30));
  const turns=samples.flatMap(a=>a.slice(46,61).concat(a.slice(76,211)));
  if(walk.length!==420 || times.length!==24 || cost.draws!==5)throw Error('Incomplete '+build);
  html+='<tr>'+[name,cost.triangles,runs[0]===3?'—':((times[11]+times[12])/2).toFixed(1),
    (420000/walk.reduce((s,t)=>s+t,0)).toFixed(1),walk.filter(t=>t>1000/30).length,
    Math.max(...walk).toFixed(1),...(profiles?[(300000/turns.reduce((s,t)=>s+t,0)).toFixed(1),turns.filter(t=>t>1000/30).length]:[]),...(motion?[arrival.toFixed(1)]:[])].map(v=>'<td>'+v+'</td>').join('')+'</tr>';
}
html+=`</table></div><p>The portrait test counts triangles for five characters in five draws. It times the whole frame including GPU readback, using the median of 24 renders after four warmups.</p>
<p>Walking uses two Balanced runs at 1280 × 720 in local Chrome. Each excludes the first 30 arrival intervals. Late frames exceed 33.3 ms. ${profiles?'The camera samples are a subset of walking. Small timing differences may reflect system load.':'The original retest used the unchanged build interleaved with the final build. The large difference between the two baseline samples limits conclusions about FPS.'}</p></html>`;
writeFileSync(motion?'test-results/motion-study.html':profiles?'test-results/profile-study.html':'test-results/figure-study.html',html);
