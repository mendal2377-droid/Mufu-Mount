import * as THREE from 'three';

// Fictional, hand-drawn storefronts. A single shared atlas keeps the shop
// names legible near the pavement without a texture per building.
const shops=[
  ['巷口书房','BOOKS','#24504c','#edc28a'],
  ['四季花店','FLOWERS','#7a463a','#efbb85'],
  ['江南茶室','TEA HOUSE','#304455','#efac66'],
  ['清晨面包','BAKERY','#995128','#ffd594'],
  ['梧桐咖啡','COFFEE','#5e3830','#f4bd80'],
  ['竹影文具','PAPER & INK','#456051','#ffe8b1']
];
let material;
function glass(){
  if(material) return material;
  const canvas=document.createElement('canvas');
  canvas.width=896; canvas.height=384*shops.length;
  const c=canvas.getContext('2d');
  const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args);};
  const oval=(color,x,y,a,b)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill();};
  let seed=135;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const [i,[zh,en,tint,light]] of shops.entries()){
    c.save(); c.translate(0,i*384);
    rect(tint,0,0,768,384);
    rect(light,5,6,758,2);rect(light,5,67,758,2);
    c.textAlign='center'; c.fillStyle='#ffedcd';
    c.font='bold 44px "Microsoft YaHei",sans-serif';
    c.fillText(zh.split('').join('  '),318,54);
    c.font='bold 20px Georgia,serif';c.fillText(en,568,46);
    const wash=c.createLinearGradient(0,77,0,376);
    wash.addColorStop(0,'#2c221f');wash.addColorStop(.52,light);wash.addColorStop(1,'#75533c');
    rect(wash,12,76,744,292);
    for(let k=0;k<4;k++){
      const left=23+k*184;
      rect('#392d25',left,129,160,169);
      for(let j=0;j<3;j++){
        const y=179+j*54;
        rect('#bd865c',left,y,160,5);
        for(let x=left+5;x<left+149;){
          const h=12+random()*31;
          if(i===0||i===5){
            const w=6+random()*12;
            rect(['#e4ad55','#fbe5b9','#b35337','#7d9e8d'][Math.floor(random()*4)],x,y-h,w,h);
            rect('#edd5ab',x,y-h+5,w,2);x+=w+2;
          }else if(i===1){
            rect('#ae6441',x,y-15,17,15);
            for(let f=0;f<6;f++) oval(f<4?'#527341':f===5?'#fab8ad':'#fff4cb',x+random()*22,y-20-random()*17,7,6);
            x+=31;
          }else if(i===3){
            oval('#e3a652',x+12,y-8,15,9);
            rect('#ffe5a7',x+10,y-16,3,7); x+=35;
          }else{
            rect(i===2?'#96aa8b':'#d59458',x,y-24,20,24);
            rect('#eee0b0',x+4,y-19,12,12);rect('#523b29',x-1,y-26,22,4);x+=29;
          }
        }
      }
      const x=left+76;
      rect('#38291f',x,73,3,40);
      oval(tint,x,117,25,11);oval('#fff0ad',x,123,20,5);
      const glow=c.createRadialGradient(x,125,4,x,125,95);
      glow.addColorStop(0,'rgba(255,230,150,.58)');glow.addColorStop(1,'rgba(255,184,96,0)');
      rect(glow,x-96,70,192,162);
    }
    rect('#603c2b',18,300,732,56);rect('#dfb480',18,295,732,6);
    rect('rgba(87,149,162,.24)',12,76,744,282);
    c.save();c.transform(1,0,-.52,1,100,0);
    for(const x of [140,174,534])rect('rgba(245,253,255,.14)',x,76,x===174?65:15,275);
    c.restore();
    for(let x=0;x<769;x+=192)rect('#243435',x-5,76,10,285);
    rect('#243435',0,136,768,6);
    // Keep fabric and the luminous transom on the same sheet as the glass.
    rect(tint,768,0,128,384);
    for(let j=0;j<8;j++)rect('#f5d8a8',772+j*16,0,i%2?7:2,280);
    rect('rgba(30,18,10,.28)',768,209,128,75);
    rect(light,768,261,128,6);
    rect('#ffe3a0',768,300,128,72);
    for(let j=0;j<8;j++)rect('#694b34',772+j*16,300,2,72);
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  material=new THREE.MeshBasicMaterial({map,color:0xdfdbca});
  return material;
}

export function displayGeometry(panels){
  const pos=[],uv=[];
  for(const {a,x,z,start,base,w,style,transom} of panels){
    function quad(low,high,front,back,left,right,bottom,top,inset=0){
      for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const u=start+inset+s*(w-2*inset), d=t?back:front;
        pos.push(a.x+x*u-z*d,base+(t?high:low),a.z+z*u+x*d);
        uv.push((s?right:left)/896,1-(style+(t?top:bottom)/384)/shops.length);
      }
    }
    if(transom){
      quad(2.68,2.99,.23,.23,771,893,368,304);
      continue;
    }
    quad(.14,3.37,.04,.04,4.608,763.392,380.16,3.84);
    const depth=style%2?1.28:.94;
    quad(2.50,2.76,depth,.09,771,893,206,6,.12);
    // Reverse the fabric for pedestrians beneath it without doubling the glass.
    quad(2.76,2.50,.09,depth,771,893,6,206,.12);
    quad(2.33,2.50,depth,depth,771,893,275,214,.12);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g;
}

export function displays(panels){
  const result=new THREE.Mesh(displayGeometry(panels),glass());
  result.name='Shop displays';
  return result;
}
