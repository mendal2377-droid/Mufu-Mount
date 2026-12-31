import * as THREE from 'three';
import {courtyard} from './wutang-courtyard.js';

// These are game wayfinding signs and an imagined entrance on an existing
// west-side block. The railway motif recalls the community's railway families.
// https://glmfs.jszwfw.gov.cn/art/2018/6/19/art_156938_5605.html
// https://jsnews.jschina.com.cn/nj/a/201812/t20181207_2093887.shtml
export function addWutang(scene) {
  const details = new THREE.Group();
  details.add(courtyard());
  for (const village of [false,true]) {
    const group = new THREE.Group();
    group.name = village ? 'Wutang Village' : 'Wutang Square';
    if (village) {
      group.position.set(-1158.65,22.5,-7653.43);
      group.rotation.y = Math.atan2(-7.96,3.54);
    } else {
      group.position.set(-1070,24.65,-7858);
      group.rotation.y = Math.atan2(5,-2);
    }
    // One instanced draw for the joinery, trim and enamel backing.
    const pieces = [];
    const box = (color,x,y,z,w,h,d) => pieces.push({color,x,y,z,w,h,d});
    const jade = 0x236659, cream = 0xffe8b9, iron = 0x263e3d;
    if (village) {
      box(0xb99773,0,1.48,.09,3.7,3.32,.27);
      box(iron,0,1.25,.24,2.15,2.58,.14);
      for (const side of [-1,1]) {
        const x = side*.5;
        box(jade,x,1.25,.33,.96,2.42,.1);
        box(0x324f55,x,1.65,.39,.78,1.24,.04);
        for (const y of [1.45,1.88]) box(jade,x,y,.42,.8,.04,.04);
        box(jade,x,1.65,.42,.04,1.24,.04);
        box(0xd5b373,.14*side,1.1,.45,.04,.36,.06);
        box(cream,side*1.16,1.29,.32,.14,2.64,.16);
        box(0x9a5840,side*1.55,.17,.48,.45,.46,.44);
        for (let i=-2;i<=2;i++) box(i%2?0x47764b:0x688547,side*1.55+i*.08,.48,.48,.09,.5-i*i*.06,.25);
      }
      box(0x8a7963,0,.13,.53,2.6,.35,1.05);
      box(0xb6aa96,0,.02,1.23,2.8,.27,.42);
      box(jade,0,3.32,.58,3.95,.13,1.32);
      for (let i=-10;i<=10;i++) box(0x408471,i*.19,3.39,.58,.045,.055,1.32);
      box(cream,0,3.23,1.2,3.95,.07,.09);
    } else {
      for (const x of [-.93,.93]) {
        box(iron,x,1.22,0,.075,2.85,.075);
        box(0x908678,x,.09,0,.29,.36,.3);
      }
    }
    const y = village ? 2.86 : 2.17, z = village ? .4 : .07;
    box(iron,0,y,z,2.68,.7,.11);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),pieces.length);
    pieces.forEach(({color,x,y,z,w,h,d},i) => {
      mesh.setMatrixAt(i,new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,new THREE.Color(color));
    });
    group.add(mesh);
    const canvas = document.createElement('canvas');
    canvas.width=1024; canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=village?'#185849':'#214e72';
    ctx.fillRect(0,0,1024,256);
    ctx.fillStyle=ctx.strokeStyle='#fff3cf';
    ctx.lineWidth=5;
    ctx.strokeRect(9,9,1006,238);
    ctx.textAlign='center';
    ctx.font='bold 102px "Microsoft YaHei",sans-serif';
    ctx.fillText(village?'五 塘 村':'五 塘 广 场',512,132);
    ctx.font='bold 48px Georgia,serif';
    ctx.fillText(village?'WUTANG VILLAGE':'WUTANG SQUARE',512,207);
    if (village) for(const x of [124,900]) {
      for (let i=-2;i<=2;i++) ctx.fillRect(x-56,124+i*24,112,7);
      for (const dx of [-32,24]) ctx.fillRect(x+dx,54,8,148);
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.63,.66),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
    sign.position.set(0,y,z+.06);
    group.add(sign);
    details.add(group);
  }
  scene.add(details);
  return details;
}
