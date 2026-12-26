// Run street-soak with REALTIME=1 MINUTES=2 FLUSH_TRIAL=1.
import {readFileSync} from 'node:fs';
const samples=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(!samples.length || samples.length%2)throw Error('Use an even number of minutes for balanced blocks');
for(const flush of [false,true]){
  const times=[],views=[];
  for(const {frames,flushed,switches} of samples){
    if(frames.length!==flushed?.length)throw Error('Missing FLUSH_TRIAL samples');
    for(let i=1;i<frames.length;i++){
      if(flushed[i-1]!==flush)continue;
      times.push(frames[i]);
      if(switches.some(s=>i>=s && i<s+15))views.push(frames[i]);
    }
  }
  times.sort((a,b)=>a-b);
  const late=a=>a.filter(t=>t>1000/30).length;
  console.log({flush,frames:times.length,fps:1000*times.length/times.reduce((a,b)=>a+b,0),
    late:late(times),p99:times[Math.ceil(times.length*.99)-1],worst:times.at(-1),
    views:views.length,lateViews:late(views)});
}
