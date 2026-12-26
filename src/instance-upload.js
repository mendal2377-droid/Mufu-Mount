// Upload only the instances in use. An instanced mesh's buffers are sized for the most it may draw
// (2,600 cars, 4,000 walkers), and setting needsUpdate sends the whole buffer to the GPU every frame
// whatever the count: walking at Xinjiekou, 47 % of the processor's time went on those uploads (a CPU
// profile, 12 Dec 2026). With an update range, three.js sends just the first n.

/** Mark the first n instances of an attribute for upload (none to send when n is 0: an empty range
 *  list would make three.js send the whole buffer). */
export function uploadFirst(attr, n) {
  if (!attr) return;
  attr.clearUpdateRanges();
  if (n <= 0) return;
  attr.addUpdateRange(0, n * attr.itemSize);
  attr.needsUpdate = true;
}

// Three still sorts empty batches and binds their materials. Only use
// this for leaf meshes whose visibility depends solely on their count.
export function showInstances(mesh, n) {
  mesh.count = n;
  mesh.visible = n > 0;
  if (mesh.visible) uploadInstances(mesh);
}

/** An instanced mesh's matrices and colours, its first n (default: its count). */
export function uploadInstances(mesh, n = mesh.count) {
  uploadFirst(mesh.instanceMatrix, n);
  uploadFirst(mesh.instanceColor, n);
}

// Things drawn only in or near the camera's view (they are all still simulated): the street traffic
// was a million triangles a frame, drawn behind the camera as much as before it (a census at Xinjiekou,
// 12 Dec). view: the camera's forward along the ground, unit length, or null to draw all (a steep look
// down from the air). Within NEAR metres everything is drawn (a third-person camera stands behind
// the visitor; things beside the visitor are in shot). VIEW_COS: about 72 degrees each side of
// ahead, past the widest screen's half view with a margin for turning.
const NEAR = 30, VIEW_COS = .3;
export function inView(view, dx, dz) {
  if (!view) return true;
  const d2 = dx * dx + dz * dz;
  return d2 < NEAR * NEAR || dx * view.x + dz * view.z > VIEW_COS * Math.sqrt(d2);
}
/** The camera's forward along the ground for inView, or null when it looks steeply down. */
export function groundView(camera, out = {x: 0, z: 0}) {
  const e = camera.matrixWorld.elements, fx = -e[8], fz = -e[10], h = Math.hypot(fx, fz);
  if (h < .35) return null;
  out.x = fx / h; out.z = fz / h;
  return out;
}
