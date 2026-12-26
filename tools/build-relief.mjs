import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {cityPoint,cityRiverSurfaces} from '../src/city-geography.js';
import {createCityTerrain} from '../src/city-terrain.js';

export function encodeRelief({geometry:g,stats}) {
  const ids=g.index.array;
  const header=new Uint32Array([stats.tiles,g.attributes.position.count,ids.length,ids.BYTES_PER_ELEMENT]);
  // Neighbours on the grid often share an exponent or differ by one
  // index. Delta each byte lane separately before gzip, without rounding.
  const parts=[Buffer.from(header.buffer)];
  for(const attr of [g.attributes.position,g.attributes.color,g.attributes.uv,g.index]){
    const a=attr.array, stride=attr.itemSize*a.BYTES_PER_ELEMENT;
    const raw=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
    const packed=Buffer.alloc(raw.length);
    let out=0;
    for(let lane=0;lane<stride;lane++){
      let last=0;
      for(let i=lane;i<raw.length;i+=stride){
        packed[out++]=raw[i]-last;
        last=raw[i];
      }
    }
    parts.push(packed);
  }
  return Buffer.concat(parts);
}

export function reliefPlugin() {
  const id='virtual:atlas-relief';
  let build;
  return {
    name:'atlas-relief',
    configResolved(config){build=config.command==='build';},
    resolveId(source){if(source===id)return '\0'+id;},
    load(source){
      if(source!=='\0'+id)return;
      if(!build)return 'export default null';
      const data=JSON.parse(readFileSync('public/city/nanjing.json'));
      const point=p=>cityPoint(p,data),ring=r=>r.map(point);
      const places=data.landmarks.map(p=>({...p,position:point(p.coord)}));
      const lakes=data.lakes.map(l=>({...l,outer:l.outer.map(ring),inner:l.inner.map(ring)}));
      const relief=createCityTerrain(places,cityRiverSurfaces(data),lakes,data.boundary.map(ring));
      const ref=this.emitFile({type:'asset',name:'atlas-relief.bin',source:gzipSync(encodeRelief(relief))});
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref;
    }
  };
}
