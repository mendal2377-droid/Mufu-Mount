import * as THREE from 'three';
import {uploadInstances} from './instance-upload.js';

// Keep the same floats as the GPU, without a matrix, elements array
// and colour object per tree for the garbage collector to visit.
export function treeInstances(count) {
  const matrices = new Float32Array(count * 16), colours = new Float32Array(count * 3);
  const matrix = new THREE.Matrix4(), colour = new THREE.Color();
  return {
    set(i, m, c) {
      m.toArray(matrices, i * 16);
      c.toArray(colours, i * 3);
    },
    // Scratch values are consumed immediately by the mesh or frustum test.
    matrix(i) { return matrix.fromArray(matrices, i * 16); },
    colour(i) { return colour.fromArray(colours, i * 3); },
    restore(mesh) {
      mesh.instanceMatrix.array.set(matrices);
      if (!mesh.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(colours.slice(), 3);
      else mesh.instanceColor.array.set(colours);
    },
  };
}

// A near-tree batch follows the walker, but its painted crowns only need
// to follow the lens. Keep the complete set for the separate shadow pass.
export function treeBatch(mesh) {
  const g = mesh.geometry, corner = g.attributes.corner;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const bounds = g.boundingSphere.clone();
  let extent = 0;
  if (corner) for (let i = 0; i < corner.count; i++)
    extent = Math.max(extent, Math.hypot(corner.getX(i), corner.getY(i)));
  // Leaf cards grow in camera space. The storm adds up to .76 m of sway
  // plus .24 m of flutter before the instance scale is applied.
  bounds.radius += extent + 1.1;
  const sphere = new THREE.Sphere();
  const indices = new Int32Array(mesh.instanceMatrix.count);
  const previous = new Int32Array(indices.length).fill(-1);
  return {
    indices, count: 0,
    draw(view, instances) {
      let n = 0, changed = false;
      for (let j = 0; j < this.count; j++) {
        const i = indices[j], m = instances.matrix(i);
        if (view && !view.intersectsSphere(sphere.copy(bounds).applyMatrix4(m))) continue;
        if (previous[n] !== i) {
          mesh.setMatrixAt(n, m);
          mesh.setColorAt(n, instances.colour(i));
          previous[n] = i;
          changed = true;
        }
        n++;
      }
      mesh.visible = n > 0;
      mesh.count = n;
      if (changed) uploadInstances(mesh);
    },
  };
}
