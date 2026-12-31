import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {loadFigures} from '../src/people-figures.js';

test('Walking poses have grounded shoes, articulated hands, hair shading and shared shadows', async t => {
  const base='public/scenes/people/';
  const meta=JSON.parse(readFileSync(base+'people.json','utf8'));
  t.mock.method(globalThis,'fetch',async path=>new Response(readFileSync('public'+path)));
  const figures=await loadFigures({scene:new Scene(),cap:1});
  assert.equal(figures.count,meta.characters.length);
  // Empty batches participate in program warmup before the first arrival.
  assert.ok(figures.meshes.every(mesh=>mesh.visible && mesh.count===0));
  for(const [which,mesh] of figures.meshes.entries()){
    const source=meta.characters[which].vertices;
    const shader=()=>({vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>', fragmentShader:'#include <color_fragment>', uniforms:{}});
    const colour=shader(),shadow=shader();
    mesh.material.onBeforeCompile(colour);
    mesh.customDepthMaterial.onBeforeCompile(shadow);
    const {posTex,nVerts}=colour.uniforms;
    assert.equal(shadow.uniforms.posTex.value,posTex.value);
    assert.equal(shadow.uniforms.neckBand.value,colour.uniforms.neckBand.value);
    for(const shader of [colour,shadow])assert.match(shader.vertexShader,/transformed.xz=turn/);
    const motion=(time,seed=0,stride=0)=>{
      figures.begin();
      figures.put(which,1,0,1,0,0,0,stride,0,0,time,seed);
      return Array.from(mesh.geometry.attributes.iPhase.array);
    };
    const [,sin,cosOffset]=motion(1.05);
    assert.ok(sin>.3 && Math.abs(Math.hypot(sin,1+cosOffset)-1)<1e-6);
    assert.equal(motion(7.85)[1],-sin);
    assert.equal(motion(1.05,.31)[1],0);
    assert.equal(motion(1.05,0,.5)[1],sin);
    assert.ok(motion(3.06)[3]>0 && motion(3.06)[3]<1);
    assert.equal(motion(3.11,.31)[3],0);
    assert.equal(motion(3.11)[3],1);
    assert.deepEqual(motion(3.25),[0,0,0,0]);
    motion(1.05);
    assert.deepEqual(motion(undefined),[0,0,0,0]);
    const n=nVerts.value, points=posTex.value.image.data;
    assert.deepEqual(Array.from(mesh.geometry.index.array.slice(0,3)),[0,0,0]);
    assert.match(colour.fragmentShader,/vFace/);
    assert.match(colour.vertexShader,/decodePose/);
    for(let i=3;i<meta.frames*n*4;i+=4){
      const p=points[i];
      assert.ok(Number.isInteger(p) && p>0 && p<16777216);
      const x=(p>>16)-128, y=((p>>8)&255)-128, z=(p&255)-128;
      assert.ok(Math.abs(Math.hypot(x,y,z)-127)<1);
    }
    const index=mesh.geometry.index.array;
    assert.ok(index.every(i=>i<n));
    const {aRole,aFace}=mesh.geometry.attributes;
    let chin=0;
    for(let i=0;i<source;i++){
      const y=aFace.getY(i);
      if(aRole.getX(i)!==1 || y>-.08 || y<-.18 || Math.abs(aFace.getX(i))>.11)continue;
      assert.ok(aFace.getZ(i)<.055,mesh.name+' chin projects past the face');
      chin++;
    }
    assert.ok(chin>0,mesh.name+' chin landmarks');
    assert.ok(mesh.geometry.attributes.aRole.array.some(r=>r===-1),mesh.name+' hair');
    assert.ok(mesh.geometry.attributes.aFace.array.every(Number.isFinite));
    // Seven pieces keep the six by four topology. The five digits use
    // local nail coordinates and a different profile for each tip.
    const piece=6*2*3*3, handSize=7*piece;
    assert.equal(mesh.geometry.attributes.aRole.array.filter(r=>r===1.25).length,10*piece);
    const digit=mesh.geometry.attributes.aFace.array;
    const tip=Array.from({length:piece},(_,i)=>i).find(i=>digit[(n-handSize+piece+i)*3+1]===-1);
    assert.notEqual(tip,undefined);
    const rendered=new Set(index);
    for(let i=n-2*handSize;i<n;i++) assert.ok(rendered.has(i));
    const perShoe=(n-source-handSize*2)/4;
    assert.ok(perShoe>0 && perShoe%3===0);
    for(let frame=0;frame<meta.frames;frame++){
      const start=(frame*n+source)*4;
      let floor=Infinity;
      for(let side=0;side<2;side++){
        const at=start+side*perShoe*4;
        let x=0;
        for(let i=at;i<at+perShoe*4;i+=4){
          x+=points[i];
          assert.ok(Number.isFinite(points[i+2]));
          floor=Math.min(floor,points[i+1]);
        }
        assert.ok(side ? x>0 : x<0);
        const hand=start+(4*perShoe+side*handSize)*4;
        for(let i=hand;i<hand+4*handSize;i+=4){
          assert.ok(Math.abs(points[i])<.6 && points[i+1]>.10 && points[i+1]<1.4 && Math.abs(points[i+2])<.8,mesh.name+' hand '+frame);
        }
        const centre=part=>[0,1,2].map(k=>{
          let sum=0;
          for(let j=0;j<piece;j++) sum+=points[hand+4*(part*piece+j)+k];
          return sum/piece;
        });
        const palm=centre(0);
        const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
        const tips=[];
        for(let part=1;part<=5;part++){
          const finger=centre(part);
          assert.ok(distance(finger,palm)<.10 && distance(finger,palm)>.025);
          if(part>2) assert.ok(Math.abs(distance(finger,centre(part-1))-.023)<.004);
          const offset=hand+4*(part*piece+tip);
          tips.push(points.slice(offset,offset+3));
        }
        for(let i=1;i<5;i++)assert.ok(distance(tips[i],tips[i-1])>.018);
        assert.ok(distance(tips[3],palm)>distance(tips[1],palm));
        const cuff=at+2*perShoe*4;
        for(let i=cuff;i<cuff+perShoe*4;i+=4){
          assert.ok(points[i+1]>.22 && points[i+1]<1.4,mesh.name+' cuff '+frame+' '+side);
        }
      }
      assert.ok(Math.abs(floor)<.001,mesh.name+' frame '+frame);
    }
  }
});
