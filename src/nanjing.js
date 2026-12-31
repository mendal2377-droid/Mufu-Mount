import {decodeRelief} from './atlas-relief.js';
import * as THREE from 'three';
import {buildCityScene} from './city-scene.js';
import {planPose,projectPin} from './plan.js';
import {constrainToRoute} from './navigation.js';
import {setArrivalCamera,clearOrbitMotion} from './city-camera.js';
import {flightStep,landingPoint} from './kite.js';
import {createSkyDome} from './sky.js';
import {arrivalFlight} from './city-arrival.js';
import {createCityGame} from './city-game-view.js';
import {STAMPS,FACTS,rankFor,MUFU_PHOTOS_NEEDED} from './city-game.js';
import {loadLandmarkWorld} from './landmark-world.js';
import {createWorldLanterns} from './world-lanterns.js';
import {createWorldSeats} from './world-seats.js';
import {createWorldTraffic} from './world-traffic.js';
import {createWorldPeople} from './world-people.js';
import {createXuanwuBoats} from './xuanwu-boats.js';
import {createWorldBirds} from './world-birds.js';
import {createWorldCyclists} from './world-cyclists.js';
import {createJourneys} from './world-journeys.js';
import {createMusic} from './generative-music.js';
import {createWorldNav} from './world-nav.js';
import {createWorldTaxi} from './world-taxi.js';
import {createRadio} from './radio.js';
import {WORLDS} from './destinations.js';
import {groundView} from './instance-upload.js';
import {createArrivalCard,createQuietScreen} from './arrival-cards.js';
import {POSTCARDS,createPostcardMarkers,composePostcard,createAlbumStore,placeName,albumSheet} from './postcards.js';

// A separate illustrated atlas: its compressed map coordinates must never be
// confused with the photo-informed, unregistered Mufu reconstruction.
export async function createNanjing({entry,camera,orbit,controls,postfx,state,shared,baseScene,kite,keys,reset,loadWalk,onMufu,onWeather,toast,rain,snow,audio,soundButton}) {
  const {data,atlas}=entry;
  const roads=await fetch('/city/roads.json').then(r=>r.ok?r.json():null).catch(()=>null);
  const loader=new THREE.TextureLoader();
  const [foliage,meadow,tiles,brick,ochre,glass]=[
    loader.load('/city/art/foliage-gouache-v1.png'),loader.load('/city/art/meadow-gouache-v1.webp'),
    ...['tiles','brick','ochre','glass'].map(name=>loader.load(`/city/art/${name}-gouache-v1.webp`))];
  for(const t of [foliage,meadow,tiles,brick,ochre,glass]){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;}
  meadow.wrapS=meadow.wrapT=THREE.RepeatWrapping;
  for(const t of [tiles,brick,ochre,glass])t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;
  const bands=new THREE.DataTexture(new Uint8Array([90,122,154,184,211,237,255]),7,1,THREE.RedFormat);
  bands.minFilter=bands.magFilter=THREE.NearestFilter;bands.needsUpdate=true;
  const grain=document.createElement('canvas');grain.width=grain.height=128;
  const ctx=grain.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,128,128);
  let seed=1357;for(let i=0;i<1400;i++){seed=(seed*16807)%2147483647;const x=seed%128;seed=(seed*16807)%2147483647;
    ctx.fillStyle=i%3?'#e5e3d4':'#c8cfb9';ctx.fillRect(x,seed%128,1,i%5===0?3:1);}
  const paper=new THREE.CanvasTexture(grain);paper.wrapS=paper.wrapT=THREE.RepeatWrapping;paper.repeat.set(1,1);
  function inkMaterial(name,color){
    const leaves=/foliage/.test(name),land=/relief/.test(name),stone=/warm stone/.test(name),wood=/bark/.test(name);
    const architectural=/tiled roof|glazed roof/.test(name)?tiles:stone?brick:/ochre/.test(name)?ochre:/glass/.test(name)?glass:null;
    const mat=new THREE.MeshToonMaterial({color:new THREE.Color(...color).convertSRGBToLinear(),gradientMap:bands,
      map:leaves?foliage:land?meadow:architectural||paper,side:THREE.DoubleSide,alphaTest:leaves?.38:0});
    mat.name=name;
    mat.onBeforeCompile=s=>{
      s.uniforms.citySnow=shared.snow;s.uniforms.cityTime=shared.time;
      s.fragmentShader='uniform float citySnow;\n'+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.84),citySnow*.65);');
      if(architectural)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace(
        'diffuseColor *= sampledDiffuseColor;','diffuseColor *= mix(vec4(1.),sampledDiffuseColor,.45);'));
      if(land)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace(
        'diffuseColor *= sampledDiffuseColor;','diffuseColor *= mix(vec4(1.),sampledDiffuseColor,.48);'));
      if(stone||wood){
        s.vertexShader='varying vec3 citySurface;varying float cityUp;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ncitySurface=(modelMatrix*vec4(transformed,1.)).xyz;cityUp=abs(normal.y);');
        s.fragmentShader='varying vec3 citySurface;varying float cityUp;\n'+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec2 surface=citySurface.xz;
          surface.x+=step(.5,fract(surface.y/2.4))*.8;
          vec2 cell=surface/vec2(1.6,1.2),edge=abs(fract(cell)-.5);
          float mortar=smoothstep(.45,.49,max(edge.x,edge.y))*(1.-smoothstep(.15,.65,max(fwidth(cell.x),fwidth(cell.y))));
          float pigment=fract(sin(dot(floor(cell),vec2(43.1,29.7)))*45718.31);
          diffuseColor.rgb*=mix(1.,.87+pigment*.16-mortar*.14,${stone?'cityUp':'0.'});
          ${wood?'diffuseColor.rgb*=.87+.13*sin(citySurface.y*.8+sin(citySurface.x*13.+citySurface.z*17.)*2.);':''}`);
      }
      if(/foliage/.test(name)){
        s.vertexShader='uniform float cityTime;\n'+s.vertexShader;
        s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.x+=sin(position.z*.7+cityTime)*.14;');
      }
    };mat.customProgramCacheKey=()=>`city-ink-v2-${leaves?'leaves':land?'terrain':stone?'stone':wood?'wood':architectural?'architecture':'paper'}`;return mat;
  }
  const relief=decodeRelief(await entry.relief);
  const built=buildCityScene(data,shared,inkMaterial,{roads,relief}),{scene,places,routes,ground}=built;
  const cityDirection=new THREE.Vector3(),skyShared={...shared,uSunDir:{value:cityDirection},uPainted:{value:1},uBank:{value:0}};
  const sky=createSkyDome(scene,skyShared).dome;sky.scale.setScalar(5);
  const hemi=new THREE.HemisphereLight(0xcfe6ff,0x7d9456,2.2),sun=new THREE.DirectionalLight(0xffe7b8,2.0);
  scene.add(hemi,sun,sun.target);
  const cityRain=rain.clone(),citySnow=snow.clone();scene.add(cityRain,citySnow);
  const worlds={};
  let villageArrival=false;
  let world=null,worldBounds=null,lastSeatHint=-10,lastLanternHint=-30,worldSkip=false,lastWeather={};
  // The home page opens on Tiny Nanjing (the 'core' world) seen from the air, once it has loaded;
  // until then, and if it fails, the illustrated atlas stands in. Pins sit on their true positions.
  let home=null,homeLoad=null;
  const HOME_RADIUS=10500;           // pins further out stand at the edge, pointing the way
  function homePosition(p,w){
    const [olat,olon]=w.meta.origin_wgs84,[lon,lat]=p.coord;
    let x=(lon-olon)*111320*Math.cos(olat*Math.PI/180),y=(lat-olat)*110574;
    const d=Math.hypot(x,y),edge=d>HOME_RADIUS;
    if(edge){x*=HOME_RADIUS/d;y*=HOME_RADIUS/d;}
    return {position:[x,(w.ground(x,-y)??(edge?40:25))+30,-y],edge,km:Math.round(d/1000)};
  }
  function showHome(w){
    if(!state.overview||world||atlas.isOpen)return;
    home=w;w.overview=true;scene.remove(camera);w.scene.add(camera);postfx.setScene(w.scene);w.traveller.root.visible=false;
    for(const r of records){const h=homePosition(r.p,w);r.home=h.position;r.pin.classList.toggle('edge',h.edge);
      r.pin.querySelector('.city-label').dataset.km=h.edge?`${h.km} km`:'';}
    orbit.enableDamping=false;
    camera.position.set(-2200,1250,600);orbit.target.set(-400,0,-2600);
    camera.fov=38;camera.near=20;camera.far=120000;camera.updateProjectionMatrix();
    polar=orbit.maxPolarAngle;
    orbit.minDistance=250;orbit.maxDistance=14000;orbit.maxPolarAngle=1.35;orbit.update();orbit.enableDamping=true;updatePins();
  }
  let polar=Math.PI;
  function leaveHome(){if(!home)return;home.overview=false;home.scene.remove(camera);scene.add(camera);postfx.setScene(scene);orbit.maxPolarAngle=polar;
    for(const r of records){r.home=null;r.pin.classList.remove('edge');}home=null;}
  const music=audio?createMusic(audio):null;
  // The radio in the taxi, on the bike and in the boat (src/radio.js; design/TAXI-PLAN.md).
  const radio=audio?createRadio(audio):null;
  // The ways-to-explore strip: shown inside a Blender world, boat only where there is water.
  function showWays(){const nav=$('#ways');if(!nav)return;nav.hidden=!world;if(!world)return;
    nav.querySelector('[data-way="boat"]').hidden=!world.canBoat;
    const way=state.flying?'fly':world.vehicle;for(const b of nav.children)b.classList.toggle('active',b.dataset.way===way);}
  function exitWorld(){if(!world)return;
    $('#walk-camera').hidden=true;nearView=lastNearView=null;
    $('#ways').hidden=true;music?.stop();radio?.off();world.nav?.show(false);world.taxi?.show(false);world.stand();world.scene.remove(camera);world=null;scene.add(camera);postfx.setScene(scene);}
  function loadHome(){
    home3d=true;
    homeLoad||=(worlds.core||=loadLandmarkWorld('core',{shared,skyShared,bands,rain,snow}).catch(e=>{delete worlds.core;homeLoad=null;throw e;}));
    homeLoad.then(w=>{if(active&&home3d)showHome(w);}).catch(e=>console.warn('home city',e));
  }
  // An old load may finish after Back, or after a second visit to the same pin.
  let visit=0;
  const loading=document.createElement('dialog');
  loading.id='journey-load';
  loading.innerHTML='<strong></strong><p role="status"></p><button>Back to map</button> <button hidden>Retry</button>';
  document.body.append(loading);
  const [back,retry]=loading.querySelectorAll('button');
  back.onclick=()=>{home3d=false;api.showPlan();};
  loading.oncancel=e=>{e.preventDefault();back.click();};
  async function arrive(p,opts){
    const token=visit;
    loading.querySelector('strong').textContent=opts.spawn==='wutang'?'Wutang Square · 五塘广场':p.name+' · '+p.zh;
    const status=loading.querySelector('p');
    status.textContent=opts.walk?'Preparing the mountain paths…':'Preparing the streets…';
    retry.hidden=true;
    loading.showModal();
    try{
      if(opts.walk){
        await loadWalk();
        if(token!==visit)return;
        loading.close();
        onMufu(opts.destination);
      }else await enterWorld(p,opts,token);
    }catch(error){
      if(token!==visit)return;
      if(!loading.open)loading.showModal();
      console.warn('Arrival failed',error);
      status.textContent='This place could not load. Check your connection and try again.';
      retry.hidden=false;
      retry.onclick=()=>api.enter(p.id,opts);
    }
  }
  async function enterWorld(p,opts,token){
    const id=WORLDS[p.id].world;
    if(!worlds[id]){
      worlds[id]=loadLandmarkWorld(id,{shared,skyShared,bands,rain,snow,landing:opts.landing,landingId:opts.spawn ? null : p.id,entrySpawn:opts.spawn||WORLDS[p.id].spawn,onProgress:f=>{
        if(token===visit && f>0) loading.querySelector('p').textContent=f>=1?'Preparing the paths…':`Loading scenery · ${Math.floor(f*100)}%`;
      }}).catch(e=>{delete worlds[id];throw e;});}
    const w=await worlds[id];
    if(token!==visit||!active||state.overview||selected!==p)return;
    if(w.expand && (opts.spawn || w.landingId!==p.id)) await w.expand();
    if(w.stream && (!w.expand || w.expanded)){
      const feet=w.spawn(opts.spawn||WORLDS[p.id].spawn).feet;
      const scenery=w.stream.ensure(feet);
      w.nav?.prepareArrival(feet);
      w.preparePinTrees(feet);
      w.transit?.prepareArrival(feet);
      await scenery;
    }
    if(token!==visit||!active||state.overview||selected!==p)return;
    loading.close();
    exitWorld();world=w;scene.remove(camera);w.scene.add(camera);postfx.setScene(w.scene);
    const populate=()=>{
      if(world!==w)return;
      // Jinling Keepsakes in this world, hung once (the same progress as the atlas's lanterns).
      // Benches at the places a visitor stops to look (src/world-seats.js), placed once.
      if(w.benches===undefined)w.benches=createWorldSeats({world:w});
      // Postcard views (src/postcards.js): their markers, placed once a world. A view's look point is
      // its spawn's own (up the stair, up at a pagoda); the walking spawn levels it to eye height.
      if(w.postcards===undefined)w.postcards=createPostcardMarkers({world:w,scene:w.scene,spawnOf:spec=>{const s=w.spawn(spec),raw=typeof spec==='string'?w.meta.spawns[spec]:null;
        return {feet:s.feet,look:raw?raw.look:[spec.look[0],s.feet[1]+4,spec.look[1]]};}});
      // Cars and e-bikes on the roads (src/world-traffic.js), loaded once; null where a world has no streets.json.
      if(w.traffic===undefined){w.traffic=null;createWorldTraffic({world:w,lightsOn:()=>shared.night.value*1.2+shared.sunset.value*.5}).then(tr=>{w.traffic=tr;});}
      // People on the footways, pedestrian streets and lake paths (src/world-people.js).
      if(w.people===undefined){w.people=null;createWorldPeople({world:w,lite:shared.lite}).then(p=>{w.people=p;});}
      // Boats out on Xuanwu Lake (src/xuanwu-boats.js); null in a world without it.
      if(w.boats===undefined)w.boats=w.id==='core'?createXuanwuBoats({world:w}):null;
      // Birds: in the trees and on the ground round the walker, and Xuanwu Lake's winter flocks (src/world-birds.js).
      // Cyclists on the leisure cycleways (src/world-cyclists.js): the riverside, Purple Mountain's greenway.
      if(w.cyclists===undefined){w.cyclists=null;createWorldCyclists({world:w}).then(c=>{w.cyclists=c;});}
      if(w.birds===undefined)w.birds=w.id==='core'?createWorldBirds({world:w,season:shared.season}):null;
      if(w.keepsakes===undefined)w.keepsakes=createWorldLanterns({world:w,game,camera,onPick:(id,index,r)=>gameView.present(id,index,r)});
      // Journeys (src/world-journeys.js): real trips to make here, ticked off in the menu.
      if(w.journeys===undefined)w.journeys=createJourneys(w.id,storage);
      // The map, its routes and the taxis (src/world-nav.js, src/world-taxi.js): where there are streets.
      if(w.nav===undefined){w.nav=null;createWorldNav({world:w,toast}).then(n=>{w.nav=n;if(n){n.openMap=()=>api.openMap();if(world===w)n.show(true);}
        if(n)createWorldTaxi({world:w,nav:n,toast,storage}).then(t=>{w.taxi=t;}).catch(e=>console.warn('Taxis did not load',e));}).catch(e=>console.warn('The map did not load',e));}
      else w.nav?.show(true);
      $('#city-journeys-open').hidden=!w.journeys;
    };
    if(w.expand && !w.expanded){
      $('#city-journeys-open').hidden=true;
      w.expand().then(populate).catch(e=>{
        console.warn('City extension',e);
        if(world===w)toast('Only nearby streets loaded. Reopen this pin to retry.');
      });
    }else populate();
    w.setVehicle('walk');showWays();
    // Flight bounds: the map's own extent (skyline_clip, three.js x and z) where it has one, else
    // every walk grid (single-grid fields x0/nx are gone: they left the paraglider at NaN).
    const clip=w.meta.skyline_clip,grids=w.meta.walk.grids||[{...w.meta.walk,cell:w.meta.walk.cell}];
    worldBounds=clip?new THREE.Box3(new THREE.Vector3(clip[0]-150,-60,clip[2]-150),new THREE.Vector3(clip[1]+150,700,clip[3]+150))
      :new THREE.Box3(new THREE.Vector3(Math.min(...grids.map(g=>g.x0))-150,-60,Math.min(...grids.map(g=>-(g.y0+g.ny*(g.cell||w.meta.walk.cell))))-150),
        new THREE.Vector3(Math.max(...grids.map(g=>g.x0+g.nx*(g.cell||w.meta.walk.cell)))+150,700,Math.max(...grids.map(g=>-g.y0))+150));
    const s=w.spawn(opts.spawn||WORLDS[p.id].spawn);
    villageArrival=opts.spawn==='wutang';
    if(villageArrival)s.look=[-1168,s.position[1],-7655];
    setArrivalCamera(camera,s.position,s.look);camera.near=.1;camera.updateProjectionMatrix();
    // The local city landing is already walkable. A high descent here would
    // show distant streets that are still streaming and cost another 15 s.
    titleCard.hide();quiet.wake();
    $('#walk-camera').hidden=false;
    try{storage?.setItem('nanjing-last-place',p.id);}catch{}
    if(opts.drop && !w.expand && !matchMedia('(prefers-reduced-motion: reduce)').matches){w.startGlide(s);toast(`${p.name} ${p.zh} · gliding in · any key to land`);}
    else{w.placeAt(s);titleCard.show(villageArrival ? {id:'wutang',name:'Wutang Square',zh:'五塘广场'} : p,w.body);walkHint();}
  }
  const bounds=new THREE.Box3().setFromPoints(built.rings.flat().map(p=>new THREE.Vector3(...p))).expandByScalar(500);
  const $=s=>document.querySelector(s),records=[];
  const storage=(()=>{try{return window.localStorage;}catch{return null;}})();
  const gameView=createCityGame({scene,places,routes,ground,camera,shared,toast,storage,onChange:()=>refreshPins()});
  // One map to every place (src/atlas-map.js; design/NAVIGATOR-PLAN.md): the home page opens on it, and in
  // the city N, G, M, the pin button and the minimap open it. Where the visitor is counts only in the
  // core city, the map's own frame.
  let home3d=false;
  Object.assign(entry.actions,{toast,view3d:loadHome,
    ctx:()=>{const inCity=!!world&&world.id==='core'&&!state.overview;
      return {world:world?.id==='core'?world:home,inCity,body:inCity?world.body:null,heading:inCity?world.heading:0,route:inCity?world.nav?.route:null,clear:()=>world?.nav?.clear()};},
    go:(id,landing)=>api.enter(id,{drop:true,landing}),
    // To a station: its nearest entrance in the world (the station's map point lies inside a block).
    lead:(x,z,label,car,station)=>{if(station&&world?.transit){const b=world.body,e=world.transit.entrances.filter(q=>q.stop.name===station)
        .sort((p,q)=>Math.hypot(p.spot[0]-b.x,p.spot[1]-b.z)-Math.hypot(q.spot[0]-b.x,q.spot[1]-b.z))[0];if(e){x=e.spot[0];z=e.spot[1];}}
      return world?.nav?.setWaypoint(x,z,{label,...(car===false?{car:false}:{})})||null;}});
  const game=gameView.game;
  let arrival=null,currentRoute=0,lastNearest=-1,userWeather=false;
  // Arrivals and the quiet screen (design/EXPERIENCE-DESIGN.md, piece 1).
  const titleCard=createArrivalCard(),quiet=createQuietScreen();
  // Postcards and the album (src/postcards.js; design/EXPERIENCE-DESIGN.md, piece 3).
  const albumStore=createAlbumStore();let keptIds=new Set(),nearView=null,lastNearView=null;
  albumStore.list().then(cs=>{keptIds=new Set(cs.filter(c=>!c.snap).map(c=>c.id));}).catch(()=>{});
  async function takePostcard(){
    if(!world||!active||world.gliding)return null;
    const v=nearView,cam=camera,saved={p:cam.position.clone(),q:cam.quaternion.clone()},tr=world.traveller?.root;
    // Framed as the view was meant: from its spot at eye height, looking at its landmark; the visitor
    // and the markers stay out of the picture.
    // The framing: the view's own direction (its spawn's; the export keeps only the direction, the
    // look point level 30 m ahead), tilted up a little as a photographer on a plaza lifts the camera,
    // so the horizon sits low and the landmark fills the upper part; a lens of 50 degrees, longer
    // than the walking camera's wide 68 (at 68 the stair's view was mostly steps).
    const fov=cam.fov;
    if(v){const ex=v.feet[0],ey=v.feet[1]+1.65,ez=v.feet[2],dx=v.look[0]-ex,dz=v.look[2]-ez,dl=Math.hypot(dx,dz)||1,tilt=Math.tan((v.pc.pitch??5)*Math.PI/180)*30;
      cam.position.set(ex,ey,ez);cam.lookAt(ex+dx/dl*30,ey+tilt,ez+dz/dl*30);cam.fov=50;cam.updateProjectionMatrix();cam.updateMatrixWorld();}
    const trVis=tr?.visible;if(tr)tr.visible=false;
    for(const x of world.postcards?.views||[])x.sprite.visible=false;
    // As a photographer waits for a clear moment: no walker within 14 m of the lens (the next frame's
    // update brings them back).
    if(world.people){world.people.clear=14;world.people.update(lastFrameT,lastWeather?.hour??12,cam.position,world.body,null);world.people.clear=0;}
    postfx.render();
    const place=places.find(p=>p.id===(v?v.pc.place:selected?.id))||selected;
    const title=v?v.pc.title:`A moment in ${placeName(place)}`;
    const card=composePostcard(postfx.composer.renderer.domElement,{title,place:placeName(place),zh:place?.zh,season:state.season,hour:state.hour});
    cam.position.copy(saved.p);cam.quaternion.copy(saved.q);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();if(tr)tr.visible=trVis;
    const flash=$('#shutter');if(flash){flash.classList.remove('flash');void flash.offsetWidth;flash.classList.add('flash');}
    audio?.chime?.();
    const image=await new Promise(r=>card.toBlob(r,'image/jpeg',.86));
    const rec={id:v?v.pc.id:`snap-${Date.now()}`,snap:!v,place:place?.id,title,taken:Date.now(),season:state.season,hour:state.hour,image};
    if(!image){toast('The picture could not be created. Please try again.');return;}
    if(!await albumStore.put(rec)){
      if(v)keptIds.add(v.pc.id);
      api.album();
      const notice=$('#album-temporary');
      notice.hidden=false;
      const link=notice.querySelector('a');
      if(link.href)URL.revokeObjectURL(link.href);
      link.href=URL.createObjectURL(image);
      link.download='nanjing-'+rec.id+'.jpg';
      return rec;
    }
    if(v){keptIds.add(v.pc.id);toast(`Postcard kept · ${title} · ${keptIds.size} of ${POSTCARDS.length} views · B album`);}
    else toast(`Snapshot kept · B album${keptIds.size<POSTCARDS.length?' · the floating cards mark postcard views':''}`);
    if($('#album')?.open)renderAlbum();
    return rec;
  }
  let albumURLs=[];
  async function renderAlbum(){
    const grid=$('#album-grid');if(!grid)return;
    for(const u of albumURLs)URL.revokeObjectURL(u);albumURLs=[];
    const cards=await albumStore.list(),byId=new Map(cards.map(c=>[c.id,c])),url=b=>{const u=URL.createObjectURL(b);albumURLs.push(u);return u;};
    const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
    const fig=(c,pc)=>c?`<figure role="listitem" data-id="${esc(c.id)}"><img alt="${esc(c.title)}" src="${url(c.image)}"><figcaption>${esc(c.title)}<small>${esc(placeName(places.find(p=>p.id===c.place)))}</small></figcaption></figure>`
      :`<figure role="listitem" class="empty"><span>${esc(pc.title)}</span><small>${esc(placeName(places.find(p=>p.id===pc.place)))}</small></figure>`;
    const snaps=cards.filter(c=>c.snap).sort((a,b)=>b.taken-a.taken);
    grid.innerHTML=POSTCARDS.map(pc=>fig(byId.get(pc.id),pc)).join('')+(snaps.length?`<h3>Snapshots</h3>`+snaps.map(c=>fig(c)).join(''):'');
    $('#album-count').textContent=String(POSTCARDS.filter(pc=>byId.has(pc.id)).length);
    $('#album-total').textContent=`/ ${POSTCARDS.length} views`;
    grid.querySelectorAll('figure[data-id]').forEach(f=>{f.onclick=()=>{const c=byId.get(f.dataset.id);const v=$('#album-view');
      $('#album-view-img').src=f.querySelector('img').src;$('#album-view-save').href=f.querySelector('img').src;$('#album-view-save').download=`nanjing-${c.id}.jpg`;v.hidden=false;};});
  }
  // The controls, said on landing for the first three arrivals in this browser; after that the
  // title card speaks for the place and the help (?) holds the keys.
  function walkHint(){let n=0;try{n=+(localStorage.getItem('mufu-walk-hints')||0);localStorage.setItem('mufu-walk-hints',String(n+1));}catch{}
    if(n<3)toast(matchMedia('(pointer: coarse)').matches?'Hold ▲ to walk · drag to look · tap the map to return':'Hold W to walk · drag to look · N for the map');}
  // Routes now include the streets between landmarks, so a walker can pass from
  // one corridor to another where they meet. Boxes keep the per-frame test cheap.
  const boxes=routes.map(r=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of r.points){a=Math.min(a,q[0]);c=Math.max(c,q[0]);b=Math.min(b,q[2]);d=Math.max(d,q[2]);}
    const pad=r.width;return {x0:a-pad,z0:b-pad,x1:c+pad,z1:d+pad};});
  function stepNetwork(point,current){
    let best=null;
    for(let i=0;i<routes.length;i++){
      const b=boxes[i];if(point[0]<b.x0||point[0]>b.x1||point[2]<b.z0||point[2]>b.z1)continue;
      const c=constrainToRoute(point,routes[i]);
      const moved=Math.hypot(c.position[0]-point[0],c.position[2]-point[2]);
      // A corridor on a different level (a bridge deck over a road) is not a neighbour.
      if(Math.abs(c.near.position[1]-(point[1]-2.05))>5)continue;
      const score=moved-(i===current?.2:0);
      if(!best||score<best.score)best={score,route:i,position:c.position};
    }
    return best||{route:current,position:constrainToRoute(point,routes[current]).position};
  }
  function nearestPlace(position,radius=150){
    let best=null;
    for(const p of places){if(p.id==='mufu')continue;
      const d=Math.hypot(p.position[0]-position.x,p.position[2]-position.z);
      if(d<radius&&(!best||d<best.d))best={p,d};}
    return best?.p||null;
  }
  let active=false,scope='central',selected=places.find(p=>p.id==='qinhuai'),lastFootstep=0;
  const GROUPS=[['hills','山 <small>Hills</small>'],['water','水 <small>Waters</small>'],['city','城 <small>City</small>'],['heritage','古 <small>Heritage</small>']];
  const groupOf=p=>['mount','springs'].includes(p.kind)?'hills':['lake','truss','cable','eye'].includes(p.kind)?'water'
    :['temple','pagoda','mausoleum','tomb','domes'].includes(p.kind)?'heritage':'city';
  const icons={mount:'△',oldtown:'⌂',truss:'≋',cable:'≋',eye:'∞',lake:'≈',domes:'◉',tower:'♜',pagoda:'♜',temple:'♜',mausoleum:'▤',wall:'▥',skyline:'▥',tomb:'◇',palace:'⌂',springs:'♧'};
  for(const p of places){
    const pin=document.createElement('button');pin.className='city-pin';pin.dataset.city=p.id;
    pin.innerHTML=`<span class="city-label">${p.name}<small>${p.zh}</small></span><span class="city-dot">${icons[p.kind]||'◇'}</span>`;
    pin.title=`Explore ${p.name}`;pin.setAttribute('aria-label',pin.title);pin.onclick=()=>api.enter(p.id,{drop:true});
    $('#city-pins').append(pin);records.push({p,pin});
    const link=document.createElement('button');link.className='place-card';link.dataset.group=groupOf(p);
    link.innerHTML=`<b>${p.name}</b><small>${p.zh}${WORLDS[p.id]?' <i title="Walk-in 3D world">✦</i>':''}</small>`;
    link.dataset.city=p.id;link.onclick=()=>api.enter(p.id,{drop:true});$('#city-destinations').append(link);
  }
  // The landmark list on the home page: four short tabs instead of one long list.
  {const tabs=$('#city-tabs'),show=g=>{for(const b of tabs.children)b.setAttribute('aria-selected',b.dataset.group===g);
      for(const c of $('#city-destinations').children)c.hidden=c.dataset.group!==g;};
    for(const [g,label] of GROUPS){const b=document.createElement('button');b.role='tab';b.dataset.group=g;b.innerHTML=label;b.onclick=()=>show(g);tabs.append(b);}
    show(GROUPS[0][0]);}
  function refreshPins(){
    for(const {p,pin} of records){
      const sealed=game.stamped(p.id);
      pin.classList.toggle('sealed',sealed);
      const lamps=p.id==='mufu'?`${Math.min(game.mufuPhotos,MUFU_PHOTOS_NEEDED)}/${MUFU_PHOTOS_NEEDED} photographs`:`${game.count(p.id)}/3 lanterns`;
      pin.title=`Explore ${p.name} · ${sealed?'seal earned':lamps}`;pin.setAttribute('aria-label',pin.title);
    }
    const total=`${game.stampCount()}/${STAMPS.length}`;
    const chip=$('#plan-seals');if(chip)chip.textContent=total;
    const passport=$('#city-passport');if(passport?.open)renderPassport();
    gameView.refresh();
  }
  function flying(value){state.flying=value;kite.bird.visible=value;document.body.classList.toggle('flying',value);
    $('#kite-toggle').setAttribute('aria-pressed',String(value));$('#kite-toggle').title=value?'Land on nearest path · K':'Fly bird kite · K';
    $('#kite-toggle').setAttribute('aria-label',value?'Land on nearest path (K)':'Launch bird kite (K)');$('#flight-touch').hidden=!value;keys.clear();}
  function useScene(){
    if(!active){reset();active=true;scene.add(camera);postfx.setScene(scene);document.body.classList.add('city-mode');
      $('.brand span').innerHTML='Nanjing <small>山水金陵 · An illustrated journey</small>';$('.brand').setAttribute('aria-label','Nanjing map');}
    $('#plan-home').hidden=true;$('#welcome').hidden=true;$('#hud').hidden=true;$('#resume').hidden=true;
    controls.unlock();$('#info').close();$('#city-menu').close();keys.clear();
  }
  function frameMap(){
    if(!active||!state.overview)return;
    orbit.enableDamping=false;orbit.update();
    const points=places.map(p=>p.position);
    const pose=planPose(points,camera.aspect);camera.position.copy(pose.position);orbit.target.copy(pose.target);
    camera.fov=40;camera.near=30;camera.far=100000;camera.lookAt(orbit.target);camera.updateProjectionMatrix();
    orbit.minDistance=180;orbit.maxDistance=7000;orbit.update();orbit.enableDamping=true;updatePins();
  }
  function updatePins(){camera.updateMatrixWorld();let prior=[];
    records.forEach(({p,pin,home:h})=>{const a=projectPin(home&&h?h:p.position,camera,innerWidth,innerHeight);
      pin.hidden=!a.visible;pin.style.left=`${a.x}px`;pin.style.top=`${a.y}px`;
      pin.classList.toggle('compact',prior.some(b=>Math.abs(b.x-a.x)<100&&Math.abs(b.y-a.y)<66));if(a.visible)prior.push(a);});}
  const boats=[];
  // Ships follow sampled public Yangtze centerlines rather than crossing land.
  built.riverLines.filter(r=>r.name==='长江'&&r.points.length>2).slice(0,8).forEach((r,i)=>{
    const boat=new THREE.Group();const hull=new THREE.Mesh(new THREE.BoxGeometry(10,1.6,3),new THREE.MeshToonMaterial({color:0x425b59,gradientMap:bands}));
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(2,2,2.6),new THREE.MeshToonMaterial({color:0xece3c5,gradientMap:bands}));cabin.position.set(-2,1.5,0);boat.add(hull,cabin);
    scene.add(boat);boats.push({boat,line:new THREE.CatmullRomCurve3(r.points.map(p=>new THREE.Vector3(p[0],2.1,p[2]))),offset:i*.13});});
  // Switching places must not mean leaving the scene, finding the atlas and
  // re-entering a pin. This lists every destination, nearest first, from inside
  // the walk; one click drops in on that place's road.
  // Boats that drift along a composed view's water (the Qinhuai's gold-roofed pleasure boats).
  function pleasureBoat(){
    const boat=new THREE.Group(),skin=(c,e=0)=>new THREE.MeshToonMaterial({color:c,gradientMap:bands,emissive:e});
    const hull=new THREE.Mesh(new THREE.BoxGeometry(9.5,1.2,2.8),skin(0x8c2a1c)),cabin=new THREE.Mesh(new THREE.BoxGeometry(6.6,1.7,2.3),skin(0xf3d99a,0x6b4a10));
    const roofM=new THREE.Mesh(new THREE.BoxGeometry(8.2,.28,3.4),skin(0xe0a81e,0x5a3c00)),trim=new THREE.Mesh(new THREE.BoxGeometry(8.4,.14,.16),skin(0xffe08a,0xcc9a30));
    hull.position.y=.6;cabin.position.y=2.05;roofM.position.y=3.05;trim.position.set(0,3.25,1.7);
    const trim2=trim.clone();trim2.position.z=-1.7;boat.add(hull,cabin,roofM,trim,trim2);return boat;
  }
  for(const p of places){
    if(!p.boats)continue;
    const line=new THREE.CatmullRomCurve3(p.boats.path.map(q=>new THREE.Vector3(...q))),length=line.getLength();
    for(let i=0;i<p.boats.count;i++){const boat=pleasureBoat();scene.add(boat);boats.push({boat,line,offset:i/p.boats.count,rate:2.0/length,lift:.05});}
  }
  function renderPlaces(){
    const grid=$('#places-grid');if(!grid)return;
    const here=selected?.id,pos=camera.position;
    const rows=places.map(p=>({p,d:Math.hypot(p.position[0]-pos.x,p.position[2]-pos.z)})).sort((a,b)=>(a.p.id===here?-1:b.p.id===here?1:a.d-b.d));
    grid.innerHTML='';
    for(const {p,d} of rows){
      const card=document.createElement('button');card.type='button';card.setAttribute('role','listitem');card.dataset.id=p.id;card.dataset.seal=p.zh.slice(0,1);
      card.className='place-card'+(p.id===here?' here':'')+(game.stamped(p.id)?' sealed':'');
      const lamps=p.id==='mufu'?'<span>in the city · the morning walk is in the menu</span>':`<span class="lamps">${[0,1,2].map(i=>`<i class="${game.has(p.id,i)?'on':''}"></i>`).join('')}</span>`;
      const dist=p.id===here?'you are here':p.id==='mufu'?'':d<1000?`${Math.round(d/10)*10} m`:`${(d/1000).toFixed(1)} km`;
      card.innerHTML=`<b>${p.name}</b><small>${p.zh}</small><span class="where">${lamps}<span>${dist}</span></span>`;
      card.onclick=()=>{$('#city-places').close();api.enter(p.id,{drop:true});};
      grid.append(card);
    }
  }
  const walkable=()=>places.filter(p=>p.id!=='mufu');
  function renderJourneys(){
    const grid=$('#journeys-grid'),jn=world?.journeys;if(!grid||!jn)return;
    $('#journeys-count').textContent=String(jn.count());$('#journeys-total').textContent=`/ ${jn.list.length} made`;
    grid.innerHTML='';
    for(const j of jn.view()){
      const card=document.createElement('div');card.className='journey-card'+(j.finished?' made':'');card.setAttribute('role','listitem');card.dataset.id=j.id;
      const h=document.createElement('b');h.textContent=j.en;const zh=document.createElement('small');zh.textContent=j.zh;h.append(' ',zh);
      const about=document.createElement('p');about.textContent=j.about;
      const ol=document.createElement(j.ordered?'ol':'ul');
      for(const s of j.steps){const li=document.createElement('li');li.textContent=s.en;if(s.done)li.className='done';ol.append(li);}
      card.append(h,about,ol);
      if(j.id==='wutang'){
        const start=document.createElement('button');
        start.textContent='Start at Wutang Square · 五塘广场';
        start.onclick=()=>{api.journeys(false);api.enter('mufu',{spawn:'wutang'});};
        card.append(start);
      }
      grid.append(card);}
  }
  function renderPassport(){
    const grid=$('#passport-grid');if(!grid)return;
    const rank=game.rank();
    $('#passport-rank').textContent=`${rank.en} · ${rank.zh}${rank.next?` — ${rank.toNext} more seal${rank.toNext>1?'s':''} to ${rank.next.en}`:''}`;
    $('#passport-seals').textContent=String(game.stampCount());
    grid.innerHTML='';
    for(const id of STAMPS){
      const p=places.find(q=>q.id===id);if(!p)continue;
      const card=document.createElement('button');card.type='button';card.className='stamp-card'+(game.stamped(id)?' sealed':'');card.dataset.id=id;
      card.dataset.seal=p.zh.slice(0,1);card.setAttribute('role','listitem');
      const lamps=id==='mufu'?'':`<span class="lamps">${[0,1,2].map(i=>`<i class="${game.has(id,i)?'on':''}"></i>`).join('')}</span>`;
      const note=id==='mufu'?`<small>${Math.min(game.mufuPhotos,MUFU_PHOTOS_NEEDED)}/${MUFU_PHOTOS_NEEDED} morning photographs found</small>`:'';
      card.innerHTML=`<b>${p.name}</b><small>${p.zh}</small>${lamps}${note}`;
      const facts=document.createElement('ul');facts.className='stamp-facts';facts.hidden=true;
      FACTS[id].forEach((f,i)=>{const li=document.createElement('li');const known=id==='mufu'?game.stamped(id):game.has(id,i);
        if(known){li.textContent=f.t;const a=document.createElement('a');a.href=f.src;a.target='_blank';a.rel='noopener';a.textContent='source ↗';a.onclick=e=>e.stopPropagation();li.append(a);}
        else{li.className='locked';li.textContent=id==='mufu'?'Found on the morning walk.':'A lantern on this landmark’s approach tells this one.';}
        facts.append(li);});
      card.append(facts);
      card.onclick=()=>{facts.hidden=!facts.hidden;};
      const go=document.createElement('a');go.href='#';go.className='go';go.textContent=id==='mufu'?'Open the morning walk →':'Walk there →';go.style.cssText='display:inline-block;margin-top:8px;font-size:11px;color:#ffcb7d;text-decoration:none;';
      go.onclick=e=>{e.preventDefault();e.stopPropagation();$('#city-passport').close();api.enter(id,id==='mufu'?{walk:true}:{drop:true});};
      card.append(go);
      grid.append(card);
    }
    const run=game.run,course=gameView.course;
    $('#passport-run-best').textContent=run.best?`Best ${run.best.toFixed(1)} s${run.medal?' · '+run.medal:''} · ${run.runs} run${run.runs>1?'s':''}`:`${course.rings.length} rings · about ${Math.round(course.length/34)} s at cruising speed`;
  }
  let lastWay='';
  // The metro map at an entrance: every line calling here, its stations in order; pick one to ride.
  function openMetro(near){const dlg=$('#metro-map');if(!dlg)return;
    const here=world.transit.entrances.filter(e=>e.stop.osm===near.stop.osm);
    $('#metro-here').textContent=`${near.stop.en||near.stop.name} · ${near.stop.name}`;
    const box=$('#metro-lines');box.replaceChildren();
    for(const e of here){const sec=document.createElement('section');sec.style.setProperty('--line',e.line.colour);
      sec.innerHTML=`<h3><i></i>${e.line.en}</h3>`;const ol=document.createElement('ol');
      for(const st of e.line.stops){const li=document.createElement('li'),b=document.createElement('button');b.type='button';
        // Shangyuanmen (上元门) stands at the foot of Mufu Mountain, merged into the city. Stations
        // past every walk grid are seen from the train only.
        const to=world.transit.entrances.find(x=>x.line===e.line&&x.stop===st),mufu=MUFU_STATIONS.includes(st.name);
        const onFoot=to&&world.ground(to.spot[0],to.spot[1])!==null;
        b.innerHTML=`${st.en||st.name}<small>${st.name}${mufu?' · for Mufu Mountain':onFoot?'':' · beyond the walkable city'}</small>`;
        b.disabled=st===e.stop||!onFoot;
        b.onclick=()=>{dlg.close();rideMetro(e,st,mufu);};li.append(b);ol.append(li);}
      sec.append(ol);box.append(sec);}
    dlg.showModal();}
  // The bus chooser (the owner asked to choose the line, and where to get off). At a stop: the lines
  // calling on this side, each with where it is heading and the next bus; then that line's stops
  // ahead. On board: where to get off, the next stop first.
  const busMin=t=>Number.isFinite(t)?(t<60?'under a minute':`about ${Math.round(t/60)} min`):'';
  function busList(title,items){const dlg=$('#bus-pick');$('#bus-here').textContent=title;
    const box=$('#bus-lines');box.replaceChildren();
    for(const [label,note,go] of items){const b=document.createElement('button');b.type='button';
      b.innerHTML=`<span>${label}</span><small>${note}</small>`;b.onclick=()=>{dlg.close();go();};box.append(b);}
    if(!dlg.open)dlg.showModal();}
  const stopName=st=>`${st.en} · ${st.name}`;
  function openBusPick(near){if(!$('#bus-pick'))return;
    const board=picked=>api.interactWith({...near,picked});
    const lines=world.transit.linesAt(near.stop).map(o=>[`${o.line.en} → ${o.end.en}`,busMin(o.eta),()=>{
      const ahead=world.transit.stopsAhead(o.line,o.run,near.stop);
      busList(`${o.line.en} → ${o.end.en} · Where to get off?`,[['Decide on the bus','F on board',()=>board({line:o.line,run:o.run})],
        ...ahead.map(a=>[stopName(a.stop),busMin(a.seconds),()=>board({line:o.line,run:o.run,dest:a.stop})])]);}]);
    if(lines.length>1)lines.push(['Whichever comes first','',()=>board({line:null})]);
    busList(stopName(near.stop),lines);}
  const busOff=stop=>{camera.rotation.set(-.12,world.heading+Math.PI,0,'YXZ');toast(`Off at ${stopName(stop)} · W walk · A D turn`);};
  function openRidePick(){const ahead=world.transit.stopsAhead();if(!ahead.length||!$('#bus-pick'))return false;
    busList('Where to get off?',ahead.map((a,n)=>[(n?'':'Next stop: ')+stopName(a.stop),busMin(a.seconds),
      ()=>{if(n)world.rideTo(a.stop,busOff);else world.getOffBus(busOff);toast(n?`Getting off at ${a.stop.en}`:'Getting off at the next stop');}]));
    return true;}
  const MUFU_STATIONS=['上元门'];
  function rideMetro(e,to,mufu=false){const s=world.rideMetro(e.line,e.stop,to,{
      onStation:(st,last)=>toast(last?(mufu?`Arriving · ${st.en} ${st.name} · Mufu Mountain is above the station`:`Arriving · ${st.en} ${st.name}`):`${st.en} ${st.name}`),
      arrive:x=>{camera.rotation.set(-.12,world.heading+Math.PI,0,'YXZ');
        // Mufu Mountain is merged into the city: off at Shangyuanmen, walk up onto it.
        toast(mufu?`${x.stop.en} · Mufu Mountain · the promenade and the hike start just north · W walk · A D turn`:`${x.stop.en} ${x.stop.name} · ${x.line.en} · W walk · A D turn`);}});
    if(s)toast(world.view==='first'?`${e.line.en} · to ${to.en} · V to see the line from above`:`${e.line.en} · to ${to.en} · underground, seen from above · V to ride in the carriage`);}
  const viewDir={x:0,z:0};
  let lastFrameT=0;
  function frameWorld(dt,t,weather){
    lastFrameT=t;
    lastWeather=weather;
    const way=state.flying?'fly':world.vehicle;if(way!==lastWay){lastWay=way;showWays();}
    if(music?.playing&&!world.seated&&!world.riding)music.stop();
    music?.update();
    if(world.gliding&&(keys.size>0||worldSkip)){
      world.endGlide();titleCard.show(selected,world.body);walkHint();
    }
    worldSkip=false;
    const wasGliding=world.gliding;
    world.frame(dt,t,weather,cityDirection,camera);
    // Cars and walkers drawn only in or near the camera's view (src/instance-upload.js inView).
    const view=groundView(camera,viewDir);
    world.traffic?.update(t,weather.hour??12,camera.position,view,shared.cityRange.value && camera.position.y<100 ? 185 : undefined);
    world.people?.update(t,weather.hour??12,camera.position,world.body,view);
    world.boats?.update(t,weather.hour??12,camera.position);
    world.birds?.update(t,weather.hour??12,camera.position);
    world.cyclists?.update(t,weather.hour??12,camera.position);
    world.nav?.update(t,camera);
    world.taxi?.update(t,dt,weather.hour??12);
    // The radio plays in the taxi, on the bike and in the boat; on foot it goes off.
    if(radio?.station&&world.vehicle==='walk')radio.off();
    radio?.update();
    if(wasGliding&&!world.gliding){
      // Touchdown: level the chase camera behind the traveller, looking where they ran out.
      camera.rotation.set(-.12,world.heading+Math.PI,0,'YXZ');
      titleCard.show(selected,world.body);walkHint();}
    // Gliding in and flying are not travelling: an ordered journey starts again (src/world-journeys.js).
    if(world.gliding){world.journeys?.interrupt();world.placeCamera(camera,dt);state.moving=false;return false;}
    if(state.flying){world.journeys?.interrupt();state.moving=world.fly(camera,keys,dt,worldBounds);world.placeCamera(camera,dt);return false;}
    // A and D turn; with the mouse held or captured to look, they step sideways (src/landmark-world.js walk).
    state.moving=world.walk(camera,keys,dt,!!(state.dragging||controls?.isLocked));
    world.placeCamera(camera,dt);
    // The arrival card fades as the visitor walks on; the screen goes quiet while they keep walking
    // (src/arrival-cards.js). Not over an open map or dialog.
    titleCard.update(dt,world.body);
    // Postcard views: the one within reach, said once as the visitor comes to it.
    nearView=world.postcards?.update(t,world.body,keptIds)||null;
    if(nearView&&nearView!==lastNearView)toast(`Camera · P · a postcard: ${nearView.pc.title}${keptIds.has(nearView.pc.id)?' (kept; P again to retake)':''}`);
    lastNearView=nearView;
    quiet.update(dt,state.moving||Math.abs(world.vspeed||0)>.5,!document.querySelector('dialog[open]'));
    // Keepsake lanterns: found by walking or riding the bike into them, not from a bus, train or boat.
    const ks=world.keepsakes;
    if(ks){const tr=world.transit,free=!world.seated&&!world.riding&&!tr?.busRide&&!tr?.metroRide&&world.vehicle!=='boat'&&world.vehicle!=='car';
      ks.update(t,world.body,free);
      if(t-lastNearest>.5){lastNearest=t;gameView.setCurrent(ks.near(world.body)||selected.id);}
      if(free&&t-lastLanternHint>25){const l=ks.nearestUnfound(world.body);
        if(l&&l.d>8){lastLanternHint=t;lastSeatHint=t;toast(`A keepsake lantern glows about ${Math.round(l.d/5)*5} m away`);}}}
    gameView.tick(dt);
    const jn=world.journeys;
    if(jn){const tr=world.transit,bus=tr?.busRide,metro=tr?.metroRide,at=bus?.b.p.x!==undefined?bus.b.p:world.body;
      for(const e of jn.update({x:at.x,n:-at.z,y:world.body.y,way:world.riding?'boat':world.vehicle,bus:bus?.b.line.id||null,metro:metro?.line.id||null,s:metro?.s})){
        // The hike and village walk share a starting point. Credit both,
        // but let the chosen walk keep the arrival prompt.
        if(villageArrival && e.journey.id==='mufu' && e.step===0)continue;
        const v=jn.view().find(j=>j.id===e.journey.id);lastSeatHint=t;lastLanternHint=t;
        toast(e.finished?`Journey complete · ${e.journey.en} · ${jn.count()} of ${jn.list.length} made`:`Journey · ${e.journey.en} · ${e.journey.steps[e.step].en} ✓ (${v.done} of ${v.total})`);
        if($('#city-journeys').open)renderJourneys();}
      villageArrival=false;}
    // Off at a stop (set once per world): say where, and whether it is the end of the line. Bus 34
    // runs on from Zhongshan Gate to the Mausoleum on Purple Mountain, in the city itself.
    if(world.transit&&!world.onAlight)world.onAlight=(st,last,line)=>{camera.rotation.set(-.12,world.heading+Math.PI,0,'YXZ');
      toast(last?`Terminus · ${st.en} · everyone off · W walk · A D turn`:`Off at ${st.en} · W walk · A D turn`);};
    if(t-lastSeatHint>6&&!world.seated){const gate=world.nearestGate();
      if(gate){lastSeatHint=t;toast(`Moon gate · F to glide to ${world.label(gate.target)}`);}
      else if(world.nearestBell()){lastSeatHint=t;toast('Temple bell · F to ring it');}
      else if(world.nearestDock()){lastSeatHint=t;toast('Pleasure boats · F to go aboard');}
      else if(!world.transit?.busRide&&!world.transit?.metroRide&&!world.transit?.waiting&&world.nearestTransit()){const tr=world.nearestTransit();lastSeatHint=t;
        const wait=tr.kind==='metro'?world.transit.nextTrain(tr.line,tr.stop):0,next=wait<60?'next train under a minute':`next train ${Math.round(wait/60)} min`;
        toast(tr.kind==='bus'?`Bus stop · ${tr.stop.en} ${tr.stop.name} · F to wait for the bus`:`${tr.stop.en} Station · ${tr.line.en} · ${next} · F to enter`);}
      else if(world.nearestSeat(null,2.5)){const s=world.nearestSeat(null,2.5);lastSeatHint=t;toast(s.label?`A bench at ${s.label} · F to sit and look`:'F to sit');}}
    const footstep=state.moving&&t-lastFootstep>.5;if(footstep)lastFootstep=t;return footstep;
  }
  const api={...built,data,game,gameView,refreshPins,renderPassport,renderPlaces,
    // G, the pin button: the map (the Places grid it replaces stays unused in the page for now).
    openPlaces(open=true){if(open)api.openMap();else atlas.close();},
    // [ and ] hop to the previous or next landmark in the atlas order.
    hop(step){if(!active||state.overview)return;const list=walkable(),i=list.findIndex(p=>p.id===selected?.id);
      api.enter(list[(Math.max(0,i)+step+list.length)%list.length].id,{drop:true});},
    journeys(open=true){const d=$('#city-journeys');if(!d||!world?.journeys)return;
      if(open){controls.unlock();keys.clear();$('#city-menu').close();renderJourneys();if(!d.open)d.showModal();}else d.close();},
    passport(open=true){const d=$('#city-passport');if(!d)return;
      if(open){controls.unlock();keys.clear();$('#city-menu').close();renderPassport();if(!d.open)d.showModal();}else d.close();},
    startWindRun(){
      // enter() cancels any run in progress, so start the run afterwards.
      api.enter('bridge',{atlas:true});state.flying=false;
      const pose=gameView.startRun();
      // Take off at the start line, climbing towards the first ring.
      selected=places.find(q=>q.id==='bridge');
      camera.position.fromArray(pose.position);camera.lookAt(...pose.look);camera.rotation.z=0;
      state.overview=false;flying(true);keys.clear();},
    get active(){return active;},get scope(){return scope;},get selected(){return selected;},
    showPlan(){visit++;loading.close();arrival=null;gameView.cancelRun();exitWorld();leaveHome();useScene();scope='central';flying(false);state.playing=false;state.overview=true;state.moving=false;state.photoMode=false;
      orbit.enabled=true;document.body.classList.remove('playing','photo-mode','locked');document.body.classList.add('plan-mode');
      $('#nanjing-home').hidden=false;$('#walk-environment').hidden=true;$('#walk-menu').hidden=true;$('#walk-places').hidden=true;$('#back-to-plan').hidden=true;
      $('#city-scope').value=scope;frameMap();
      if(atlas.isOpen)return;
      if(home3d)loadHome();
      else atlas.open({home:true,onView3d:loadHome});},
    // `drop` plays the descent onto the avenue. Pins and menus ask for it;
    // programmatic entry (tests, the debug API) stays instant and deterministic.
    enter(id,opts={}){const p=places.find(p=>p.id===id);if(!p)throw Error('Unknown Nanjing destination');visit++;loading.close();atlas.close();leaveHome();
      if(id==='mufu'&&opts.walk)return arrive(p,opts);
      exitWorld();useScene();reset();clearOrbitMotion(orbit);selected=p;currentRoute=p.route;flying(false);gameView.cancelRun();arrival=null;
      const mood=WORLDS[id]?.weather||p.vista?.weather;
      if(opts.drop&&!userWeather&&mood&&state.weather!==mood)onWeather(mood);
      state.playing=true;state.overview=false;state.photoMode=false;state.moving=false;
      setArrivalCamera(camera,p.spawn,p.look);gameView.setCurrent(p.id);
      if(opts.drop){const flight=arrivalFlight(p.spawn,p.look);arrival={flight,t:0,p,look:p.look};
        camera.position.fromArray(flight.at(0));camera.lookAt(...p.look);}
      document.body.classList.remove('plan-mode','photo-mode');document.body.classList.add('playing');$('#nanjing-home').hidden=true;
      $('#walk-environment').hidden=false;$('#walk-menu').hidden=false;$('#walk-places').hidden=false;$('#back-to-plan').hidden=false;
      // atlas: stay in the atlas even where a landmark has its own world (the wind run starts at the bridge).
      if(WORLDS[id]&&!opts.atlas){arrival=null;return arrive(p,opts);}
      if(!arrival)toast(`${p.name} ${p.zh} · W walk · A D turn · drag to look · N map · K to fly`);},
    leave(){if(!active)return;exitWorld();flying(false);$('#walk-places').hidden=true;$('#city-places')?.close();active=false;reset();baseScene.add(camera);postfx.setScene(baseScene);
      $('#nanjing-home').hidden=true;$('#city-menu').close();document.body.classList.remove('city-mode');
      $('.brand span').innerHTML='Mufu <small>Choose a place to wander.</small>';$('.brand').setAttribute('aria-label','Mufu home');},
    // 1 on foot, 2 bike, 3 boat, 4 paraglider.
    setWay(way){if(!world||world.gliding)return;
      if(way==='fly'){if(world.vehicle!=='walk')world.setVehicle('walk');if(!state.flying)api.toggleFlight();showWays();return;}
      if(state.flying)api.toggleFlight();
      const msg=world.setVehicle(way);if(msg)toast(msg);showWays();},
    toggleFlight(){if(state.overview)api.enter(selected.id);if(!active)return;
      if(world){if(world.gliding)return;
        if(state.flying){if(!world.land()){const s=world.spawn();world.placeAt(s);setArrivalCamera(camera,s.position,s.look);}
          flying(false);toast('Landed');}
        else{world.takeOff();flying(true);kite.bird.visible=false;toast('Paraglider · WASD steer · E / Space up · Q down · K land');}
        return;}
      if(state.flying){const landing=landingPoint(camera.position.toArray(),routes);camera.position.fromArray(landing.position);
        currentRoute=landing.route;selected=nearestPlace(camera.position,1e9)||selected;flying(false);gameView.cancelRun('Wind run ended');gameView.setCurrent(selected.id);toast('Landed on the nearest path');}
      else{flying(true);camera.position.y=Math.max(camera.position.y+25,ground(camera.position.x,camera.position.z)+25);
        toast('WASD fly · E / Space up · Q down · Shift faster · K land');}},
    frame(dt,t,weather,direction){
      cityDirection.set(direction.x*.9412-direction.z*.3377,direction.y,direction.x*.3377+direction.z*.9412).normalize();
      if(world)return frameWorld(dt,t,weather);
      sun.position.copy(camera.position).addScaledVector(cityDirection,900);sun.target.position.copy(camera.position);
      sun.intensity=(2.4-weather.storm*1.8-weather.snow*.8)*(1-weather.dawn*.6);
      sun.color.setRGB(1,1-weather.sunset*.3,1-weather.sunset*.55);hemi.intensity=1.35-weather.storm*.45-weather.dawn*.65;
      scene.fog.color.setRGB(.60+weather.sunset*.30-weather.storm*.30,.78-weather.sunset*.22-weather.storm*.36,.92-weather.sunset*.34-weather.storm*.40);
      scene.fog.density=state.overview?.000009:.00032+weather.storm*.0015+weather.snow*.001;
      sky.scale.setScalar(state.overview?5:1);sky.position.copy(camera.position);cityRain.position.copy(camera.position);citySnow.position.copy(camera.position);
      cityRain.visible=!state.overview&&weather.storm>.02;citySnow.visible=!state.overview&&weather.snow>.02;
      boats.forEach(({boat,line,offset,rate=.0008,lift=0})=>{const f=(t*rate+offset)%1;boat.position.copy(line.getPointAt(f));boat.position.y+=lift;const d=line.getTangentAt(f);boat.rotation.y=Math.atan2(-d.z,d.x);});
      built.landscape.update(camera,state.overview);
      if(arrival){
        // The drop-in: any key or a click ends it at once, never trapping the visitor.
        const interrupted=keys.size>0||arrival.skip;
        arrival.t+=dt;
        if(interrupted||arrival.t>=arrival.flight.seconds){const p=arrival.p;arrival=null;setArrivalCamera(camera,p.spawn,p.look);
          toast(`${p.name} ${p.zh} · W walk · A D turn · drag to look · N map · K to fly`);}
        else{const pos=arrival.flight.at(arrival.t);pos[1]=Math.max(pos[1],ground(pos[0],pos[2])+6);
          camera.position.fromArray(pos);camera.lookAt(...arrival.look);camera.rotation.z=0;}
        state.moving=false;return false;
      }
      if(state.overview&&home){
        // Home over Tiny Nanjing: the city's own sun, trees and haze, seen from the orbit camera.
        home.frame(dt,t,weather,cityDirection,camera);home.traveller.root.visible=false;orbit.update();
        camera.near=Math.max(5,camera.position.distanceTo(orbit.target)*.02);camera.updateProjectionMatrix();
        updatePins();state.moving=false;return false;}
      if(state.overview){orbit.update();
        // Depth precision follows atlas zoom: lakes and land are close layers,
        // even when the whole municipality is thousands of units from the eye.
        camera.near=Math.max(10,camera.position.distanceTo(orbit.target)*.03);camera.updateProjectionMatrix();
        updatePins();state.moving=false;return false;}
      const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
      const side=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const up=Number(keys.has('KeyE')||keys.has('Space'))-Number(keys.has('KeyQ')||keys.has('ControlLeft')||keys.has('ControlRight'));
      const fast=keys.has('ShiftLeft')||keys.has('ShiftRight'),directionMove=new THREE.Vector3();camera.getWorldDirection(directionMove);
      state.moving=!!(forward||side||(state.flying&&up));
      if(state.flying){const next=flightStep(camera.position.toArray(),directionMove.toArray(),{forward,side,up,fast},dt,bounds);
        next[1]=Math.max(next[1],ground(next[0],next[2])+18);camera.position.fromArray(next);
        kite.bird.rotation.z=-side*.14+Math.sin(t*1.3)*.04;}
      else if(state.moving){directionMove.y=0;directionMove.normalize();const right=new THREE.Vector3().crossVectors(directionMove,new THREE.Vector3(0,1,0));
        directionMove.multiplyScalar(forward).addScaledVector(right,side).normalize();const intended=camera.position.clone().addScaledVector(directionMove,(fast?5.2:2.1)*dt);
        const hit=stepNetwork(intended.toArray(),currentRoute);currentRoute=hit.route;const next=hit.position;
        // Route interpolation gives deck height. On a hillside, the rendered
        // surface at the player's lateral offset can be higher than its centre.
        next[1]=Math.max(next[1],ground(next[0],next[2])+2.05);camera.position.fromArray(next);}
      // Which landmark is near, and anything to pick up: a few times a second is plenty.
      // On a landmark's own corridor the landmark is known; only on a street between
      // landmarks does proximity decide (an avenue can pass nearer a neighbour's centre).
      if(t-lastNearest>.25){lastNearest=t;const own=currentRoute<places.length?places[currentRoute]:null;
        const near=own&&own.id!=='mufu'?own:nearestPlace(camera.position);if(near){selected=near;gameView.setCurrent(near.id);}}
      gameView.update(dt,t,{flying:state.flying});
      const footstep=state.moving&&!state.flying&&t-lastFootstep>.52;if(footstep)lastFootstep=t;return footstep;
    },resize:frameMap,
    // F: sit on the nearest seat (benches, the Music Stage terraces), or stand up again.
    // F; or, from the bus chooser, F again with the line picked.
    interactWith(picked){api.interact(picked);},
    // H hails a taxi to the nearest kerb; N opens the map; R turns the radio (in a vehicle).
    hail(){if(!world||state.flying||world.gliding)return;if(!world.taxi){toast(world.nav===null&&world.id!=='core'?'No taxis here':'The taxis are still on their way…');return;}
      toast(world.taxi.hail());},
    get radioStation(){return radio?.station?.id||null;},
    openMap(){if(!active)return;controls.unlock();keys.clear();$('#city-menu').close();titleCard.hide();quiet.wake();
      atlas.open({home:state.overview,onView3d:loadHome});},
    get atlas(){return atlas;},
    radio(){if(!world||!radio)return;if(world.vehicle==='walk'&&!world.riding){toast('The radio plays in the taxi, on the bike and in the boat');return;}
      if(audio?.started){radio.next(lastWeather);return;}
      if(audio&&soundButton)soundButton.click();
      setTimeout(()=>radio.next(lastWeather),300);},
    interact(picked=null){if(!world||state.overview||state.flying||world.gliding)return;
      // The taxi (src/world-taxi.js): F gets out; beside a parked one, F gets in.
      if(world.vehicle==='car'){const m=world.taxi?.exit();if(m)toast(m);showWays();return;}
      const cab=!picked&&!world.seated&&!world.riding&&world.taxi?.near();
      if(cab){const m=world.taxi.enter(cab);if(m){camera.rotation.set(-.16,world.heading+Math.PI,0,'YXZ');toast(m);showWays();}return;}
      if(world.seated){world.stand();music?.stop();toast('Standing up');return;}
      if(world.riding){world.leaveBoat();music?.stop();toast('Ashore');return;}
      // Metro and buses (src/transit.js): wait at a stop and ride; F again gets off at the next stop.
      const tr=world.transit;
      if(tr?.metroRide)return;
      if(tr?.busRide){if(openRidePick())return;world.getOffBus(busOff);
        if(world.transit.busRide)toast('Getting off at the next stop');return;}
      if(tr?.waiting){tr.cancelWait();toast('Stopped waiting');return;}
      // A moon gate within its 3 m comes first, as the hint promises: Xinjiekou's gate stands inside
      // the metro entrance's 6 m, so F opened the station instead of the glide to the palace.
      const gate0=!picked&&world.nearestGate();
      if(gate0){world.startGlide(world.spawn(gate0.target),{from:true});toast(`Gliding to ${world.label(gate0.target)} · any key to land`);return;}
      const near=picked||world.nearestTransit();
      // At a stop: choose the line and where to get off first.
      if(near?.kind==='bus'&&!near.picked&&world.transit.linesAt(near.stop).length){openBusPick(near);return;}
      if(near?.kind==='bus'){const d=world.waitForBus(near.stop,b=>{camera.rotation.set(world.view==='first'?-.04:-.12,world.heading+(world.view==='first'?0:Math.PI),0,'YXZ');
          // Where it is heading: the line's last stop on this run.
          const end=b.run===0?b.line.stops[b.line.stops.length-1]:b.line.stops[0];
          const dest=near.picked?.dest;if(dest)world.rideTo(dest,busOff);
          toast(`Aboard ${b.line.en} → ${end.en} · ${dest?`getting off at ${dest.en}`:'F to choose where to get off'} · V for a window seat`);},near.picked?.line||null,near.picked?.run??null);
        toast(d==null?`Waiting at ${near.stop.en}…`:`Waiting at ${near.stop.en} · the bus is about ${Math.max(5,Math.round(d/5/5)*5)} s away · move to stop waiting`);return;}
      if(near?.kind==='metro'){openMetro(near);return;}
      // The pleasure-boat dock: sail the river and come back here.
      const dock=world.nearestDock();
      if(dock&&world.board(dock)){camera.rotation.set(-.1,world.heading+Math.PI,0,'YXZ');   // look down the riverif(audio&&!audio.started&&soundButton)soundButton.click();
        setTimeout(()=>music?.start(world.id,lastWeather),400);toast('Aboard a painted boat · drag to look · any key to step ashore');return;}
      // A moon gate: take off from here and glide to the scene it leads to.
      const gate=world.nearestGate();
      if(gate){world.startGlide(world.spawn(gate.target),{from:true});toast(`Gliding to ${world.label(gate.target)} · any key to land`);return;}
      if(world.nearestBell()){if(audio&&!audio.started&&soundButton)soundButton.click();setTimeout(()=>music?.bell(),300);world.ringBell();toast('Dong… the bell carries over the lake');return;}
      const seat=world.nearestSeat();
      if(!seat){toast('Nothing to sit on here');return;}
      world.sit(seat);
      // Sitting is a gesture, so sound may start here; a visitor who muted it keeps it muted.
      if(audio&&!audio.started&&soundButton)soundButton.click();
      setTimeout(()=>{if(world?.seated&&music?.start(world.id,lastWeather)&&!audio.enabled)toast('Sound is off · turn it on in the menu to hear the music');},400);
      const [lx,ly,lz]=seat.look,dx=lx-seat.position[0],dz=lz-seat.position[2];
      camera.rotation.set(-.06,Math.atan2(-dx,-dz),0,'YXZ');
      toast('Sitting · listen · watch the birds · move to stand');},
    get world(){return world;},get home(){return home;},
    postcard:()=>takePostcard(),
    album(open=true){const d=$('#album');if(!d)return;
      if(open){controls.unlock();keys.clear();$('#city-menu').close();$('#album-view').hidden=true;renderAlbum();if(!d.open)d.showModal();}else d.close();},
    get albumStore(){return albumStore;},get nearView(){return nearView;},
    // Pins that open a Blender world instead of an atlas walk (tests skip the atlas checks for them).
    get worldPins(){return Object.keys(WORLDS);},
    // V: third person (the traveller and the magpie in view) or first person.
    toggleView(){if(!world||state.overview)return;const v=world.toggleView();
      if(world.transit?.metroRide){toast(v==='first'?'In the carriage · drag to look · V to see the line from above':'Above the city · V to ride in the carriage');return;}
      if(world.transit?.busRide){if(v==='first')camera.rotation.set(-.04,world.heading,0,'YXZ');toast(v==='first'?'Window seat · drag to look at the street · V to see the bus':'Behind the bus · V for a window seat');return;}
      toast(v==='third'?'Third person':'First person');},
    // Debug/test seam: stand at a named spawn of the current Blender world (axis, stair, hall, music).
    worldSpawn(name,{glide=false}={}){if(!world)return null;flying(false);const s=world.spawn(name);
      setArrivalCamera(camera,s.position,s.look);camera.near=.1;camera.updateProjectionMatrix();
      if(glide)world.startGlide(s);else world.placeAt(s);return s;},
    menu(){controls.unlock();keys.clear();$('#city-menu-title').textContent=selected.zh;
      $('#city-sound').textContent=$('#sound').textContent==='Sound on'?'Mute nature sound':'Enable nature sound';$('#city-menu').showModal();},
    stats(){return {world:world?{...world.stats(),music:!!music?.playing}:null,active,scope,place:selected.id,landmarks:places.length,triangles:built.triangleCount+(built.landscape.stats.extraTriangles||0),ships:boats.length,illustrated:true,
      art:{style:'gouache-ink',foliageReady:!!foliage.image,meadowReady:!!meadow.image,architectureReady:[tiles,brick,ochre,glass].every(t=>!!t.image),landmarkDesign:'photo-informed-v2',water:'crossing-brush-ripples'},terrain:built.terrain.stats,landscape:{...built.landscape.stats}};},
  };
  $('#city-passport-open').onclick=()=>api.passport(true);
  $('#city-album-open').onclick=()=>api.album(true);$('#album-close').onclick=()=>api.album(false);
  $('#album-view-close').onclick=()=>{$('#album-view').hidden=true;};
  $('#album-download').onclick=async()=>{const cards=(await albumStore.list()).filter(c=>!c.snap);
    if(!cards.length){toast('No postcards yet: the floating cards mark the views');return;}
    const order=new Map(POSTCARDS.map((p,i)=>[p.id,i]));cards.sort((a,b)=>order.get(a.id)-order.get(b.id));
    const blob=await albumSheet(cards),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nanjing-postcards.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);};
  let clearArmed=0;$('#album-clear').onclick=async()=>{if(Date.now()-clearArmed>4000){clearArmed=Date.now();$('#album-clear').textContent='Click again to clear every postcard';return;}
    clearArmed=0;$('#album-clear').textContent='Clear my postcards';await albumStore.clear();
    const notice=$('#album-temporary'),link=notice.querySelector('a');
    if(link.href)URL.revokeObjectURL(link.href);
    link.removeAttribute('href');notice.hidden=true;keptIds=new Set();renderAlbum();};$('#city-passport-plan').onclick=()=>api.passport(true);
  $('#passport-close').onclick=()=>api.passport(false);
  $('#city-journeys-open').onclick=()=>api.journeys(true);$('#journeys-close').onclick=()=>api.journeys(false);
  $('#journeys-reset').onclick=()=>{if(world?.journeys&&confirm('Clear the journeys you have made?')){world.journeys.reset();renderJourneys();}};
  // Each composed view has the light it looks best in; a visitor who has chosen their own keeps it.
  $('#walk-weather').addEventListener('change',()=>{userWeather=true;});$('#city-weather').addEventListener('click',()=>{userWeather=true;});
  $('#walk-camera').onclick=async()=>{
    if(world?.gliding){worldSkip=true;return;}
    const picture=await takePostcard();
    if(picture&&!$('#album').open)api.album();
  };
  $('#walk-places').onclick=()=>api.openMap();$('#city-open-map')?.addEventListener('click',()=>{home3d=false;api.openMap();});$('#places-close').onclick=()=>$('#city-places').close();
  $('#places-map').onclick=()=>{$('#city-places').close();api.showPlan();};
  $('#passport-run').onclick=()=>{api.passport(false);api.startWindRun();};
  $('#passport-reset').onclick=()=>{if(confirm('Clear all lanterns, seals and your best run?'))game.reset();};
  addEventListener('pointerdown',()=>{if(arrival)arrival.skip=true;if(world?.gliding)worldSkip=true;},true);
  refreshPins();
  $('#city-scope').onchange=e=>api.showPlan(e.target.value);$('#city-reset').onclick=frameMap;
  $('#city-map-return').onclick=()=>api.showPlan();$('#city-menu-close').onclick=()=>$('#city-menu').close();
  $('#city-mufu').onclick=()=>api.enter('mufu',{walk:true});$('#city-weather').onclick=()=>{const moods=['morning','sunset','night','storm','snow','dawn'];onWeather(moods[(moods.indexOf(state.weather)+1)%moods.length]);};
  $('#city-sound').onclick=()=>{$('#sound').click();$('#city-menu').close();};
  $('#nanjing-return').onclick=()=>api.showPlan();
  for(const b of document.querySelectorAll('#ways button'))b.onclick=e=>{api.setWay(b.dataset.way);e.currentTarget.blur();};
  return api;
}
