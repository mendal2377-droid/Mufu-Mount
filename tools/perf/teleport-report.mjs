import {readFileSync, writeFileSync} from 'node:fs';

const base='test-results/dist-';
const read=name=>JSON.parse(readFileSync(base+name+'.json'));
const final=process.argv[2]||'minutes';
const names=[...new Set(['turn','turn-r2','turn-r3','turn-jump','boards','shore','signs','signs-r2','box','box-r2','approach','approach-r2','approach-r3',final,final+'-r2',final+'-r3','turn-repeat','minutes-repeat','turn-repeat2'])];
const fmt=n=>n==null?'—':n.toFixed(1);
const late=a=>a.filter(t=>t>1000/30).length;
const rows=names.map(name=>{
  const d=read(name+'-walk'), a=d.intervals, p=d.arrival;
  if(d.width!==896 || !d.shadow || !d.cameraDistance || a.length!==240)throw Error(name);
  const c=a.slice(46,61).concat(a.slice(76,211)), v=a.slice(46,61).concat(a.slice(166,181));
  const vals=[Math.max(...a.slice(0,30)),fmt(p?.prepareMs),fmt(p?.prepareMax),fmt(p?.gpuReadyMs),
    d.trace.uploads[0].texSubImage2D,d.trace.textures?.filter(t=>t[0]>0 && t[4]===136).length??'—',Math.round(d.trace.uploads[0].bufferData/1024),
    fmt(1000/d.frame.sumPerFrame),d.sustained.p90,late(a.slice(30)),late(c),late(v),Math.max(...c)];
  console.log(name,vals.join(' '));
  return '<tr><td><a href="dist-'+name+'-walk.json">'+name+'</a></td>'+vals.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
});
const series=names.map(n=>read(n+'-walk').intervals);
const pixels=read(final+'-pixels');
writeFileSync('test-results/teleport.html',`<!doctype html><meta charset=utf-8><title>Xinjiekou • Frame times</title>
<style>body{background:#101d24;color:#e6f4ef;font:16px/1.5 system-ui;max-width:1200px;margin:4vw auto;padding:16px}
a,h2{color:#84d4bd}table{border-collapse:collapse;width:100%;font:14px/1.7 monospace}td,th{text-align:right;padding:4px;border-bottom:1px solid #30444c}tr:hover,select{background:#254452;color:white}select{padding:8px}img{width:49%}svg{width:100%;background:#142830}p{max-width:90ch}</style>
<h1>Xinjiekou · Teleport, walk and turn</h1>
<p>Chrome on Windows, Balanced, shadows on, 1280 × 720 viewport and 896 × 504 internal render. Each row links to the raw trace. Timings in milliseconds. Lower is better except FPS. The dashed line marks 33.33 ms.</p>
<h2>What changed</h2>
<p>Three instrumented baseline runs peaked at 142–305 ms on arrival. Four final runs peaked at 37–84 ms. Full request to first observed GPU completion ranged from 421–1182 ms before and 342–677 ms after. These are local builds. System load varied.</p>
<table><tr><th>Frames over 33.33 ms</th><th>Previous build</th><th>Final build</th></tr>
<tr><td>Walking</td><td>55 / 630 · 8.7%</td><td>103 / 840 · 12.3%</td></tr>
<tr><td>Camera windows</td><td>26 / 450 · 5.8%</td><td>35 / 600 · 5.8%</td></tr>
<tr><td>View switches</td><td>5 / 90 · 5.6%</td><td>18 / 120 · 15.0%</td></tr></table>
<p>These totals use turn-jump and both turn repeats against all four minutes runs. The earlier turn runs provide the original 296 ms reference. The first turn still reached 69.9 ms on frame 81. Check the minutes-repeat trace below. The overhead of preparing the area also remains visible in the Prep gap column.</p>
<select id="pick">${names.map(n=>'<option>'+n+'</option>').join('')}</select>
<svg viewBox="0 0 960 220"><path stroke="#a1bab8" stroke-dasharray="5 4" d="M0 160 H960"/><path stroke="#edb573" fill="none" id="line"/></svg>
<script>const series=${JSON.stringify(series)};pick.onchange=()=>line.setAttribute('d',series[pick.selectedIndex].map((t,i)=>(i?'L':'M')+(4*i)+' '+(210-Math.min(207,1.5*t))).join(' '));pick.selectedIndex=pick.options.length-2;pick.onchange()</script>
<p>Frames 0–239. The plot clips peaks above 138 ms. The table retains full values. View switches start at 45 and 165, with a turn and return over 75–194.</p>
<table><tr><th>Build</th><th>Jump<br>peak</th><th>Prep</th><th>Prep<br>gap</th><th>GPU<br>ready</th><th>Maps</th><th>LED<br>repeats</th><th>KiB</th><th>FPS</th><th>Walk<br>p90</th><th>Late<br>/210</th><th>Turn<br>/150</th><th>Switch<br>/30</th><th>Turn<br>peak</th></tr>${rows.join('')}</table>
<p>Jump peak covers the first 30 frames after placement. Prep measures the area request through placement. Prep gap is the largest callback interval sampled during preparation. GPU ready includes preparation and the first GPU fence observed on a following animation frame. Maps and KiB count texture submissions and buffer allocations during the first frame. FPS includes all 240 frames.</p>
<p>Late counts cover frames 30–239. Turn covers 46–60 and 76–210, including switches at 46–60 and 166–180. These windows overlap. Tests use separate sessions and machine load varies.</p>
<p>Turn is the previous build. Turn-jump adds instrumentation. Boards tries software canvas readback alone. Shore instead limits lake signs to the city haze. Signs adds readback hints for taxi and transit. Box tests tile bounds. Approach narrows the tile loop and shares upload slots with the destination. Both tile experiments were removed. Minutes retains lake sign culling and readback hints, and only redraws a transit board when its content changes. Repeat rows alternate previous, final and previous builds.</p>
<h2>Frozen view checks</h2><p>${pixels.length} directions, ${pixels.reduce((n,p)=>n+p.changed,0)} changed color channels against all directions combined with lake signs forced visible. <a href="dist-${final}-pixels.json">Read measurements</a></p>
<h2>Previous build on the left · ${final} on the right</h2>
<p>Separate sessions can differ in traffic, lighting and poses. These images illustrate the scene. Only the frozen checks compare exact pixels.</p>
${['street','people','shops','upper','metro'].map(v=>['turn',final].map(n=>'<img alt="'+n+' '+v+'" src="dist-'+n+'-'+v+'.jpg">').join(' ')).join('<br>')}`);
