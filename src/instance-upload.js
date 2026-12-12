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

/** An instanced mesh's matrices and colours, its first n (default: its count). */
export function uploadInstances(mesh, n = mesh.count) {
  uploadFirst(mesh.instanceMatrix, n);
  uploadFirst(mesh.instanceColor, n);
}
