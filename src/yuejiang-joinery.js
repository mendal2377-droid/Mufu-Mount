import * as THREE from 'three';

// Adapted from Open Nanjing 3D, src/landmarks/craft.js (bays and inscription).
// https://github.com/yuhangwu97/open-nanjing-3d/blob/9e53ba3ef3fb3bb952548e9ec64e452c7c3d3c44/src/landmarks/craft.js
// MIT, copyright 2026 Yuhang Wu (yuhangwu97) and Open Nanjing 3D Contributors.
// Full notice shipped as /OPEN-NANJING-LICENSE.txt.
export function yuejiangJoinery() {
  const group = new THREE.Group();
  group.name = 'Yuejiang joinery';
  // blender/core_landmarks.py, with the first balcony floor measured in the
  // exported scene. Local +Z faces the stair. The existing doors stay intact.
  group.position.set(-4018,34.63,-6006);
  group.rotation.y = Math.PI + Math.atan2(13.2,45.9);
  const parts = [];
  let side, offset;
  function block(x,y,z,w,h,d,color) {
    const matrix = new THREE.Matrix4().makeScale(d,h,w);
    matrix.setPosition(side*(offset+z),y,x);
    parts.push({matrix,color});
  }
  function bays(x, floor, z, width, height, count, wood = 0x782f20, glass = 0x302629, trim = 0xd5ad67) {
    const span = width / count;
    for (let i = 0; i < count; i++) {
      const u = x - width / 2 + (i + 0.5) * span;
      block(u, floor + height * 0.48, z, span * 0.92, height * 0.96, 0.16, wood);
      block(u, floor + height * 0.58, z + 0.095, span * 0.78, height * 0.61, 0.06, glass);
      for (let j = -2; j <= 2; j++)
        block(u + j * span * 0.13, floor + height * 0.58, z + 0.15, 0.057, height * 0.62, 0.08, wood);
      for (const t of [0.27, 0.72, 0.88])
        block(u, floor + t * height, z + 0.16, span * 0.79, 0.075, 0.07, trim);
      block(u, floor + height * 0.14, z + 0.12, span * 0.052, height * 0.27, 0.07, trim);
    }
    for (let i = 0; i <= count; i++) {
      const u = x - width / 2 + i * span;
      block(u, floor + height * 0.5, z + 0.2, 0.23, height, 0.27, wood);
      block(u, floor + height - 0.26, z + 0.24, 0.46, 0.18, 0.43, trim);
      block(u, floor + height - 0.12, z + 0.27, 0.75, 0.13, 0.54, wood);
      block(u, floor + 0.14, z + 0.21, 0.39, 0.28, 0.4, 0xafa18c);
    }
    block(x, floor + height, z + 0.22, width + 0.45, 0.18, 0.49, wood);
  }
  let floor=0;
  for(const [w,d,h] of [[24,20,8.6],[19.5,16,8],[15.5,12.5,7.4],[11.5,9.5,7]]){
    offset = w/2-.70;
    for(side of [-1,1]){
      bays(0,floor+.12,0,d-2.1,h-.94,Math.max(3,Math.floor(d/3.2)),0x922d20,0x28393a,0xe0ae58);
    }
    floor+=h+2.6;
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),parts.length);
  parts.forEach(({matrix,color},i)=>{
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new THREE.Color(color));
  });
  mesh.receiveShadow=true;
  group.add(mesh);
  // Fit inside the existing gilded surround, clear of the dark inset.
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=180;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#202c2b';
  ctx.fillRect(0,0,768,180);
  ctx.font='bold 148px "STKaiti","KaiTi","PingFang SC",serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='#ffda82';
  ctx.fillText('阅 江 楼',384,94,732);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.48,1.29),new THREE.MeshBasicMaterial({map}));
  sign.position.set(0,7,10.71);
  group.add(sign);
  return group;
}
