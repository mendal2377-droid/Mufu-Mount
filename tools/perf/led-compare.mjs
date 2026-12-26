// Compare the dynamic timetable to the original canvas on the same GPU.
// Bundle the private painter for the test without exposing an app API.
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from '@playwright/test';
const js=await readFile('src/transit.js','utf8');
const bundle=await build({stdin:{contents:js+'\nwindow.testLED={THREE,ledTexture};',resolveDir:resolve('src')},bundle:true,write:false});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const result=await page.evaluate(()=>{
    const {THREE:T,ledTexture}=window.testLED;
    const renderer=new T.WebGLRenderer(), scene=new T.Scene();
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    camera.position.z=3;
    const mat=new T.MeshBasicMaterial(),panel=new T.Mesh(new T.PlaneGeometry(2,2),mat);
    scene.add(panel);
    const gl=renderer.getContext(),diff=[],time=[[],[]];
    function draw(mode,full){
      const start=performance.now();
      mat.map=ledTexture('Xinjiekou 新街口','Next train   Line 2 · 3 min','#c54a48',!!mode);
      renderer.render(scene,camera);
      const w=full?gl.drawingBufferWidth:1,h=full?gl.drawingBufferHeight:1;
      const bytes=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      if(!full)time[mode].push(performance.now()-start);
      mat.map.dispose();
      return bytes;
    }
    for(const scale of [1,2,4,8]){
      renderer.setSize(1024/scale,136/scale);
      const a=draw(0,true),b=draw(1,true);
      let changed=0,max=0;
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){changed++;max=Math.max(max,Math.abs(a[i]-b[i]));}
      if(!a.some((v,i)=>i%4===0 && v>120))throw Error('Empty sign');
      diff.push({scale,changed,max});
    }
    for(let i=0;i<12;i++)for(const mode of [i%2,1-i%2])draw(mode,false);
    return {diff,time};
  });
  console.log(result);
  await writeFile('test-results/led-compare.json',JSON.stringify(result,null,2));
  if(result.diff.some(d=>d.changed))throw Error('Timetable pixels differ');
}finally{await browser.close()}
