import {displays} from './shop-windows.js';
import * as THREE from 'three';

// Local ornament on the exported wall planes. The entrances are decorative.
// One box batch per nearby wall tile, shared geometry across all city blocks.
const box=new THREE.BoxGeometry();
const walls=new WeakMap();
const tints=new Map();
// Fitting a tile is synchronous. Reuse the staging buffers across tiles,
// then copy only the populated prefix into each independent scene object.
let poses=new Float32Array(2048*16), shades=new Float32Array(2048*3);
const pose=new THREE.Matrix4(), corner=new THREE.Vector3();
// The export and its world transforms are immutable. Decode the bottom
// edges once per tile instead of walking every triangle every 32 metres.
export function indexFronts(mesh) {
  const {index,attributes:{position,uv,color}}=mesh.geometry;
  if (!index || !uv || !color || color.itemSize<4) return;
  const a=new THREE.Vector3(), b=a.clone(), c=a.clone();
  const edges=[];
  for(let i=0;i<index.count;i+=3) {
    const ia=index.getX(i), ib=index.getX(i+1), ic=index.getX(i+2);
    // Find the oriented bottom edge regardless of the optimizer's index rotation.
    const bottom=Math.max(uv.getY(ia),uv.getY(ib),uv.getY(ic));
    const top=1-Math.min(uv.getY(ia),uv.getY(ib),uv.getY(ic));
    if(bottom<.95 || top<5) continue;
    const style=color.getW(ia);
    if(style>.6) continue;
    const ids=[ia,ib,ic];
    const j=ids.findIndex(k=>uv.getY(k)<bottom-.5);
    if(j<0) continue;
    const l=ids[(j+1)%3], r=ids[(j+2)%3];
    if(uv.getY(l)!==bottom || uv.getY(r)!==bottom) continue;
    a.fromBufferAttribute(position,l).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(position,r).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(position,ids[j]).applyMatrix4(mesh.matrixWorld);
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    if(length<5) continue;
    const x=(b.x-a.x)/length,z=(b.z-a.z)/length, base=c.y-top;
    edges.push({a:a.clone(),b:b.clone(),x,z,base,top,length,style});
  }
  walls.set(mesh,edges);
  return edges;
}

export function streetFronts(mesh, material, eye) {
  const edges=walls.get(mesh) || indexFronts(mesh);
  if(!edges) return;
  const panels=[],ranges=[];
  let count=0;
  for(const {a,b,x,z,base,top,length,style} of edges){
    // An 800 m tile can hold fifteen thousand trim pieces. Only fit walls
    // within the walking neighbourhood, including walls spanning its edge.
    if (eye && (eye.x<Math.min(a.x,b.x)-135 || eye.x>Math.max(a.x,b.x)+135 ||
                eye.z<Math.min(a.z,b.z)-135 || eye.z>Math.max(a.z,b.z)+135)) continue;
    // Trim faces outwards. A wall behind the viewer may be seen by
    // turning, but its inside face stays hidden until we cross its plane.
    // Leave the full 32 m refit distance plus the canopy overhang.
    if(eye && (eye.z-a.z)*x-(eye.x-a.x)*z < -35) continue;
    const bounds=new THREE.Box3();
    ranges.push({start:count,bounds,visible:true});
    function add(u,h,depth,w,height,d,tint) {
      const cx=a.x+x*u-z*depth,cy=base+h,cz=a.z+z*u+x*depth;
      if(count*16===poses.length){
        const p=new Float32Array(poses.length*2), s=new Float32Array(shades.length*2);
        p.set(poses);s.set(shades);poses=p;shades=s;
      }
      pose.set(x*w,0,-z*d,cx, 0,height,0,cy, z*w,0,x*d,cz, 0,0,0,1).toArray(poses,count*16);
      if(!tints.has(tint)) tints.set(tint,new THREE.Color(tint));
      tints.get(tint).toArray(shades,count*3);
      count++;
      // Bound the rotated boxes themselves, including overhanging rails.
      const dx=(Math.abs(x*w)+Math.abs(z*d))*.5,dz=(Math.abs(z*w)+Math.abs(x*d))*.5;
      bounds.expandByPoint(corner.set(cx-dx,cy-height*.5,cz-dz));
      bounds.expandByPoint(corner.set(cx+dx,cy+height*.5,cz+dz));
    }
    const office=style>.3, mid=length*.5;
    const seed=Math.floor(Math.abs(a.x*.33+a.z*.17));
    // Only the closest frontages get projecting railings and roof plant.
    // Fix the pattern to the wall so walking or revisiting never moves it.
    const detailed=eye && length>=13 && top>=11 &&
      Math.hypot(a.x+x*mid-eye.x,a.z+z*mid-eye.z)<48+Math.min(15,mid);
    const tint=office?0x385566:[0x873f31,0x29675c,0xa36c36][Math.floor(top+length)%3];
    add(mid,top-.24,.09,length+.25,.5,.38,office?0x9caeb1:0xd9c69e);
    if(length<8) continue;
    // A stone header, dark recess, paired glass doors and central brass pulls.
    add(mid,3.54,.34,length,.23,.82,tint);
    add(mid,3.39,.71,length,.08,.08,0xffdb99);
    add(mid,1.48,.065,3.55,3.03,.22,0x26373e);
    for(const side of [-1,1]) {
      add(mid+side*1.78,1.5,.16,.22,3.15,.42,0xcac1ab);
      add(mid+side*.78,1.38,.19,1.46,2.52,.05,0x577079);
      add(mid+side*.19,1.25,.27,.055,.65,.1,0xe6bf76);
    }
    // Only the nearest broad walls get retail bays and deep entrance trim.
    if(eye && length>=13 && (office || style<.04) &&
        Math.hypot((a.x+b.x)*.5-eye.x,(a.z+b.z)*.5-eye.z)<80+length*.5){
      const bays=Math.max(1,Math.round((mid-2)/6.7)), width=(mid-2)/bays;
      const offset=seed;
      for(let side=0;side<2;side++) for(let i=0;i<bays;i++){
        const start=(side ? mid+2 : 0)+i*width;
        panels.push({a:a.clone(),x,z,start,base,w:width,style:(offset+i+side*bays)%6});
        add(start+.06,1.8,.12,.17,3.55,.38,0xc0ad8e);
        // Carry the plinth below sloping pavement without moving the sill.
        add(start+width/2,-.14,.15,width,1.10,.36,0x645747);
        add(start+width/2,2.77,.25,width,.09,.55,0x394641);
      }
      panels.push({a:a.clone(),x,z,start:mid-1.5,base,w:3,style:offset%6,transom:true});
      add(mid,3.26,.59,4.35,.2,1.36,0x243b3d);
      add(mid,3.12,1.19,4.3,.07,.07,0xffd790);
      for(const side of [-1,1]) {
        add(mid+side*1.75,1.68,.46,.105,2.64,.07,0xc6a267);
        add(mid+side*.77,2.36,.25,1.44,.05,.05,0xb7ac89);
      }
    }
    if(detailed){
      const clay=[0xb86041,0x397369,0xc38a52][seed%3], iron=0x283e43;
      const floor=office?3.3:style>.13?2.9:3;
      const bayCount=Math.ceil(length/(office?6.4:5.6));
      const pitch=(length-.5)/bayCount;
      const bay=i=>.25+pitch*(i+.5);
      // Offset the service bay and carry its vertical ribs above the
      // parapet. These are decorative screens, not extra storeys.
      const core=seed%2?1:bayCount-2, centre=bay(core);
      if(office && top>16){
        add(centre,top*.5+2.3,.24,pitch*.69,top-2.8,.64,iron);
        for(let j=-2;j<=2;j++)add(centre+j*pitch*.14,top*.5+2.3,.67,pitch*.069,top-2.8,.42,clay);
        add(centre,top+.91,.19,pitch*.83,.24,1.5,0xead5b2);
      }
      if(top<50){
        const width=Math.min(7,length*.3);
        add(mid,top+.91,-1.85,width,1.86,2.9,0x738586);
        add(mid,top+1.91,-1.85,width+.33,.19,3.2,0xede2cb);
        for(let j=0;j<3;j++)add(mid,top+.48+j*.43,-.31,width-.55,.19,.22,iron);
      }
      // Recessed glazing behind a projecting slab, metal rail and
      // planted trough. Vary the occupied bays from floor to floor.
      for(let storey=2;storey<=(office?5:6);storey++){
        const h=storey*floor;
        if(h+2.5>top-(office?3:0))break;
        const i=(seed+storey*2)%bayCount;
        const u=bay(office && i===core?(i+1)%bayCount:i), w=pitch-.55;
        add(u,h,.67,w+.2,.23,1.56,0xe7d6b8);
        add(u,h+.99,1.38,w,.09,.11,iron);
        // Leave a view through the rail, with a solid kickboard below.
        add(u,h+.21,1.34,w,.21,.09,clay);
        for(let j=-2;j<=2;j++)add(u+j*w/6,h+.62,1.35,.063,.71,.08,iron);
        for(const side of [-1,1]){
          add(u+side*w*.49,h+.56,1.36,.095,.98,.095,iron);
          add(u+side*w*.49,h+.99,.69,.095,.09,1.36,iron);
        }
        const side=(seed+storey)%2?1:-1, pot=u+side*w*.21;
        add(pot,h+.76,1.44,w*.47,.38,.45,clay);
        add(pot,h+1.06,1.44,w*.51,.26,.51,0x527645);
        for(let j=-1;j<=1;j++){
          const tall=(seed+storey+j)%3===0;
          add(pot+j*w*.15,h+(tall?1.34:1.21),1.42,w*.13,tall ? .48 : .25,.4,tall?0x759451:0xa4b45c);
        }
        if((seed+storey)%3!==1){
          // Sunshade and contrasting valance over the unplanted half.
          const shade=u-side*w*.20;
          add(shade,h+2.42,.85,w*.54,.12,1.7,0xffe0aa);
          add(shade,h+2.25,1.64,w*.54,.26,.09,clay);
        }
      }
    }
    if(office && top>16) {
      // A repeated palette for all sides of one block. Deeper profiles
      // catch the low sun even when most of the glass is in shade.
      const [stone,metal,trim]=[
        [0xe3ceab,0x42645e,0xb68346],
        [0xc1ced0,0x284456,0x73999b],
        [0xe0b28e,0x693e36,0xb7704b]
      ][Math.floor(top*1.7)%3];
      const bays=Math.ceil(length/6.4), height=top-3.6;
      for(let i=0;i<=bays;i++){
        const u=.25+(length-.5)*i/bays;
        add(u,3.6+height*.5,.23,(i===0||i===bays) ? .54 : .32,height,.63,stone);
        if(eye && length>13) add(u,3.6+height*.5,.565,.1,height,.09,trim);
      }
      add(mid,top-3.2,.19,length,.54,.76,metal);
      if(eye && length>13){
        add(mid,top-.12,.31,length+.62,.3,.98,stone);
        add(mid,top-.49,.24,length+.24,.32,.76,metal);
        add(mid,top-2.94,.37,length,.085,.68,trim);
        // Set the uppermost bays back visually behind a slatted crown.
        for(let i=0;i<bays;i++) {
          const u=length*(i+.5)/bays;
          add(u,top-1.78,.17,length/bays-.52,2.22,.16,metal);
          for(let j=0;j<4;j++) add(u,top-1.05-j*.43,.33,length/bays-.6,.11,.34,stone);
        }
        for(let h=6.6;h<Math.min(top-3.6,42);h+=6.6) {
          add(mid,h,.25,length,.21,.76,stone);
          add(mid,h-.18,.14,length,.15,.45,metal);
        }
      }
    }
  }
  if(!count) return;
  const batch=new THREE.InstancedMesh(box,material,count);
  batch.instanceMatrix.array.set(poses.subarray(0,count*16));
  batch.instanceColor=new THREE.InstancedBufferAttribute(shades.slice(0,count*3),3);
  batch.name='Street entrances'; batch.receiveShadow=true;
  if(panels.length) batch.add(displays(panels));
  if(batch.count>256 && ranges.length>1) fitView(batch,ranges);
  return batch;
}

function fitView(batch,ranges){
  const matrix=batch.instanceMatrix, color=batch.instanceColor;
  const transforms=matrix.array.slice(), colors=color.array.slice();
  const all=new THREE.Box3(), total=batch.count;
  for(const wall of ranges) all.union(wall.bounds.expandByScalar(.01));
  // Three must never derive the permanent bounding sphere from a partial view.
  batch.boundingSphere=all.getBoundingSphere(new THREE.Sphere());
  for(const a of [matrix,color]) a.setUsage(THREE.DynamicDrawUsage);
  batch.fitView=view=>{
    let changed=false;
    for(const wall of ranges){
      const visible=!view || view.intersectsBox(wall.bounds);
      if(visible!==wall.visible){wall.visible=visible;changed=true;}
    }
    if(!changed)return;
    let count=0;
    for(let i=0;i<ranges.length;i++){
      const {visible,start}=ranges[i];
      if(!visible)continue;
      const end=ranges[i+1]?.start??total;
      matrix.array.set(transforms.subarray(start*16,end*16),count*16);
      color.array.set(colors.subarray(start*3,end*3),count*3);
      count+=end-start;
    }
    batch.count=count;
    for(const a of [matrix,color]){
      a.clearUpdateRanges();
      if(count){a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true;}
    }
  };
}
