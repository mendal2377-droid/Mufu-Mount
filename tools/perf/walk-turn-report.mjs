import {readFileSync,writeFileSync} from 'node:fs';

const read=n=>JSON.parse(readFileSync('test-results/dist-'+n+'.json'));
const groups=[
  ['Baseline', 'minutes-original', '-b','-c'],
  ['Release canvas', 'minutes-discard', '-b','-c'],
  ['Cull trees', 'lens','-r2','-r3'],
  ['Both', 'lens-final','-r2','-r3'],
  ['Both without canvas depth', 'lens-color','-r2','-r3'],
  ['Release without depth · pilot', 'minutes-color']
];
const stats=a=>{
  const s=a.toSorted((x,y)=>x-y);
  return {fps:(1000*a.length/a.reduce((x,y)=>x+y)).toFixed(1),p90:s[Math.floor(.9*s.length)],
    peak:s.at(-1),late:a.filter(t=>t>1000/30).length,n:a.length};
};
const series={};
const table=groups.map(([title,first,...extras])=>{
  const runs=['',...extras].map(s=>{
    const name=first+s, d=read(name+'-walk');
    if(d.width!==896 || !d.shadow || d.intervals.length!==240 || !d.cameraDistance ||
      d.context.preserveDrawingBuffer!==['minutes-original','lens'].includes(first) ||
      d.context.depth!==(!first.endsWith('-color')))throw Error(name);
    series[name]=d.intervals;
    return {name,...d};
  });
  const frames=runs.map(d=>d.intervals);
  const all=stats(frames.flat()), walk=stats(frames.flatMap(a=>a.slice(30)));
  const turn=stats(frames.flatMap(a=>a.slice(46,61).concat(a.slice(76,211))));
  const switches=stats(frames.flatMap(a=>a.slice(46,61).concat(a.slice(166,181))));
  const jumps=frames.map(a=>Math.max(...a.slice(0,30)));
  const ready=runs.map(d=>Math.round(d.arrival.gpuReadyMs));
  const values=[title,all.fps,walk.fps,walk.p90,walk.late+'/'+walk.n,
    turn.late+'/'+turn.n,switches.late+'/'+switches.n,turn.peak,Math.max(...jumps),Math.max(...ready)];
  console.log(values.join(' | '));
  return '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
}).join('');
const pixels=read('lens-final-pixels'),card=read('lens-final-card');
const rides=read('lens-final-r3-walk').rides;
if(!rides?.metro||!rides.boarded||!rides.arrived||!rides.ready||pixels.some(p=>p.changed)||pixels.length!==8||card.range<35)throw Error('Verification failed');
const options=Object.keys(series).map(n=>'<option>'+n+'</option>').join('');
writeFileSync('test-results/walk-turn.html',`<!doctype html><meta charset="utf-8"><title>Walking in Xinjiekou</title>
<style>body{background:#f8f5ed;color:#143637;max-width:1150px;margin:50px auto;padding:0 22px;font:16px/1.55 system-ui}
h1,h2{font-family:Georgia}h1{font-size:40px}a{color:#155967}p{max-width:90ch}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:10px 5px;border-bottom:1px solid #c6d1cc}td:first-child,th:first-child{text-align:left}tr:nth-child(4){background:#d9ebe0}
select{padding:7px;margin:5px 6px}svg{background:#132d35;width:100%}img{width:49%}label{display:inline-block;margin-right:20px}</style>
<h1>Walking in Xinjiekou</h1>
<p>Balanced on Chrome for Windows · 1280 × 720 display · 896 × 504 internal · shadows enabled. The target is one frame every 33.33 ms or faster. Each main row combines three separate 240-frame runs. The last row was a single experiment. The highlighted row is the final build.</p>
<table><thead><tr><th>Build</th><th>All<br>FPS</th><th>Walk<br>FPS</th><th>Walk p90<br>ms</th><th>Walk<br>late</th><th>Camera<br>late</th><th>Switch<br>late</th><th>Camera<br>max ms</th><th>Jump<br>max ms</th><th>Ready<br>max ms</th></tr></thead><tbody>${table}</tbody></table>
<p>Baseline uses the previous minutes build. Release canvas lets Chrome discard presented frames. Cull trees keeps nearby shadows while skipping offscreen tree geometry. Both combines these changes. The depth experiment removes the canvas depth buffer and retains the scene depth texture. The local build keeps the canvas depth buffer. The first depth trial looked promising, but the repeat testing with trees did not improve walking consistency.</p>
<h2>Compare individual frames</h2>
<label>Gold<select id="a">${options}</select><a id="linka">Trace</a></label>
<label>Mint<select id="b">${options}</select><a id="linkb">Trace</a></label>
<svg viewBox="0 0 960 280"><path stroke="#45606a" stroke-width="60" d="M214 0V280 M694 0V280"/><path stroke="white" stroke-dasharray="6 5" d="M0 200H960"/><path id="linea" stroke="#ffbc66" fill="none" stroke-width="2"/><path id="lineb" stroke="#73f4cc" fill="none" stroke-width="2"/></svg>
<p>Left to right from frame 0 to 239. The dashed line marks 33.33 ms. Shaded bands cover the two view switches. The 180° turn and return begin at frames 75 and 135. Peaks above 133 ms clip in the plot and remain in the table and traces.</p>
<script>const data=${JSON.stringify(series)};
for(const id of ['a','b']){
const pick=document.getElementById(id);pick.value=id==='a'?'minutes-original':'lens-final';
pick.onchange=()=>{document.getElementById('link'+id).href='dist-'+pick.value+'-walk.json';
document.getElementById('line'+id).setAttribute('d',data[pick.value].map((v,i)=>(i?'L':'M')+(4*i)+' '+Math.max(1,266.67-v*2)).join(' '))};pick.onchange()}
</script>
<h2>What remains</h2>
<p>The combined build missed 38 of 630 walking frames. One session accounted for 29 misses. The other two had five and four. Camera turns were smoother in the aggregate, but a 55.8 ms frame remained. The slowest arrival also grew to 120.7 ms. Separate runs varied considerably, and the frozen eight-angle tree batches did not consistently save GPU time.</p>
<h2>Image and travel checks</h2>
<p>Across eight frozen directions, the normal view kept ${Math.min(...pixels.map(p=>p.kept))}–${Math.max(...pixels.map(p=>p.kept))} of ${pixels[0].all} nearby instances. All output pixels matched drawing the entire nearby batch. The saved postcard measured ${card.width} × ${card.height}. The metro ride and bus arrival passed. See <a href="dist-lens-final-pixels.json">pixel results</a> and <a href="dist-lens-final-card.json">postcard readback</a>.</p>
<p>Previous build on the left and combined build on the right. Independent sessions can differ in lighting, poses and traffic.</p>
${['street','people','shops','metro'].map(s=>['minutes','lens-final'].map(n=>'<img alt="'+s+' '+n+'" src="dist-'+n+'-'+s+'.jpg">').join(' ')).join('<br>')}
<h2>Method</h2>
<p>The same local route teleports to Xinjiekou with W held. Jump covers frames 0–29. Ready includes asset preparation through the first observed GPU fence. Walk covers 30–239, camera covers 46–60 and 76–210, and switch covers 46–60 and 166–180. The windows overlap. Walking FPS includes all sustained frames, including turns. Baseline and canvas experiments override the canvas flags before launch and check the actual WebGL attributes. The combined result comes directly from the production build. All outliers count. Machine load varies between runs. Averages do not guarantee a steady minimum.</p>`);
