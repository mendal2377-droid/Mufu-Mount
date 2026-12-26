import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {WORLDS} from '../src/destinations.js';

// Copy exact rows from every overlapping height layer. Keep the source
// offsets so cellOf and the replacement full grid agree at the boundary.
export function buildLandings(){
  const root='public/scenes/core/';
  const meta=JSON.parse(readFileSync(root+'scene.json'));
  const trees=JSON.parse(readFileSync(root+'trees.json'));
  const walk=readFileSync(root+'walk.bin');
  mkdirSync(root+'stream/',{recursive:true});
  for(const [id,{world,spawn}] of Object.entries(WORLDS)){
    if(world!=='core') continue;
    const [x,z]=Array.isArray(spawn.at) ? spawn.at : [meta.spawns[spawn].position[0],meta.spawns[spawn].position[2]];
    const rows=[],parts=[];
    for(const g of meta.walk.grids){
      if(g.yaw) throw Error('Rotated landing grid needs local coordinates');
      const c=g.cell||meta.walk.cell;
      const lo=Math.max(0,Math.floor((x-550-g.x0)/c));
      const hi=Math.min(g.nx,Math.ceil((x+550-g.x0)/c));
      if(hi<=lo) continue;
      for(let j=0;j<g.ny;j++){
        if(Math.abs(g.y0+(j+.5)*c+z)>550) continue;
        const start=g.offset+j*g.nx+lo;
        rows.push([start,hi-lo]);
        parts.push(walk.subarray(start*2,(start+hi-lo)*2));
      }
    }
    const local=trees.filter(t=>Math.hypot(t[1]-x,t[3]-z)<470);
    const header=Buffer.from(JSON.stringify({x,z,rows,trees:local,bytes:walk.length}));
    const length=Buffer.alloc(4);
    length.writeUInt32LE(header.length);
    writeFileSync(root+'stream/start-'+id+'.bin',gzipSync(Buffer.concat([length,header,...parts])));
  }
}
