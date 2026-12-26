import * as THREE from 'three';

// The core's fragment shader discards towers inside this rectangle.
// A triangle with all three corners inside cannot cross the boundary.
// Leave a metre at the edges for GPU rounding and keep the shader test
// for partial buildings. The shared GLTF also serves other worlds.
export function clipSkyline(root, box) {
  if (!box) return;
  const [left, right, back, front] = box;
  const point = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    if (!g.index || g.groups.length) return;
    const positions = g.attributes.position, indices = g.index.array;
    const inside = new Uint8Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      inside[i] = point.x > left + 1 && point.x < right - 1 &&
        point.z > back + 1 && point.z < front - 1;
    }
    const kept = new indices.constructor(indices.length);
    let n = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i+1], c = indices[i+2];
      if (inside[a] && inside[b] && inside[c]) continue;
      kept[n++] = a;
      kept[n++] = b;
      kept[n++] = c;
    }
    if (n === indices.length) return;
    const trimmed = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(g.attributes)) trimmed.setAttribute(key, attr);
    trimmed.setIndex(new THREE.BufferAttribute(kept.subarray(0, n), 1));
    mesh.geometry = trimmed;
  });
}
