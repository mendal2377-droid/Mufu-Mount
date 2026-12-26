import * as THREE from 'three';

// Leave the analytic builder available for dev, offline retries and older
// browsers. A malformed or partial download must not strand a visitor.
export function decodeRelief(buffer) {
  if (!buffer || buffer.byteLength < 16) return null;
  const [tiles, vertices, indices, bytes] = new Uint32Array(buffer, 0, 4);
  if (!tiles || !vertices || !indices || indices % 3 || (bytes !== 2 && bytes !== 4) ||
      buffer.byteLength !== 16 + vertices * 32 + indices * bytes) return null;
  // Reverse the build-time byte deltas directly into the typed arrays.
  const packed = new Uint8Array(buffer);
  function unpack(values, stride) {
    const raw = new Uint8Array(values.buffer);
    for (let lane = 0; lane < stride; lane++) {
      let last = 0;
      for (let i = lane; i < raw.length; i += stride) {
        raw[i] = last + packed[offset++];
        last = raw[i];
      }
    }
    return values;
  }
  const geometry = new THREE.BufferGeometry();
  let offset = 16;
  for (const [name, size] of [['position',3], ['color',3], ['uv',2]]) {
    const values = unpack(new Float32Array(vertices * size), size * 4);
    geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  const Index = bytes === 2 ? Uint16Array : Uint32Array;
  const ids = unpack(new Index(indices), bytes);
  if (ids.some(i => i >= vertices)) return null;
  geometry.setIndex(new THREE.BufferAttribute(ids, 1));
  geometry.computeVertexNormals();
  return {geometry, tiles};
}
