import {basename} from 'node:path';
// node tools/perf/compare-walk.mjs dist-ux-base dist-check
import {preview} from 'vite';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {writeFile, mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
for (const dir of process.argv.slice(2)) {
  const server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:4198,strictPort:true}});
  try {
    const {stdout}=await promisify(execFile)(process.execPath,['tools/perf/frame-profile.mjs','balanced'],{
      env:{...process.env,MUFU_TEST_URL:'http://127.0.0.1:4198/'},windowsHide:true});
    const {frame,sustained,frameWithGpuWait,over100,over200,shadow,dpr,passes,streetPasses,fronts}=JSON.parse(stdout);
    await writeFile('test-results/'+basename(dir)+(process.env.RUN_ID||'')+'-walk.json', stdout);
    if(fronts) console.log(dir,{streetPasses,fronts});
    else if(passes) console.log(dir,{streetPasses,peakMs:passes.map(p=>Math.max(...p.map(s=>s.total)))});
    else console.log(dir,{frame,sustained,frameWithGpuWait,over100,over200,shadow,dpr});
  } finally { await server.close(); }
}
