// node tools/perf/turn-summary.mjs test-results/dist-paced-pair1-walk.json ...
// Use the frames AFTER each input. The profiler records an interval
// before applying that tick's camera change.
import {readFileSync} from 'node:fs';

const runs=process.argv.slice(2).map(file=>JSON.parse(readFileSync(file,'utf8')));
if(!runs.length) throw Error('Pass one or more TURN=1 TRACE=1 walk profiles');
const length=runs[0].intervals?.length;
const offsets=length===720?[0,240,480]:[0];
for(const r of runs){
  if(r.holdView) throw Error('A held view has no switch samples');
  if(![240,720].includes(length) || r.intervals?.length!==length || r.cameraDistance?.length!==length || !r.trace?.uploads)
    throw Error('Expected a complete TURN=1 TRACE=1 profile');
  for(const key of ['width','dpr','shadow']){
    if(r[key]!==runs[0][key]) throw Error('Mixed rendering settings: '+key);
  }
  if(!!r.pin!==!!runs[0].pin) throw Error('Mixed destination preload radii');
}
function stats(select){
  const times=runs.flatMap(r=>select(r.intervals)).sort((a,b)=>a-b);
  return {
    frames:times.length,
    fps:+(1000*times.length/times.reduce((a,b)=>a+b,0)).toFixed(1),
    late:times.filter(t=>t>1000/30).length,
    p99:times[Math.ceil(times.length*.99)-1],
    worst:times.at(-1),
  };
}
console.table({
  all:stats(t=>t),
  arrival:stats(t=>t.slice(0,30)),
  walking:stats(t=>t.slice(30)),
  camera:stats(t=>offsets.flatMap(i=>t.slice(i+46,i+61).concat(t.slice(i+76,i+211)))),
  switches:stats(t=>offsets.flatMap(i=>t.slice(i+46,i+61).concat(t.slice(i+166,i+181)))),
  firstTurn:stats(t=>t.slice(76,91)),
});
console.log('Jump to GPU fence (ms)',runs.map(r=>r.arrival.gpuReadyMs?.toFixed(1)));
console.log('First turn bufferData (bytes, frames 77-79)',runs.map(r=>
  [77,78,79].reduce((sum,i)=>sum+(r.trace.uploads[i]?.bufferData||0),0)));
if(length===720){
  // Allow two frames for quiet mode to respond to the first pointer
  // event. Measure exactly the same visible-HUD window on every run.
  const nav=runs.flatMap(r=>r.navMs.slice(242,480)).sort((a,b)=>a-b);
  console.log('Navigation with visible map (ms)',{
    median:nav[nav.length>>1],p90:nav[Math.ceil(nav.length*.9)-1],
    mean:+(nav.reduce((a,b)=>a+b,0)/nav.length).toFixed(2),
  });
}
if(runs.every(r=>r.trace.live?.length===length)){
  // Renderer submission can include driver waits. The remaining time
  // also includes browser scheduling and work outside the city update.
  const peaks=[];
  for(const [run,r] of runs.entries()){
    for(const [phase,start,end] of [['arrival',0,30],['firstTurn',76,91]]){
      const interval=Math.max(...r.intervals.slice(start,end));
      const i=r.intervals.indexOf(interval,start);
      const {city,submit}=r.trace.live[i];
      peaks.push({run:run+1,phase,i,interval,city,submit,other:+(interval-city-submit).toFixed(2)});
    }
  }
  console.table(peaks);
}
