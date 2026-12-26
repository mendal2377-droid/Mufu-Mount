// REALTIME=1 MINUTES=2 node tools/perf/street-soak.mjs <build> long-before
// Repeat with the next build and long-after, then run this file.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const sum=a=>a.reduce((s,v)=>s+v,0);
const table=(labels,rows)=>[labels,labels.map(()=> '---'),...rows].map(row=>'| '+row.join(' | ')+' |').join('\n');
const rows=[],spikes=[],trips=[];
function describe(name,phase,frames){
  const sorted=frames.slice().sort((a,b)=>a-b);
  assert.ok(sorted.length);
  rows.push([name,phase,frames.length,(1000*frames.length/sum(frames)).toFixed(1),
    sorted[Math.ceil(.99*frames.length)-1],sorted.at(-1),frames.filter(t=>t>1000/30).length,
    frames.filter(t=>t>50).length,frames.filter(t=>t>100).length]);
}
let width,minutes;
for(const [file,name] of [['long-before','Before'],['long-after','After']]){
  const runs=JSON.parse(readFileSync('test-results/'+file+'-realtime.json','utf8'));
  assert.ok(runs.length>=2);
  minutes??=runs.length;
  assert.equal(runs.length,minutes);
  const views=[],turns=[];
  for(const r of runs){
    width??=r.width;
    assert.equal(r.width,width);
    assert.ok(!r.stationary && r.metres>0 && r.elapsed>=60000 && r.n===r.frames.length);
    assert.equal(r.switches.length,6);
    for(const index of r.switches){
      let duration=0;
      const window=[];
      for(let i=index;i<r.n && duration<240;i++){
        window.push(r.frames[i]);
        duration+=r.frames[i];
      }
      assert.ok(duration>=240);
      views.push(window);
    }
    // Each interval measures the preceding step. Ignore the first callback
    // for turns because it has no corresponding input within this minute.
    let t=0;
    for(let i=1;i<r.n;i++){
      t+=r.frames[i-1];
      if(t%8000<2000)turns.push(r.frames[i]);
    }
    for(const s of r.stalls){
      const step=s.previousStep?.stepMs;
      spikes.push([name,r.minute,(s.elapsed/1000).toFixed(2),s.ms,step?.toFixed(1)??'—',
        r.tasks.filter(v=>v.start<s.elapsed && v.start+v.ms>s.elapsed-s.ms).length]);
    }
  }
  const affected=views.filter(a=>a.some(t=>t>1000/30)).length;
  trips.push(name+' covered '+sum(runs.map(r=>r.metres)).toFixed(1)+' m. '+affected+' of '+views.length+' view switches had a late frame.');
  const all=runs.flatMap(r=>r.frames);
  let opening=0,duration=0;
  while(duration<1000)duration+=all[opening++];
  describe(name,'All',all);
  describe(name,'Opening second',all.slice(0,opening));
  describe(name,'After first second',all.slice(opening));
  describe(name,'Turns',turns);
  describe(name,'View switches',views.flat());
  for(const r of runs)describe(name,'Minute '+r.minute,r.frames);
}
// Optional third session with STREET_TRACE=1. Match only this run's gaps
// to its own trace. Chrome reports microseconds, RAF samples milliseconds.
function diagnostics(label){
  const read=suffix=>JSON.parse(readFileSync('test-results/'+label+'-'+suffix+'.json','utf8'));
  const {events,status}=read('trace'),samples=read('realtime');
  assert.equal(status.dataLossOccurred,false);
  assert.equal(samples.length,minutes);
  const gaps=[];
  for(const r of samples){
    assert.equal(r.width,width);
    const origin=events.find(e=>e[1]==='walk-start-'+r.minute)?.[2];
    assert.ok(Number.isFinite(origin));
    for(const {elapsed,ms,previousStep} of r.stalls){
      const end=origin+elapsed*1000,start=end-ms*1000;
      const peaks=[0,0,0,0];
      for(const [,name,time,length] of events){
        if(!length || time>=end || time+length<=start)continue;
        const overlap=(Math.min(end,time+length)-Math.max(start,time))/1000;
        const index=['FireAnimationFrame','MajorGC','WebGL','DXGISwapChainImageBacking::Present'].indexOf(name);
        if(index>=0)peaks[index]=Math.max(peaks[index],overlap);
      }
      gaps.push([r.minute,(elapsed/1000).toFixed(2),ms,previousStep?.stepMs.toFixed(1)??'—',...peaks.map(v=>v.toFixed(1))]);
    }
  }
  return `## Separate diagnostic run

The current build repeated the route with Chrome tracing enabled. Each event column shows the largest overlap in milliseconds with one recorded event of that type. Events shorter than 3 ms were omitted. Columns can overlap and should not be added together. This run cannot attribute pauses in the earlier sessions.

${gaps.length?table(['Minute','Second','Gap','Step','Animation callback','Major GC','WebGL','Windows presentation'],gaps):'No interval exceeded 50 ms.'}`;
}
const report=`# Extended walking test

Two local Chrome sessions with Balanced graphics, a 1280 × 720 viewport and a ${width}-pixel scene width. Each build ran for ${minutes} minutes after loading the neighbourhoods. The route starts at Xinjiekou in clear summer daylight. Measurement begins after placement and two simulation steps, so the opening second can still include pending GPU work. This test does not time the full teleport.

${trips.join('\n\n')}

## Frame intervals

Times are milliseconds. A late frame exceeds 33⅓ ms. Turns cover two seconds out of every eight, reconstructed from rounded frame intervals. View switches cover the first 240 ms after each change, including the interval that crosses the boundary. These groups can overlap.

${table(['Build','Sample','Frames','FPS','p99','Worst','Late','Over 50','Over 100'],rows)}

## Intervals over 50 ms

The preceding step measures game work and render submission. The gap also includes time waiting for the next browser frame. Timing alone cannot identify the cause of a stall.

${spikes.length?table(['Build','Minute','Second','Gap (ms)','Step (ms)','Overlapping long tasks'],spikes):'None.'}

${process.argv[2]?diagnostics(process.argv[2]):''}
`;
writeFileSync('test-results/long-walk.md',report);
console.log(report);
