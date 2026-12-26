// Run compare-walk with MINI_PROBE=1 TURN=1 PIN=1 TRACE=1 and RUN_ID=-mini2 through -mini4.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const rows=[];
const fps=t=>(1000*t.length/t.reduce((s,n)=>s+n,0)).toFixed(1);
const late=t=>t.filter(n=>n>1000/30).length;
const p95=t=>[...t].sort((a,b)=>a-b)[Math.ceil(t.length*.95)-1].toFixed(2);
let reference;
for(const [build,label] of [['shopfront','Original'],['waterpatch','Terrain reuse'],['maprim','Terrain reuse + marker culling']]){
  const runs=[2,3,4].map(i=>{
    const d=JSON.parse(readFileSync('test-results/dist-'+build+'-mini'+i+'-walk.json','utf8'));
    assert.ok(d.shadow && d.pin && d.dpr===1 && d.width===896);
    assert.equal(d.cameraDistance.length,240);
    assert.equal(d.intervals.length,240);
    assert.equal(d.miniProbe.times.length,120);
    assert.equal(d.miniProbe.pixels.length,8);
    reference??=d.miniProbe.pixels;
    assert.deepEqual(d.miniProbe.pixels,reference);
    return d;
  });
  for(const [i,group] of [...runs.map(d=>[d]),runs].entries()){
    const mini=group.flatMap(d=>d.miniProbe.times);
    const walk=group.flatMap(d=>d.intervals.slice(30));
    const turns=group.flatMap(({intervals:t})=>t.slice(46,61).concat(t.slice(76,211)));
    const row=[label,i===3?'All':i+1,p95(mini),Math.max(...mini).toFixed(1),
      fps(walk),late(walk),Math.max(...walk).toFixed(1),fps(turns),late(turns),Math.max(...turns).toFixed(1)];
    rows.push('| '+row.join(' | ')+' |');
  }
}
const report=`# Walking and minimap comparison

Each stage includes the preceding changes. Local Chrome used Balanced at 1280 × 720 with shadows enabled. Each run includes 210 walking intervals after excluding 30 arrival intervals. The camera sample covers 150 of those walking intervals. Late frames exceed 33⅓ ms. All times are milliseconds.

| Build | Run | Map p95 | Map max | Walk FPS | Walk late | Walk max | Camera FPS | Camera late | Camera max |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

Map times measure 120 navigation updates during a separate stationary turn with the minimap visible. All eight minimap pixel comparisons matched the original at each stage in every run. This check covers one location and excludes moving shoreline views. The full walks ran in separate browser sessions, so system load can affect the comparisons.
`;
writeFileSync('test-results/minimap-report.md',report);
console.log(report);
