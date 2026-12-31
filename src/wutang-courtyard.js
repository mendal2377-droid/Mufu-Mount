import * as THREE from 'three';

// Local artwork on the existing west-facing block. The paving here rises
// eastwards by about 7 cm per metre. Keep it continuous under the entrance.
const grade = x => 22.51 + .073*(x+1160);
const beds = [[-1162.6,-7659.3],[-1163,-7648]];
export function inWutangBed(x,z) {
  return beds.some(([bx,bz]) => (x-bx)**2+(z-bz)**2 < 1.45**2);
}

export function courtyard() {
  const root = new THREE.Group();
  root.name = 'Wutang courtyard';
  root.position.set(-1160,22,-7654);
  const pose = new THREE.Object3D(), frame = new THREE.Object3D();
  const batches = new Map();
  function base(x,y,z,yaw=0) {
    frame.position.set(x+1160,y-22,z+7654);
    frame.rotation.y=yaw;
    frame.updateMatrix();
  }
  function piece(kind,color,x,y,z,w,h,d,angle=0) {
    pose.position.set(x,y,z);
    pose.rotation.set(0,0,angle);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    if (!batches.has(kind)) batches.set(kind,[]);
    batches.get(kind).push([new THREE.Matrix4().multiplyMatrices(frame.matrix,pose.matrix),color]);
  }
  const box = (...args) => piece('box',...args);
  const rod = (c,x,y,u,v,z,t) => box(c,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),t,t,Math.atan2(v-y,u-x));
  const iron=0x364a4b, stone=0xc3baa6, white=0xf4e6cb, red=0x9e5641;
  const yaw=Math.atan2(-7.96,3.54);
  base(-1158.65,22.5,-7653.43,yaw);
  // The cut at the base of the exported wall is above the pavement.
  box(0x8c8172,0,.15,0,8.68,.85,.15);
  for(const side of [-1,1]){
    const x=side*3.95;
    box(0x767570,x,10.7,.14,.12,21.5,.13);
    for(let floor=0;floor<7;floor++){
      const y=1.2+floor*3.1;
      box(iron,x,y,.14,.18,.075,.19);
      if((floor+(side===1?1:0))%3===0)continue;
      const u=side*3.15;
      box(iron,u,y+.87,.32,1.1,.08,.55);
      box(stone,u,y+1.23,.32,.94,.63,.45);
      piece('disc',iron,u-.13,y+1.23,.56,.24,.24,.035);
      for(let i=-2;i<=2;i++)box(stone,u-.13,y+1.23+i*.075,.593,.46,.02,.02);
      box(0x516b75,u+.29,y+1.34,.55,.18,.09,.025);
    }
  }
  // Along the long face, stagger open balconies and laundry rails.
  base(-1160.29,22.86,-7657.4,Math.atan2(-23.02,-49.57));
  for(let bay=0;bay<7;bay++) {
    const x=-3.5-bay*7.7;
    for(let floor=1;floor<=6;floor++){
      const y=.47+floor*3.09;
      box(stone,x,y,.57,3.75,.16,1.24);
      box(iron,x,y+1,1.14,3.7,.065,.065);
      for(let i=-5;i<=5;i++) box(iron,x+i*.36,y+.52,1.14,.035,.97,.04);
      for(const side of [-1,1])box(iron,x+side*1.8,y+1,.6,.06,.06,1.12);
      if((bay+floor)%3===1){
        box(iron,x,y+1.86,1.25,3.4,.035,.04);
        for(let i=0;i<3;i++) box([0x6989a0,white,0xc28263,0x819779][(i+bay)%4],x-.95+i*.91,y+1.45,1.25,.69,.83,.035);
      }
    }
  }
  // Two raised beds, with low edging, branched trunks and layered crowns.
  for(const [k,[x,z]] of beds.entries()){
    base(x,grade(x),z);
    piece('drum',0x8c7564,0,.07,0,1.28,.57,1.28);
    piece('drum',stone,0,.36,0,1.33,.13,1.33);
    piece('drum',0x544a37,0,.43,0,1.17,.04,1.17);
    piece('drum',0x76553a,0,1.65,0,.21,2.8,.21);
    for(let i=0;i<12;i++){
      const a=i*2.4+k;
      base(x,grade(x),z,a);
      if(i<5)piece('drum',0x76553a,.64,2.96,0,.104,2.24,.104,-.7);
      piece('leaf',[0x455f39,0x687d40,0x86964d][i%3],.91,.61,.02,.42,.28,.37);
      const y=4.08+i*.15+k*.34, r=i<8?1.42:.71;
      piece('leaf',[0x608455,0x839849,0xa8ab5a,0x688944][i%4],r,
        y,0,1.35,1.13,1.22,a*.06);
      // Break up the outline with smaller sunlit shoots at the branch tips.
      for(let j=0;j<5;j++){
        const b=i*13+j*2.4;
        piece('shoot',[0x799049,0x90a456,0x5d864c,0xadb75e][(j+k+i)%4],
          r+1.09+.31*Math.cos(b),y+.64*Math.sin(b),.79*Math.cos(b),
          .48+.18*Math.sin(b),.38,.56,b);
      }
    }
  }
  // Step-through bicycles parked either side of the entrance.
  for(const side of [-1,1]){
    const offset=side*3;
    const x=-1158.65+.406*offset-.914*.88;
    base(x,grade(x),-7653.43+.914*offset+.406*.88,yaw);
    const enamel=side===1?0x467c86:0xa5503b;
    for(const cx of [-.56,.56]){
      piece('tyre',0x292f30,cx,.34,0,1,1,1);
      for(let i=0;i<6;i++)box(0xa7aca3,cx,.34,0,.64,.012,.012,i*Math.PI/6);
    }
    for(const [a,b,c,d] of [[-.56,.34,-.2,.75],[-.56,.34,0,.31],[0,.31,-.25,.89],[0,.31,.38,.74],[-.18,.64,.4,.84],[.56,.34,.31,1.03]])
      rod(enamel,a,b,c,d,0,.045);
    box(iron,-.24,.91,0,.26,.07,.17);
    box(iron,.31,1.04,0,.04,.04,.49);
    box(iron,.57,.81,0,.32,.24,.32);
    box(0x69716f,.57,.94,0,.35,.03,.35);
  }
  const geometries={
    box:new THREE.BoxGeometry(),drum:new THREE.CylinderGeometry(1,1,1,12),
    disc:new THREE.CylinderGeometry(1,1,1,12).rotateX(Math.PI/2),
    leaf:new THREE.IcosahedronGeometry(1,1),shoot:new THREE.IcosahedronGeometry(1,0),
    tyre:new THREE.TorusGeometry(.32,.028,5,24),
  };
  const material=new THREE.MeshLambertMaterial();
  for(const [kind,pieces] of batches){
    const mesh=new THREE.InstancedMesh(geometries[kind],material,pieces.length);
    pieces.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(color));
    });
    mesh.receiveShadow=true;
    root.add(mesh);
  }
  root.add(paving());
  return root;
}

// A single strip of stone setts over the sloping paving. Bake soft contact
// shading into the colours so nearby tree crowns stay out of the shadow pass.
function paving() {
  const vertices=[], colors=[], indices=[];
  const color=new THREE.Color();
  function point(x,z,brightness){
    const wx=x-1160;
    let shade=1;
    for(const [bx,bz] of beds){
      const r2=(wx-bx)**2+(z-7654-bz)**2;
      shade*=1-.53*Math.exp(-r2/2.7)-.11*Math.exp(-r2/10);
    }
    vertices.push(x,grade(wx)-22+.025,z);
    colors.push(...color.setHex(0xb4b2a5).multiplyScalar(brightness*shade).toArray());
  }
  for(let i=0;i<14;i++)for(let j=0;j<46;j++){
    const x=-10+i*.75, z=-11.5+j*.5;
    const n=vertices.length/3, tone=.93+.065*Math.sin(341*i+113*j+i*j);
    for(const [u,v] of [[0,0],[0,.5],[.75,.5],[.75,0]])point(x+u,z+v,tone*.73);
    for(const [u,v] of [[.015,.015],[.015,.485],[.735,.485],[.735,.015]])point(x+u,z+v,tone);
    for(let k=0;k<4;k++){
      const a=n+k,b=n+(k+1)%4;
      indices.push(a,b,b+4,a,b+4,a+4);
    }
    indices.push(n+4,n+5,n+6,n+4,n+6,n+7);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const floor=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true}));
  floor.receiveShadow=true;
  return floor;
}
