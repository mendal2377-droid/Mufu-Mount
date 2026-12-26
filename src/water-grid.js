// The water grid spans the entire city, but most runs are either land or
// one level lake. Keep a single value for a uniform page and copy only mixed
// pages. A subarray would retain the full download for the lifetime of the city.
export function compactWaterGrid(data) {
  const values = new Int16Array(Math.ceil(data.length / 128));
  const indices = new Uint32Array(values.length);
  let length = 0;
  for (let page=0; page<values.length; page++) {
    const start=page*128, end=Math.min(start+128,data.length);
    values[page]=data[start];
    for(let i=start+1;i<end;i++) if(data[i]!==values[page]){
      indices[page]=length+1;
      length+=end-start;
      break;
    }
  }
  const mixed = new Int16Array(length);
  for (let page=0;page<indices.length;page++) {
    if (indices[page]) mixed.set(data.subarray(page*128,page*128+128),indices[page]-1);
  }
  return {
    bytes: values.byteLength+indices.byteLength+mixed.byteLength,
    get(i) {
      const page=i>>>7, offset=indices[page];
      return offset ? mixed[offset-1+(i&127)] : values[page];
    },
  };
}
