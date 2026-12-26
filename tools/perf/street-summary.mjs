// node tools/perf/street-summary.mjs test-results/<label>-realtime.json
import {readFileSync} from 'node:fs';

for(const file of process.argv.slice(2)){
  const samples=JSON.parse(readFileSync(file,'utf8'));
  if(!samples.length || samples.some(s=>s.n!==s.frames.length || s.elapsed<60000))
    throw Error('Incomplete minute in '+file);
  const frames=samples.flatMap(s=>s.frames);
  const sum=values=>values.reduce((a,b)=>a+b,0);
  function stats(values){
    const sorted=values.slice().sort((a,b)=>a-b);
    return {frames:sorted.length,fps:+(1000*sorted.length/sum(sorted)).toFixed(2),
      late:sorted.filter(ms=>ms>1000/30).length,p99:sorted[Math.ceil(.99*sorted.length)-1],
      worst:sorted.at(-1),over100:sorted.filter(ms=>ms>100).length};
  }
  console.log(file,samples.length,'minutes',sum(samples.map(s=>s.metres)).toFixed(1),'metres');
  console.table({all:stats(frames)});
  if(!samples.every(s=>s.switches))continue;
  // A switch happens after the current interval. Cover the first 240 ms
  // of subsequent frames, including the interval crossing the end.
  const windows=samples.flatMap(({switches,frames})=>switches.map(start=>{
    const times=[];
    let elapsed=0;
    for(let i=start;i<frames.length && elapsed<240;i++){
      times.push(frames[i]);
      elapsed+=frames[i];
    }
    if(elapsed<240)throw Error('Truncated camera window');
    return times;
  }));
  if(!windows.length)continue;
  const fixed=samples.flatMap(s=>s.switches.flatMap(i=>s.frames.slice(i,i+15)));
  console.log(windows.length,'switches,',windows.filter(w=>w.some(t=>t>1000/30)).length,'with a late frame');
  console.table({first240ms:stats(windows.flat()),first15frames:stats(fixed)});
}
