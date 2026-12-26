// The bake expands triangles. Weld matching corners once, then accumulate
// area-weighted normals from each moving pose. RGB fits exactly in the unused
// 24 bits of precision of the fourth float in a position texel.
export function smoothPoses(tex,n,frames) {
  const corner=new Uint32Array(n), points=new Map();
  for(let i=0;i<n;i++){
    const k=4*i;
    const key=Math.round(tex[k]*10000)+','+Math.round(tex[k+1]*10000)+','+Math.round(tex[k+2]*10000);
    if(!points.has(key)) points.set(key,points.size*3);
    corner[i]=points.get(key);
  }
  const normals=new Float32Array(3*points.size);
  const byte=v=>Math.round(127*v)+128;
  for(let frame=0;frame<frames;frame++){
    normals.fill(0);
    const start=frame*n*4;
    for(let i=0;i<n;i+=3){
      const k=start+i*4;
      const x=tex[k+4]-tex[k], y=tex[k+5]-tex[k+1], z=tex[k+6]-tex[k+2];
      const u=tex[k+8]-tex[k], v=tex[k+9]-tex[k+1], w=tex[k+10]-tex[k+2];
      for(let j=i;j<i+3;j++){
        const c=corner[j];
        normals[c]+=y*w-z*v;
        normals[c+1]+=z*u-x*w;
        normals[c+2]+=x*v-y*u;
      }
    }
    for(let i=0;i<n;i++){
      const c=corner[i], x=normals[c], y=normals[c+1], z=normals[c+2];
      const length=Math.sqrt(x*x+y*y+z*z);
      tex[start+4*i+3]=length>1e-10 ? byte(x/length)*65536+byte(y/length)*256+byte(z/length) : 0x80ff80;
    }
  }
}
