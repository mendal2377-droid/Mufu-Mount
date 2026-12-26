// Match slow RAF intervals to Chrome tasks from STREET_TRACE=1.
import {readFileSync} from 'node:fs';
const label=process.argv[2];
const read=type=>JSON.parse(readFileSync('test-results/'+label+'-'+type+'.json','utf8'));
const {events,status}=read('trace');
const threads=new Map(events.filter(e=>e.length===2));
console.log(status);
for(const sample of read('realtime')){
  const {minute,stalls,backlog}=sample;
  const origin=events.find(e=>e[1]==='walk-start-'+minute)?.[2];
  const pending=backlog.reduce((counts,n)=>{
    counts[n]=(counts[n]||0)+1;
    return counts;
  },{});
  console.log({minute,origin,pending});
  if(origin==null)continue;
  for(const {elapsed,frame,ms,previousStep} of stalls.sort((a,b)=>b.ms-a.ms).slice(0,4)){
    const end=origin+elapsed*1000,start=end-ms*1000;
    // A background worker can start hundreds of ms earlier. Rank only
    // the part of its work that actually intersects this RAF interval.
    const overlap=([,,t,d])=>Math.min(end,t+d)-Math.max(start,t);
    const tasks=events.filter(e=>overlap(e)>0)
      .sort((a,b)=>overlap(b)-overlap(a)).slice(0,8);
    console.log({frame,ms,step:previousStep?.stepMs,queue:backlog.slice(Math.max(0,frame-4),frame)});
    for(const [tid,name,t,d] of tasks)
      console.log(threads.get(tid)||tid,name,Math.round((t-start)/1000),Math.round(d/1000));
  }
}
