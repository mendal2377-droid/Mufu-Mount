// With PIN=1 TRACE=1 TURN=1, run compare-walk.mjs on dist-frontview with
// SWEEP=fronts and SWEEP=paired (RUN_ID=-gpupixels and -gpupair).
// Then unset SWEEP and run both builds in opposite orders (-gpuv1, -gpuv2).
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const read=(id,build='frontview')=>JSON.parse(readFileSync(`test-results/dist-${build}-gpu${id}-walk.json`,'utf8'));
const {fronts}=read('pixels'),{passes}=read('pair');
assert.equal(fronts.length,12);
assert.ok(fronts.every(v=>v.different===0 && v.before>0 && v.after<=v.before));
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const p95=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1];
const fps=a=>(1000/avg(a)).toFixed(1);
const late=a=>a.filter(v=>v>1000/30).length;
const table=(header,rows)=>[header,header.map(()=> '---'),...rows].map(row=>'| '+row.join(' | ')+' |').join('\n');
const sweep=[],walk=[];
for(const [i,build] of ['maprim','frontview'].entries()){
  const label=i?'After':'Before';
  const draws=passes[i].concat(passes[3-i]);
  assert.equal(draws.length,42);
  const full=draws.map(d=>d.total);
  sweep.push([label,avg(draws.map(d=>d.cpu)).toFixed(2),avg(full).toFixed(2),p95(full),Math.max(...full)]);
  const runs=['v1','v2'].map(id=>{
    const r=read(id,build);
    assert.ok(r.shadow && r.dpr===1 && r.width===896 && r.pin && r.cameraDistance.length===240 && r.intervals.length===240);
    return r.intervals;
  });
  for(const [n,group] of [[runs[0]],[runs[1]],runs].entries()){
    const w=group.flatMap(t=>t.slice(30)),c=group.flatMap(t=>t.slice(46,61).concat(t.slice(76,211)));
    walk.push([label,n===2?'Combined':n+1,fps(w),late(w),Math.max(...w),fps(c),late(c),Math.max(...c)]);
  }
}
const report=`# Street detail visibility

Local Chrome, Balanced at 1280 × 720 with shadows. Times are milliseconds. Each walk excludes the first 30 arrival intervals and measures 210 walking frames including 150 camera frames. Late means longer than 33⅓ ms. The second pair ran in reverse order.

${table(['Build','Run','Walk FPS','Late','Worst','Camera FPS','Late','Worst'],walk)}

## Fixed scene

The same camera moved through 21 angles four times with actors and shadows held still. The first and last sweeps drew all details. The middle two enabled visibility checks. Total includes a pixel read to wait for GPU completion.

${table(['Build','Mean CPU submission','Mean total','95th percentile','Worst'],sweep)}

## Building trim triangles

The counts below cover the trim batch alone. The comparison reads the entire rendered image in both modes at each angle.

${table(['Degrees','Before','After','Changed RGBA channels'],fronts.map(v=>[v.degrees,v.before,v.after,v.different]))}
`;
writeFileSync('test-results/front-view.md',report);
console.log(report);
