import * as THREE from 'three';

// OSM way 96673809 crosses the west tile's unbuilt margin. The alignment
// follows features.json. Heights are an artistic grade over far_ground,
// joining the exported junction at 5.36 m. Coordinates are Blender metres.
const profile = [[460,3.05],[500,3.49],[564,3.53],[640,5.03],[688,5.97],
  [716,5.89],[748,5.77],[760,5.59],[768,5.41],[774,5.35]];
function centre(y) {
  if (y < 511.31) return -5279.18 + (y-511.31)*8.84/143.7;
  if (y < 653.09) return -5279.18 + (y-511.31)*5.06/141.78;
  return -5274.12 + (y-653.09)*10.54/119.8;
}

// Fill only the four missing columns. Preserve all existing collision,
// including the junction and the map boundary. Road centimetres are odd.
export function restoreJinjiang(walk, heights) {
  const g = walk.grids.find(q => q.name === 'west');
  if (!g || g.cell !== 4 || g.x0 !== -5280 || g.y0 !== -1520) return;
  for (let y=498; y<772; y+=4) {
    const k = profile.findIndex(p => p[0] >= y);
    const [a,h] = profile[k-1], [b,t] = profile[k];
    const cm = Math.round(100*(h+(t-h)*(y-a)/(b-a)));
    for (let i=0; i<4; i++) {
      const cell = g.offset + Math.floor((y-g.y0)/4)*g.nx + i;
      const d = Math.abs(g.x0 + 4*i + 2 - centre(y));
      if (d <= 7.5 && heights[cell] === walk.noWalk)
        heights[cell] = d <= 5.5 ? cm | 1 : cm & ~1;
    }
  }
}

export function jinjiangRoad(paint) {
  const group = new THREE.Group();
  group.name = 'Jinjiang Road';
  // Match build_core.py's 11 m tertiary road and the lane shader's metre UVs.
  for (const road of [true,false]) {
    const positions = [], uv = [], indices = [];
    // Sloped verges close the gap to the lower background terrain.
    for (const [left,right] of road ? [[-5.5,5.5]] : [[-11,-9.5],[-9.5,-5.5],[5.5,9.5],[9.5,11]]) {
      for (const [y,h] of profile) {
        const i = positions.length/3;
        for (const d of [left,right]) {
          positions.push(centre(y)+d,h-(Math.abs(d)===11 ? 1.8 : 0),-y);
          uv.push(y-774,1+d);
        }
        if (y !== profile[0][0]) indices.push(i-2,i-1,i, i,i-1,i+1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo,paint({name:road?'road_city':'sidewalk',
      color:new THREE.Color(road?0x55585a:0xb3ac9e)}));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
