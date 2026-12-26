// ALLOC=1 records sampled allocations including objects already collected.
// Print only a short piece of the local build around each allocation site.
import {readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
const [label,dir]=process.argv.slice(2);
const {head}=JSON.parse(readFileSync('test-results/'+label+'-alloc.json','utf8'));
const sites=new Map(),sources=new Map();
function visit({callFrame:f,selfSize,children}){
  const key=[f.url,f.lineNumber,f.columnNumber,f.functionName].join('/');
  if(selfSize)sites.set(key,{f,size:selfSize+(sites.get(key)?.size||0)});
  for(const child of children)visit(child);
}
visit(head);
const mib=n=>(n/1048576).toFixed(1);
console.log('Sampled MiB',mib([...sites.values()].reduce((n,s)=>n+s.size,0)));
for(const {f,size} of [...sites.values()].sort((a,b)=>b.size-a.size).slice(0,20)){
  const name=basename(f.url);
  if(dir && f.url.includes('/assets/') && !sources.has(name))
    sources.set(name,readFileSync(join(dir,'assets',name),'utf8').split('\n'));
  console.log(mib(size),f.functionName,name,sources.get(name)?.[f.lineNumber]?.slice(f.columnNumber,f.columnNumber+95)||'');
}
