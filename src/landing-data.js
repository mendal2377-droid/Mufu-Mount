// Kept free of three.js so the paper map can start a selected landing
// before the engine downloads. Share the same grid and request URLs.
export async function openCells(base,signal) {
  const root=base+'stream/';
  const {version,size,cells}=await fetch(root+'index.json',{signal}).then(r=>r.json());
  async function read(key) {
    const r=await fetch(root+key+'.bin?v='+version,{signal});
    if(!r.ok) throw Error('Missing city data '+key);
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const grid=cells.filter(k=>k!=='global').map(key=>{
    const [x,z]=key.split('_').map(Number);
    return {key,x:(x+.5)*size,z:(z+.5)*size};
  });
  function nearby(x,z,range) {
    return grid.map(c=>({key:c.key,d:Math.hypot(c.x-x,c.z-z)}))
      .filter(c=>c.d<range+size*.71).sort((a,b)=>a.d-b.d);
  }
  return {cells,size,nearby,read};
}

export function landingPosition(meta,spawn){
  const at=spawn?.at;
  return Array.isArray(at) ? [at[0],0,at[1]] : (meta.spawns[spawn] || Object.values(meta.spawns)[0]).position;
}

export function startLanding(id,spawn){
  const base='/scenes/core/', controller=new AbortController(), {signal}=controller;
  const ready=Promise.all([fetch(base+'scene.json',{signal}).then(r=>r.json()),openCells(base,signal)])
    .then(([meta,source])=>{
      const [x,,z]=landingPosition(meta,spawn);
      const keys=['start-'+id,'water',...source.nearby(x,z,300).map(c=>c.key)];
      // Consume each speculative result once. A failed transfer can retry
      // normally when the player enters, and unused bytes are never cached.
      const pending=new Map(keys.map(key=>[key,source.read(key).catch(()=>null)]));
      return {meta,source:{...source,async read(key){
        const task=pending.get(key);
        pending.delete(key);
        return (await task) ?? source.read(key);
      }}};
    }).catch(()=>null);
  return {id,ready,cancel:()=>controller.abort()};
}
