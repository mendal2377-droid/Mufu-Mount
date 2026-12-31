import {ShapeUtils, Vector2, Vector3} from 'three';

// A concave infill roof was exported with overlapping triangles across
// Dongjingcun Road. Recover its outline from the intact wall tops, keeping
// the original roof vertices (colour, normals and UVs) and triangle count.
export function fitDongjingRoof(mesh) {
  if (mesh.name !== 'City_tile_1_-9_0' || mesh.material.name !== 'facade') return false;
  const {index, attributes:{position}} = mesh.geometry;
  const corners = new Map(), links = new Map(), slots = [];
  const v = new Vector3();
  const key = i => {
    v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    if (Math.abs(v.y-27.28) > .03 || v.x<1240 || v.x>1450 || v.z> -6918 || v.z< -7043) return null;
    return v.x + ',' + v.z;
  };
  for (let i=0; i<index.count; i+=3) {
    const a = key(index.getX(i)), b = key(index.getX(i+1)), c = key(index.getX(i+2));
    if (a && b && c) {
      slots.push(i);
      corners.set(a,index.getX(i)).set(b,index.getX(i+1)).set(c,index.getX(i+2));
    } else if (a || b || c) {
      const edge = [a,b,c].filter(Boolean);
      if (edge.length !== 2) continue;
      for (const end of edge) {
        if (!links.has(end)) links.set(end,[]);
        links.get(end).push(end === edge[0] ? edge[1] : edge[0]);
      }
    }
  }
  // Leave a changed export alone unless it still has one closed ring.
  if (slots.length !== 43 || links.size !== 45 || corners.size !== links.size) return false;
  const ids = [], ring = [], seen = new Set();
  let k = links.keys().next().value;
  while (!seen.has(k)) {
    if (links.get(k)?.length !== 2 || !corners.has(k)) return false;
    seen.add(k);
    ids.push(corners.get(k));
    v.fromBufferAttribute(position,corners.get(k)).applyMatrix4(mesh.matrixWorld);
    ring.push(new Vector2(v.x,-v.z));
    k = links.get(k).find(n => !seen.has(n)) ?? links.get(k)[0];
  }
  if (ids.length !== links.size) return false;
  const faces = ShapeUtils.triangulateShape(ring,[]);
  if (faces.length !== slots.length) return false;
  // Folded faces had downward normals. These vertices belong only to the
  // roof, since wall UVs split the seam even at coincident positions.
  const normal = mesh.geometry.attributes.normal;
  for (const id of ids) normal.setXYZ(id,0,1,0);
  normal.needsUpdate = true;
  faces.forEach(([a,b,c],i) => index.setXYZ(slots[i],ids[a],ids[b],ids[c]));
  index.needsUpdate = true;
  return true;
}

// Way 414744161. Profile sampled from the road_city mesh every four metres.
// Keep the neighbouring building cells and the existing east approach.
export function restoreDongjing(walk, heights) {
  const g = walk.grids.find(q => q.name === 'viaduct');
  if (!g || g.cell !== 4 || g.x0 !== 400 || g.y0 !== 6000) return;
  const profile = [1201,1173,...Array(19).fill(1151),1163,1193,1219,1239,1239,1239,
    1245,1273,1301,1325,1325,1325,1325];
  profile.forEach((cm,i) => {
    const x = 1290 + 4*i, y = 6989.03 - (x-1284.61)*8.62/187.47;
    for (let cy=6982; cy<=6990; cy+=4) {
      if (Math.abs(cy-y)>3.5) continue;
      const cell = g.offset + Math.floor((cy-g.y0)/4)*g.nx + Math.floor((x-g.x0)/4);
      if (heights[cell] === walk.noWalk) heights[cell] = cm;
    }
  });
}
