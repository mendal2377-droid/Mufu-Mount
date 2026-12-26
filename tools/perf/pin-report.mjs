// Generate an offline report from the six prepared-pin replays and street soak.
import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync('test-results/'+name+'.json','utf8'));
const samples=read('pinroads-ten-realtime');
const limit=1000/30;
const fmt=t=>t.toFixed(1);
const sum=a=>a.reduce((s,t)=>s+t,0);
function median(values){
  const a=values.slice().sort((a,b)=>a-b);
  return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2;
}
function stats(values){
  const a=values.slice().sort((a,b)=>a-b);
  return {fps:1000*a.length/sum(a),late:a.filter(t=>t>limit).length,
    p99:a[Math.ceil(a.length*.99)-1],worst:a.at(-1),over100:a.filter(t=>t>100).length};
}
const visits=['packedtrees','pinroads'].map(build=>[1,2,3].map(run=>{
  const {replay}=read('dist-'+build+'-roads'+run+'-walk');
  if(replay.length!==24 || replay.some(v=>!v.prepare || !v.treeHit || v.quiet || !Number.isFinite(v.prepareMs)))
    throw Error('Expected 24 prepared visits with a visible map');
  return replay;
}));
const all=samples.flatMap(s=>s.frames),walk=stats(all);
function views(s){
  return s.switches.map(start=>{
    const times=[];
    for(let i=start;i<s.frames.length && sum(times)<240;i++)times.push(s.frames[i]);
    if(sum(times)<240)throw Error('Partial camera window');
    return times;
  });
}
const switches=samples.flatMap(views);
const labels=['Before','Cached'];
let html=`<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mufu Mount · Street performance</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1060px;padding:4vw;background:#f7f4eb;color:#163b38;font:16px/1.5 system-ui;font-variant-numeric:tabular-nums}
h1,h2{font-family:Georgia,serif;line-height:1.1;font-weight:500}h1{font-size:clamp(34px,5vw,58px);margin:12px 0}
h2{font-size:30px;margin:35px 0 12px}small,aside{color:#526964}small{letter-spacing:.12em;font-weight:bold}
section{overflow-x:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{text-align:right;padding:9px;border-bottom:1px solid #c9d1c9}th:first-child,td:first-child{text-align:left}
th{font-size:13px;background:#e4ebe3}tr:hover{background:#fff}summary{cursor:pointer;padding:12px 0;font-weight:600}
.cards{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(165px,1fr))}.cards div{background:#164640;color:white;padding:16px;border-radius:7px}
strong{font-size:28px;display:block}.warn{color:#a53b1c;font-weight:600}
svg{width:100%;display:block}details{border-top:1px solid #bbc7bf}p,aside{max-width:85ch}aside{font-size:14px;margin:12px 0}
</style><small>MUFU MOUNT &nbsp; / &nbsp; PERFORMANCE TEST</small>
<h1>Walking and teleport arrivals</h1>
<p>Local Chrome · Balanced quality · 1280 × 720 · ${samples.length} minutes on foot at Xinjiekou</p>
<div class="cards"><div>Average FPS<strong>${fmt(walk.fps)}</strong></div>
<div>Frames within 33.3 ms<strong>${(100-100*walk.late/all.length).toFixed(2)}%</strong></div>
<div>Worst interval<strong>${fmt(walk.worst)} ms</strong></div>
<div>Switches with a late frame<strong>${switches.filter(w=>stats(w).late).length} / ${switches.length}</strong></div></div>
<h2>Frame pacing over time</h2>
<p>Each bar shows the slowest frame in a second. Orange marks a missed 30 FPS deadline. Red marks a gap above 100 ms. Hover for values.</p>`;
const peaks=[];
for(const s of samples){
  let time=0;
  const row=Array(60).fill(0);
  for(const t of s.frames){
    const i=Math.min(59,Math.floor(time/1000));
    row[i]=Math.max(row[i],t);
    time+=t;
  }
  peaks.push(...row);
}
const x=i=>48+860*i/peaks.length;
const y=t=>196-172*Math.log2(1+t/16.67)/Math.log2(1+Math.max(110,walk.worst)/16.67);
html+='<svg viewBox="0 0 920 226" role="img" aria-label="Peak frame intervals by second, logarithmic scale">';
for(const t of [16.67,limit,100,200,400,800].filter(t=>y(t)>6))
  html+=`<path d="M48 ${y(t)}H908" stroke="#bbc7bf"/><text x="42" y="${y(t)+4}" text-anchor="end" font-size="12">${Math.round(t)}</text>`;
peaks.forEach((t,i)=>{
  html+=`<rect x="${x(i)}" y="${y(t)}" width="${860/peaks.length}" height="${196-y(t)}" fill="${t>100?'#a02f1d':t>limit?'#d77818':'#28776a'}"><title>${Math.floor(i/60)}m ${i%60}s · ${fmt(t)} ms</title></rect>`;
});
for(let i=0;i<=samples.length;i++)html+=`<text x="${x(i*60)}" y="215" font-size="12" text-anchor="middle">${i}m</text>`;
html+='</svg><aside>Vertical scale in milliseconds, compressed logarithmically. The table gives exact peaks.</aside>';
function table(headers,rows){
  return '<section><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>';
}
html+=table(['Minute','FPS','Late / frames','p99 (ms)','Worst (ms)','Over 100 ms','Late in switches'],samples.map(s=>{
  const a=stats(s.frames),v=views(s).flat();
  return [s.minute,fmt(a.fps),a.late+' / '+s.n,fmt(a.p99),fmt(a.worst),a.over100,stats(v).late+' / '+v.length];
}));
html+=`<aside>Each switch window covers the first 240 ms after toggling the camera, including the interval crossing the endpoint. Total distance was ${fmt(sum(samples.map(s=>s.metres)))} m.</aside>
<h2>Returning to three pins</h2>
<p>Gulou, Palace and Xinjiekou were visited eight times each per run after warmup. Preparation includes scenery, tree and road work. Total time includes the first rendered frame and a blocking GPU readback.</p>`;
const replayRow=(name,rows)=>[name,fmt(median(rows.map(r=>r.prepareMs))),fmt(median(rows.map(r=>r.totalMs))),
  fmt(Math.max(...rows.map(r=>r.totalMs))),rows.filter(r=>r.totalMs<50).length+' / '+rows.length];
const headings=['Build','Prep median (ms)','Total median (ms)','Worst (ms)','Under 50 ms'];
html+=table(headings,visits.map((r,i)=>replayRow(labels[i],r.flat())));
html+='<aside>Run 1 of the baseline was unusually slow. The two faster baseline runs also completed all return visits under 50 ms. The cache only helps after the roads have been drawn once.</aside>';
html+='<details open><summary>Individual runs</summary>'+table(headings,visits.flatMap((runs,i)=>runs.map((r,n)=>replayRow(labels[i]+' '+(n+1),r))))+'</details>';
html+='<details><summary>Results by destination</summary>'+table(headings,['gulou','palace','xinjiekou'].flatMap(place=>visits.map((runs,i)=>replayRow(place+' · '+labels[i],runs.flat().filter(v=>v.place===place)))))+'</details>';
html+='<aside>Walk intervals use requestAnimationFrame. The pin replay is a separate test of prepared destinations and excludes the menu.</aside>';
html+='<h2>Cold start at Zifeng</h2>'+table(['Test','Map selectable','Click to walk','From page load'],
  ['packedtrees','pinroads','pinroads-net'].map((name,i)=>{
    const t=read('first-'+name+'-entry');
    return [['Before · local','Cached · local','Cached · simulated network'][i],Math.round(t.map)+' ms',
      (t.clickToWalk/1000).toFixed(2)+' s',(t.ready/1000).toFixed(2)+' s'];
  }));
html+='<aside>One new Chrome session per row. The simulated network uses 10 Mbps and 80 ms latency. Walking requires both a change in player position and GPU completion. The local server and blocked external fonts differ from a live deployment.</aside></html>';
writeFileSync('test-results/pin-report.html',html);
