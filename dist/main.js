import {banks} from './waterfront.js?v=bay29';
import {installHud,locateCamera,viewSpan,overviewZoom} from './hud.js?v=bay29';
import {DailyPanel} from './daily-panel.js?v=bay29';
import {Visit} from './visit.js?v=bay29';
import {Interior} from './interior.js?v=bay29';
import {Explore,nearby} from './explore.js?v=bay29';
import {habitable} from './rooms.js?v=bay29';
import {streetTile,stopsFor,facing} from './streets.js?v=bay29';
import {Walkers} from './walkers.js?v=bay29';
import {createStreetLighting} from './street-lighting.js?v=bay29';
import {openTransit} from './transit-panel.js?v=bay29';
import {TransitView} from './transit-view.js?v=bay29';
import * as THREE from './vendor/three.module.js';
import { CitySimulation, TYPES, SIZE } from './simulation.js?v=bay29';
import { createBuilding, createTree, setMaterialLighting } from './voxels.js?v=bay29';
import { BUILDINGS, STYLES, sanitizeDesign, designCost, getBuilding } from './catalog.js?v=bay29';
import { createDesignedBuilding, setDesignerLighting, disposeUnusedDesignerMaterials } from './building-designer.js?v=bay29';
import { BuildStudio, downloadJSON } from './build-studio.js?v=bay29';
import { PhysicalLighting, LIGHT_PRESETS, surfaceMaterial } from './physical-lighting.js?v=bay29';
import { PhysicalWater } from './physical-water.js?v=bay29';
import { CinematicRenderer } from './cinematic-renderer.js?v=bay29';
import { TrafficSimulation } from './traffic.js?v=bay29';
import { TrafficView } from './traffic-view.js?v=bay29';
import { batchModels, pickCellIndex, lineCells } from './scene-geometry.js?v=bay29';

const $ = s => document.querySelector(s);
const icons = {
 wallet:'<path d="M4 6h15v14H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v2"/><path d="M19 11h-6v5h6M15 13.5h.1"/>',
 people:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>',
 smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 9h.1M16 9h.1"/>',
 save:'<path d="M4 3h13l4 4v14H3V3zM7 3v6h10V3M7 21v-8h10v8"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.1"/>',
 soundOff:'<path d="M10 4 5 9H2v6h3l5 5zM15 9l6 6M21 9l-6 6"/>', sound:'<path d="M10 4 5 9H2v6h3l5 5zM15 8a6 6 0 0 1 0 8M18 4a11 11 0 0 1 0 16"/>',
 flag:'<path d="M5 21V3c5-3 9 4 14 0v10c-5 4-9-3-14 0"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',drop:'<path d="M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13zM8 15a4 4 0 0 0 4 4"/>',
 chart:'<path d="M3 3v18h18M7 17v-5M12 17V7M17 17V3"/>',
 rotateLeft:'<path d="M4 9a8 8 0 1 1 1 10M4 3v6h6"/>',rotateRight:'<path d="M20 9a8 8 0 1 0-1 10M20 3v6h-6"/>',
 home:'<path d="m3 10 9-8 9 8M5 9v12h14V9M9 21v-8h6v8"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',play:'<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
 road:'<path d="m7 2-3 20M17 2l3 20M12 3v3M12 10v3M12 17v3"/>',
 residential:'<path d="m2 11 10-8 10 8M5 10v11h14V10M10 21v-6h4v6M8 10h.1M16 10h.1"/>',
 commercial:'<path d="M3 10h18l-2-6H5zM4 10v11h16V10M8 21v-6h8v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
 industrial:'<path d="M3 21V10l6 4V9l6 4V6h5v15zM6 18h2M11 18h2M16 18h2M16 6V3h3v3"/>',
 park:'<path d="m9 3-6 8h3l-4 6h6v5h2v-5h6l-4-6h3zM17 13l3-5 3 5h-2l3 5h-6M20 18v4"/>',
 power:'<path d="M12 22V10M12 10 9 2M12 10l9-3M12 10l-7 7"/><circle cx="12" cy="10" r="2"/>',
 water:'<path d="M5 7a7 4 0 0 1 14 0v7a7 4 0 0 1-14 0zM5 7a7 4 0 0 0 14 0M7 17l-2 5M17 17l2 5M8 20h8"/>',
 bulldoze:'<path d="m14 3 7 7-8 8-7-7zM6 11l-4 4 7 7 4-4M13 22h9"/>',
 camera:'<path d="M3 7h4l2-3h6l2 3h4v14H3z"/><circle cx="12" cy="13" r="4"/>',
 inspect:'<path d="m5 2 14 11-8 1-3 8z"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.home}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const scenario=new URLSearchParams(location.search).get('city')||document.body.dataset.city;
const sim = new CitySimulation(scenario);
const switcher=$('#city-switch');
switcher.textContent=sim.lanwan?'返回方寸湾 ↗':'游玩澜湾 ↗';
switcher.onclick=()=>{
  if(!sim.save()){toast('存档失败，请先导出城市备份。',true);return}
  const url=new URL(location.href);url.searchParams.set('city',sim.lanwan?'original':'lanwan');location.href=url.href;
};
if(sim.lanwan){
  document.title='澜湾 · 方寸湾大都会';
  $('.brand h1').innerHTML='澜湾<span>LANWAN</span>';
  $('.advisor h3').textContent='澜湾';
  $('.mission .section-eyebrow').textContent='两岸三桥';
}
let pipeline=null,lighting=null,studio=null,activeDesign=null,terrainTool=null;
let dayCycle=false,solarHour=17.5,environmentTick=0,studioWasPaused=false;
const copyDesign=d=>d?JSON.parse(JSON.stringify(d)):null;
const footprint=d=>d?(d.rotation%2?[d.depth,d.width]:[d.width,d.depth]):[1,1];
const looks={coast:'海湾',natural:'自然',film:'电影'};
const graphics={look:'coast',quality:innerWidth>900?'high':'balanced',preset:'golden',realistic:true,temporal:true,ao:true,reflections:true,bloom:true};
try{const saved=JSON.parse(localStorage.getItem('pixel-bay-graphics-v2')||'null');if(saved){if(Object.hasOwn(looks,saved.look))graphics.look=saved.look;if(['high','balanced','performance'].includes(saved.quality))graphics.quality=saved.quality;if(LIGHT_PRESETS[saved.preset])graphics.preset=saved.preset;for(const k of ['realistic','temporal','ao','reflections','bloom'])if(typeof saved[k]==='boolean')graphics[k]=saved[k];}}catch{}
solarHour=LIGHT_PRESETS[graphics.preset].hour;
let tool='inspect',paused=false,selectedCell=null,hoverCell=null,toastTimer,lastSave=performance.now(),sound=false,audioContext=null;
const toolOrder=['inspect','road','residential','commercial','industrial','park','power','water','bulldoze'];
$('#toolbar').innerHTML=toolOrder.map(t=>`<button class="tool${t==='inspect'?' active':''}" data-tool="${t}" title="${TYPES[t].name} · ${TYPES[t].shortcut}" aria-label="${TYPES[t].name}" aria-pressed="${t==='inspect'}">${icon(t)}<span>${TYPES[t].name}</span><kbd>${TYPES[t].shortcut}</kbd></button>`).join('');
const shortDesc={inspect:'点击地块查看详情',road:'拖动铺路 · 河面自动建桥',residential:'沿街安家，让城市慢慢长大',commercial:'街角商店，创造新的工作',industrial:'创造就业 · 请远离住宅',park:'种下一片绿意，提升幸福感',power:'风力发电 · 供电 420 单位',water:'清澈水源 · 供水 320 单位',bulldoze:'清理地块，给新想法腾出空间'};

const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
$('#world').appendChild(renderer.domElement);
const camera=new THREE.OrthographicCamera(-20,20,15,-15,.1,150);
let yaw=Math.PI/4,tilt=.7,zoom=sim.lanwan?1.32:1.68,target=new THREE.Vector3(sim.lanwan?15.5:13.7,0,15.4);
const hemi=new THREE.HemisphereLight(0xe9f8ff,0x739b64,1.6);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffeccb,2.4);sun.position.set(-15,40,7);sun.target.position.set(16,0,16);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:.5,far:95});sun.shadow.normalBias=.06;sun.shadow.bias=-.0002;scene.add(sun,sun.target);
lighting=new PhysicalLighting(renderer,scene,sun,hemi);lighting.apply(graphics.preset,graphics.realistic);
const street=createStreetLighting(SIZE),lampSites=[];
const streetLights=Array.from({length:6},()=>{
  const light=new THREE.PointLight('#ffd092',0,2.1,2);
  scene.add(light);return light;
});
const boxGeo=new THREE.BoxGeometry(1,1,1),materialCache=new Map();
function material(color){if(!materialCache.has(color)){const asphalt=color==='#76878a';const kind=asphalt?'asphalt':color==='#ffffff'?'grass':['#667b6e','#a5b4ac'].includes(color)?'metal':'stone';const replacements={'#76878a':'#42484a','#c4c5a9':'#a5a191','#d8d7b5':'#c8c4ae','#b6bb8e':'#797462','#e3d3a8':'#9a8b70','#aeb58d':'#686b59','#dcd4a6':'#8c907b','#afbc8e':'#6b7550'};const m=surfaceMaterial(replacements[color]||color,kind,street);if(color==='#f7dfab'){m.emissive.set('#ffbc69');m.emissiveIntensity=.3;}materialCache.set(color,m);}return materialCache.get(color)}
function box(group,color,x,y,z,sx,sy,sz){const o=new THREE.Mesh(boxGeo,material(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;group.add(o);return o}
const base=new THREE.Group();box(base,'#b6bb8e',15.5,-.58,15.5,32,.76,32);box(base,'#e3d3a8',15.5,-.78,15.5,32.05,.16,32.05);box(base,'#aeb58d',15.5,-1.0,15.5,31.7,.3,31.7);scene.add(base);
const ground=new THREE.Group();scene.add(ground);
let landCells=[],waterCells=[],physicalWater=null,terrainKey='';
const dummy=new THREE.Object3D();const rand=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n)};
function rebuildTerrain(){
 const nextKey=sim.cells.map(c=>c.terrain==='water'?'w':'l').join('');if(nextKey===terrainKey)return;terrainKey=nextKey;
 for(const child of [...ground.children]){ground.remove(child);if(child.isInstancedMesh)child.dispose();}
 physicalWater?.dispose();landCells=sim.cells.filter(c=>c.terrain==='land');waterCells=sim.cells.filter(c=>c.terrain==='water');
 const land=new THREE.InstancedMesh(boxGeo,material('#ffffff'),landCells.length),sand=new THREE.InstancedMesh(boxGeo,material('#dcd4a6'),waterCells.length);
 landCells.forEach((c,i)=>{dummy.position.set(c.x,-.11,c.z);dummy.scale.set(1,.23,1);dummy.updateMatrix();land.setMatrixAt(i,dummy.matrix);land.setColorAt(i,new THREE.Color().setHSL(.25+rand(c.x,c.z)*.035,.32+rand(c.z,c.x)*.045,.40+rand(c.x+2,c.z)*.027,THREE.SRGBColorSpace));});land.receiveShadow=true;ground.add(land);
 waterCells.forEach((c,i)=>{dummy.position.set(c.x,-.23,c.z);dummy.scale.set(1,.15,1);dummy.updateMatrix();sand.setMatrixAt(i,dummy.matrix)});ground.add(sand);
 physicalWater=new PhysicalWater(renderer,scene,camera,waterCells);physicalWater.setQuality(graphics.quality);
}
let renderedGeometry='',cityBatch=new THREE.Group(),rotors=[];
const geometryKey=()=>JSON.stringify(sim.lines.map(l=>[l.slot,l.stops]))+sim.cells.map(c=>`${c.terrain}:${c.type||''}:${c.level}:${c.variant}:${c.connected?1:0}:${c.anchor?`${c.anchor.x},${c.anchor.z}`:''}:${c.design?JSON.stringify(c.design):''}`).join('|');scene.add(cityBatch);
const obstacles=[],walkers=new Walkers(scene);
function addRoad(group,cell,stops){
  streetTile(sim,cell,(color,x,y,z,w,h,d)=>{
    box(group,color,x,y,z,w,h,d);
    if(y+h/2>.135&&y-h/2<.277)obstacles.push({x,z,w,d});
  },lampSites,stops);
  if([[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dz])=>sim.cell(cell.x+dx,cell.z+dz)?.type==='road').length>=3){
    for(const sign of [-1,1])obstacles.push({x:cell.x+.452*sign,z:cell.z-.452*sign,w:.035,d:.035});
  }
}
function rebuildCity(){obstacles.length=0;rebuildTerrain();const stops=stopsFor(sim);walkers.rebuild(sim);lampSites.length=0;rotors.forEach(r=>scene.remove(r));rotors=[];const source=new THREE.Group();banks(sim,source,box);for(const c of sim.cells){if(c.anchor)continue;if(c.type==='road'){const road=new THREE.Group();road.userData.cellIndex=c.z*SIZE+c.x;addRoad(road,c,stops.get(road.userData.cellIndex));source.add(road);continue}if(c.type){const building=c.design?createDesignedBuilding(c.design,c.level,c.variant):createBuilding(c.type,c.level,c.variant);building.userData.cellIndex=c.z*SIZE+c.x;const [fw,fd]=footprint(c.design);building.position.set(c.x+(fw-1)/2,.01,c.z+(fd-1)/2);if(!c.design&&c.type!=='power')building.rotation.y=(['residential','commercial'].includes(c.type)?facing(sim,c):c.variant%4)*Math.PI/2;if(c.type==='power'){const rotor=building.getObjectByName('rotor');if(rotor){building.updateMatrixWorld(true);const pos=new THREE.Vector3(),quat=new THREE.Quaternion(),scale=new THREE.Vector3();rotor.matrixWorld.decompose(pos,quat,scale);rotor.removeFromParent();rotor.position.copy(pos);rotor.quaternion.copy(quat);rotor.scale.copy(scale);rotor.traverse(o=>{o.userData.cellIndex=c.z*SIZE+c.x});scene.add(rotor);rotors.push(rotor)}}source.add(building)}else if(c.terrain==='land'){const noise=rand(c.x,c.z);const forest=(c.z<6||c.x<4||c.x>25||c.z>28);
 const bank=[[1,0],[0,1],[-1,0],[0,-1]].some(([dx,dz])=>sim.cell(c.x+dx,c.z+dz)?.terrain==='water');
 if(noise>(bank?.18:forest?.32:.72)){const tree=createTree(c.variant);const sc=bank?.84+noise*.32:forest?.68+noise*.62:.72;tree.scale.setScalar(sc);tree.position.set(c.x,.01,c.z);source.add(tree);obstacles.push({x:c.x,z:c.z,w:.19,d:.19})}else if(noise<.07){box(source,'#afbc8e',c.x,.035,c.z,.16,.07,.2)}}}street.rebuild(lampSites,sim.cells.filter(c=>!c.anchor),sim);
 streetLights.forEach((light,i)=>{
    const lamp=lampSites.length>=streetLights.length?lampSites[Math.floor(i*lampSites.length/streetLights.length)]:lampSites[i];
    light.userData.active=!!lamp;
    if(lamp)light.position.set(lamp.x,.58,lamp.z);
 });
 updateStreetLights(street.night.value);
 scene.remove(cityBatch);cityBatch.traverse(o=>{if(o.isInstancedMesh)o.dispose()});cityBatch=batchModels(source);scene.add(cityBatch);disposeUnusedDesignerMaterials([cityBatch,studio?.previewModel]);pipeline?.resetHistory();drawMinimap();renderedGeometry=geometryKey();}
rebuildCity();
// Fixed-step traffic is separate from the economic day and visual rendering.
const traffic=new TrafficSimulation();traffic.sync(sim);
const trafficView=new TrafficView(scene,traffic);
const busView=new TransitView(scene);
function showTransit(){
  studio?.closeCatalog();
  openTransit(sim,{modal,close:closeModal,refresh:()=>{buildDirty=true;updateUI()},toast});
}
$('#bus-btn').onclick=showTransit;
$('#bus-manage').onclick=showTransit;
busView.group.visible=$('#bus-layer').checked;
$('#bus-layer').onchange=e=>busView.group.visible=e.target.checked;
function updateBusUI(){
  busView.update(sim);
  const t=sim.transit, broken=t.lines.filter(l=>l.status==='broken').length;
  $('#bus-live').textContent=t.lines.length?
    (broken?broken+' 条线路中断 · ':'')+t.riders+' 人次/天 · 日结余 ₵'+t.net+' · 小汽车需求减少 '+Math.round(t.share*100)+'%':'规划站点，连接住宅和就业区。';
  $('#bus-btn').textContent=broken?'公交中断':'公交';
}
let followedCar=null,followedTrip=null,trafficUITime=0;
function stopFollowing(){daily.stop();followedCar=null;followedTrip=null;trafficView.showRoute(null);$('#traffic-follow').textContent='跟随一辆车';$('#traffic-next').classList.add('hidden');$('#traffic-trip').textContent='选择跟随，在自己的街区里转一圈。';}
function followTraffic(next=false){daily.stop();
 const active=traffic.vehicles.filter(c=>c.state==='moving');if(!active.length){toast('还没有车辆出发。连通住宅与商业，并让时间继续流动。');return;}
 if(followedCar!==null&&!next){stopFollowing();return;}
 const index=active.findIndex(c=>c.id===followedCar),car=active[(index+1)%active.length];
 followedCar=car.id;followedTrip=car.started;trafficView.showRoute(car);zoom=Math.max(zoom,1.8);
 $('#traffic-follow').textContent='退出跟随';$('#traffic-next').classList.remove('hidden');updateCamera();updateTrafficUI();
}
function toggleTraffic(open=$('#traffic-panel').classList.contains('hidden')){cancelGesture();$('#traffic-panel').classList.toggle('hidden',!open);document.body.classList.toggle('traffic-open',open);$('#traffic-btn').setAttribute('aria-expanded',String(open));if(open){daily.toggle(false);studio?.closeCatalog();updateTrafficUI();}}
function updateTrafficUI(){
 const stats=traffic.stats();$('#traffic-network').textContent=`${stats.roads} 格连通道路 · ${stats.junctions} 处信号路口`;
 $('#traffic-flow').textContent=stats.active?stats.flow:'—';$('#traffic-active').textContent=stats.active;$('#traffic-waiting').textContent=stats.waiting;$('#traffic-completed').textContent=stats.completed;
 $('#traffic-note').textContent=traffic.targetCount?`抽样出行 · ${stats.pending} 辆等待驶出 · 平均行程 ${Math.round(stats.averageTrip)} 模拟秒。路口红灯会降低实时效率。`:'暂无出行需求：请让有居民的住宅与商业、工业或公园通过道路相连。';
 const car=traffic.vehicles.find(c=>c.id===followedCar&&c.state==='moving');
 $('#traffic-trip').textContent=car?`车辆 ${String(car.id).padStart(2,'0')} · ${car.returning?'返家':car.purpose} · ${car.speed<.08?'正在等候':`驶向 ${car.destination%SIZE+1}:${Math.floor(car.destination/SIZE)+1}`} · 剩余 ${car.path.length-car.index} 格`:'选择跟随，在自己的街区里转一圈。';
 const hotspots=[...traffic.nodes.keys()].map(id=>({id,...traffic.roadStats(id)})).filter(s=>s.waiting||s.delay>.2).sort((a,b)=>b.waiting-a.waiting||b.delay-a.delay).slice(0,3);
 $('#traffic-hotspots').innerHTML=hotspots.length?hotspots.map(s=>`<button data-traffic-road="${s.id}"><span>${s.id%SIZE+1} : ${Math.floor(s.id/SIZE)+1}</span><b>${s.waiting?`${s.waiting} 辆等待`:'近期缓行'}</b><i>↗</i></button>`).join(''):'<p>暂时顺畅。可开启图层观察路口。</p>';
 const roadInfo=$('#road-traffic');if(roadInfo&&selectedCell?.type==='road'){const s=traffic.roadStats(selectedCell.z*SIZE+selectedCell.x);roadInfo.textContent=`车流 ${s.vehicles} 辆 · 等待 ${s.waiting} 辆 · 已通过 ${s.passed} 次${s.signal==='none'?'':' · 信号路口'}`;}
}
function animateCars(dt){
 traffic.sync(sim);traffic.update(paused?0:dt*sim.speed);
 const residents=daily.update(paused?0:dt*sim.speed,traffic,visit);
 walkers.update(paused?0:dt*sim.speed,sim.population,street.night.value,explore.active?9:zoom,traffic,explore.active?explore.stride:null,residents);
 const car=traffic.vehicles.find(c=>c.id===followedCar&&c.state==='moving'&&c.started===followedTrip);
 if(followedCar!==null&&!car){stopFollowing();toast('这一段行程已结束，已退出车辆跟随。');}
 if(car){target.x=THREE.MathUtils.lerp(target.x,car.pose.x,1-Math.exp(-dt*5));target.z=THREE.MathUtils.lerp(target.z,car.pose.z,1-Math.exp(-dt*5));updateCamera();}
 trafficView.update(dt,car);trafficUITime+=dt;if(trafficUITime>.5){trafficUITime=0;updateTrafficUI();}
}
const hoverGroup=new THREE.Group();scene.add(hoverGroup);const markerMat=new THREE.MeshBasicMaterial({color:0x4e8058,transparent:true,opacity:.23,depthWrite:false});const marker=new THREE.Mesh(new THREE.PlaneGeometry(.98,.98),markerMat);marker.rotation.x=-Math.PI/2;marker.position.y=.11;hoverGroup.add(marker);const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.99,.035,.99)),new THREE.LineBasicMaterial({color:0x476e4d}));edge.position.y=.14;hoverGroup.add(edge);hoverGroup.visible=false;
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();
function hitCell(x,y){pointer.set(x/innerWidth*2-1,-y/innerHeight*2+1);raycaster.setFromCamera(pointer,camera);if(!terrainTool&&(tool==='inspect'||tool==='bulldoze')){const index=pickCellIndex(raycaster,[cityBatch,...rotors]);if(index!==null)return sim.cells[index];}if(!raycaster.ray.intersectPlane(plane,hit))return null;return sim.cell(Math.floor(hit.x+.5),Math.floor(hit.z+.5))}
function spanForView(){
  // Interpolate across tablet and portrait sizes, with no zoom jump on rotation.
  return viewSpan(innerWidth,innerHeight);
}
function fitZoom(){return overviewZoom(innerWidth,innerHeight)}
function updateCamera(){const a=innerWidth/innerHeight,span=spanForView();camera.left=-span*a/2/zoom;camera.right=span*a/2/zoom;camera.top=span/2/zoom;camera.bottom=-span/2/zoom;camera.updateProjectionMatrix();camera.position.set(target.x+Math.sin(yaw)*45*Math.cos(tilt),target.y+45*Math.sin(tilt),target.z+Math.cos(yaw)*45*Math.cos(tilt));camera.lookAt(target);camera.updateMatrixWorld();locateCamera(target,yaw,tilt,camera.right,camera.top);}
updateCamera();
pipeline=new CinematicRenderer(renderer,scene,camera,{quality:graphics.quality});pipeline.setSize(innerWidth,innerHeight);
function moveCamera(dx,dz){stopFollowing();target.x=THREE.MathUtils.clamp(target.x+dx,-2,34);target.z=THREE.MathUtils.clamp(target.z+dz,-2,34);updateCamera()}
function setTool(t,design=null){document.body.dataset.tool=t;cancelGesture();stopFollowing();tool=t;activeDesign=copyDesign(design);terrainTool=null;const label=activeDesign?BUILDINGS[activeDesign.catalogId].name:TYPES[t].name;document.querySelectorAll('.tool').forEach(b=>{b.classList.toggle('active',b.dataset.tool===t);b.setAttribute('aria-pressed',b.dataset.tool===t)});$('#tool-name').textContent=t==='inspect'?'观察城市':label;$('#tool-desc').textContent=activeDesign?`${footprint(activeDesign).join('×')} 格 · ${activeDesign.floors} 层 · ${STYLES.find(s=>s.id===activeDesign.style)?.label||''}`:(shortDesc[t]||TYPES[t].description);$('#tool-cost').textContent=activeDesign?`₵ ${designCost(activeDesign)}`:TYPES[t].cost?`₵ ${TYPES[t].cost} / 格`:'自由探索';$('#tool-indicator').style.background=TYPES[t].color;$('#world').style.cursor=t==='inspect'?'default':'crosshair';if(t!=='inspect')$('#inspection').classList.add('hidden');}
function toast(message,error=false){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').className='show'+(error?' error':'');toastTimer=setTimeout(()=>$('#toast').className='',2800)}
function ding(){if(!sound||!audioContext)return;const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(540,audioContext.currentTime);oscillator.frequency.exponentialRampToValueAtTime(880,audioContext.currentTime+.1);gain.gain.setValueAtTime(.045,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.22);oscillator.connect(gain).connect(audioContext.destination);oscillator.start();oscillator.stop(audioContext.currentTime+.25)}
function inspect(c){if(innerWidth<990){daily.toggle(false);toggleTraffic(false);studio.closeCatalog()}c=sim.resolveCell(c.x,c.z)||c;selectedCell=c;$('#inspection').classList.remove('hidden');$('#cell-coord').textContent=`${c.x+1} : ${c.z+1}`;$('#cell-title').textContent=c.type?`${c.design?BUILDINGS[c.design.catalogId].name:TYPES[c.type].name}${c.type==='road'&&c.terrain==='water'?' · 跨河桥':''}`:c.terrain==='water'?'河流 · 清水河':'空地 · 等待你的灵感';$('#cell-detail').textContent=c.type?(c.design?BUILDINGS[c.design.catalogId].description:TYPES[c.type].description):(c.terrain==='water'?'在河面铺设道路，即可自动建成桥梁，连接两岸。':'选择下方工具开始建造。住宅与公共设施需要紧邻已连通的道路。');$('#cell-status').textContent=c.type?`${c.connected?'● 已接入城市道路':'○ 尚未连接城市入口'}${c.type==='residential'?` · ${c.population} 位居民 · Lv.${c.level}`:''}`:'每一个街区，都有新的可能。';const meta=c.type?getBuilding(c):null;$('#cell-actions').innerHTML=c.type==='road'?'<div class="inspection-extra" id="road-traffic"></div>':c.type?`<div class="inspection-extra">Lv.${c.level} · ${c.design?`${footprint(c.design).join('×')} 格 · `:''}${c.landValue?`地价 ${Math.round(c.landValue)} · `:''}${meta?.maintenance?`维护 ₵${meta.maintenance}/天`:''}${meta?.radius?`<br>服务半径 ${meta.radius} 格 · 容量 ${meta.serviceCapacity} 人`:''}${meta?.jobs?`<br>岗位 ${meta.jobs}`:''}${c.type==='residential'?` · 住宅容量 ${meta.capacity} 人`:''}${c.customers!=null?` · 客流 ${c.customers} 人`:''}${c.guests!=null?` · 住客 ${c.guests} 人`:''}</div><button id="upgrade-building" ${c.level>=3?'disabled':''}>${c.level>=3?'已达最高等级':`升级 ↑ · ₵${Math.round(meta.cost*.6*c.level)}`}</button>${c.design?'<button id="edit-as-blueprint">复制到工坊 ↗</button>':''}`:'';if(habitable(c)){
    $('#cell-actions').insertAdjacentHTML('afterbegin','<button id="inside-building">室内布置 ↗</button>');
    $('#inside-building').onclick=()=>openRoom(c);
  }
  const upgrade=$('#upgrade-building');if(upgrade)upgrade.onclick=()=>{const r=sim.upgrade(c.x,c.z);toast(r.message,!r.ok);if(r.changed){buildDirty=true;updateUI();updateEditButtons()}};const edit=$('#edit-as-blueprint');if(edit)edit.onclick=()=>studio.open(c.design);}
let oldView=null;
function toggleNear(){
  daily.toggle(false);
  cancelGesture();stopFollowing();keys.clear();
  if(oldView){
    target.copy(oldView.target);zoom=oldView.zoom;yaw=oldView.yaw;tilt=oldView.tilt;
    oldView=null;
    busView.group.visible=$('#bus-layer').checked;
    trafficView.setOverlay($('#traffic-overlay').checked);
  }else{
    oldView={target:target.clone(),yaw,tilt,zoom};
    toggleTraffic(false);studio.closeCatalog();
    busView.group.visible=false;trafficView.setOverlay(false);
    const c=!$('#inspection').classList.contains('hidden')&&selectedCell;
    if(c){
      const [w,d]=footprint(c.design);
      target.set(c.x+(w-1)/2,0,c.z+(d-1)/2);
      if(c.type&&c.type!=='road')yaw=(c.design?.rotation??facing(sim,c))*Math.PI/2+.58;
      const floors=c.design?.floors||1;
      target.y=Math.max(0,(floors-3)*.133);
      const span=spanForView();
      const widthFit=span*innerWidth/innerHeight/(Math.max(w,d)*1.48);
      zoom=Math.min(9,widthFit,span/(1.45+.64*Math.max(w,d)+floors*.229));
    }else{
      if(zoom<2){
        const street=sim.cells.filter(c=>c.type==='road'&&c.connected&&c.terrain==='land')
          .sort((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)-Math.hypot(b.x-target.x,b.z-target.z))[0];
        if(street)target.set(street.x,0,street.z);
      }
      zoom=9;
    }
    tilt=.47;
  }
  document.body.classList.toggle('street-view',!!oldView);
  updateCamera();pipeline.resetHistory();
}
$('#near-btn').onclick=$('#near-exit').onclick=toggleNear;
$('#near-left').onclick=()=>$('#rotate-left').click();
$('#near-right').onclick=()=>$('#rotate-right').click();
$('#near-light').onclick=()=>showGraphics();
let buildDirty=false;function build(c,quiet=false){if(!c)return;if(tool==='inspect'&&!terrainTool){inspect(c);return}const result=terrainTool?sim.editTerrain(c.x,c.z,terrainTool):sim.place(c.x,c.z,tool,activeDesign);if(result.changed){buildDirty=true;updateUI();updateEditButtons();ding();if(!quiet)toast(result.message)}else if(!quiet)toast(result.message,!result.ok)}
const canvas=renderer.domElement;let dragging=null,lastPaint='',pointers=new Map(),pinchDistance=0;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
let roadStart=null,roadEnd=null;const roadPreview=new THREE.Group();scene.add(roadPreview);
function showRoadPreview(){roadPreview.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});roadPreview.clear();if(!roadStart||!roadEnd)return;for(const p of lineCells(roadStart,roadEnd)){const c=sim.cell(p.x,p.z);if(!c||c.type==='road')continue;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),new THREE.MeshBasicMaterial({color:c.type?'#c1785a':'#d6c591',transparent:true,opacity:.55,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.set(p.x,.14,p.z);roadPreview.add(mesh);}}
function cancelGesture(){dragging=null;clearRoadPreview();hoverGroup.visible=false;$('#hover-tip').classList.add('hidden');}
function clearRoadPreview(){roadPreview.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});roadPreview.clear();roadStart=roadEnd=null;}
canvas.addEventListener('pointerdown',e=>{stopFollowing();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const p=[...pointers.values()];pinchDistance=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);dragging=null;clearRoadPreview();return}dragging={button:e.button,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,touch:e.pointerType==='touch',shift:e.shiftKey};lastPaint='';if(!oldView&&e.button===0&&!e.shiftKey&&e.pointerType!=='touch'&&tool==='road'&&!terrainTool){roadStart=roadEnd=hitCell(e.clientX,e.clientY);showRoadPreview();}});
canvas.addEventListener('pointermove',e=>{if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const p=[...pointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(pinchDistance)zoom=THREE.MathUtils.clamp(zoom*d/pinchDistance,Math.min(.62,fitZoom()),10);pinchDistance=d;updateCamera();return}if(dragging){const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;if(Math.hypot(e.clientX-dragging.startX,e.clientY-dragging.startY)>5)dragging.moved=true;if(dragging.button===2&&!dragging.shift){yaw-=dx*.007;tilt=THREE.MathUtils.clamp(tilt+dy*.003,oldView?.25:.45,1.12);updateCamera()}else if(dragging.button===1||dragging.shift||(dragging.touch&&dragging.moved)||((oldView||tool==='inspect')&&dragging.moved&&dragging.button===0)){const f=spanForView()/innerHeight/zoom;moveCamera((-dx*Math.cos(yaw)-dy*Math.sin(yaw)/Math.sin(tilt))*f,(dx*Math.sin(yaw)-dy*Math.cos(yaw)/Math.sin(tilt))*f)}else if(dragging.button===0&&tool==='road'&&roadStart){roadEnd=hitCell(e.clientX,e.clientY)||roadEnd;showRoadPreview();}dragging.x=e.clientX;dragging.y=e.clientY}
 if(oldView||document.body.classList.contains('scenic'))return;
 let c=hitCell(e.clientX,e.clientY);if(c&&!terrainTool&&(tool==='inspect'||tool==='bulldoze'))c=sim.resolveCell(c.x,c.z);hoverCell=c;hoverGroup.visible=!!c;if(c){const [fw,fd]=footprint(activeDesign||(!terrainTool&&(tool==='inspect'||tool==='bulldoze')?c.design:null));hoverGroup.scale.set(fw,1,fd);hoverGroup.position.set(c.x+(fw-1)/2,0,c.z+(fd-1)/2);const roadNeighbor=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>{const n=sim.cell(c.x+dx,c.z+dz);return n?.type==='road'&&n.connected});let footprintOK=true,hasEdgeRoad=false;for(let dz=0;dz<fd;dz++)for(let dx=0;dx<fw;dx++){const tile=sim.cell(c.x+dx,c.z+dz);if(!tile||tile.type||tile.terrain==='water')footprintOK=false;for(const [ox,oz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=sim.cell(c.x+dx+ox,c.z+dz+oz);if(n?.type==='road'&&n.connected)hasEdgeRoad=true}}const invalid=activeDesign?(!footprintOK||!hasEdgeRoad):tool!=='inspect'&&tool!=='bulldoze'&&(c.type||(c.terrain==='water'&&tool!=='road')||(tool!=='road'&&!roadNeighbor));markerMat.color.set(invalid?'#c88064':terrainTool?'#b49b6d':TYPES[tool].color);edge.material.color.set(invalid?'#b96c52':'#4b7960');$('#hover-tip').classList.remove('hidden');$('#hover-tip').textContent=terrainTool?`${terrainTool==='land'?'填海造陆':'开挖水域'} · ₵ ${terrainTool==='land'?80:50}`:activeDesign?`${BUILDINGS[activeDesign.catalogId].name} · ${fw}×${fd} · ₵${designCost(activeDesign)}`:tool==='inspect'?(c.type?getBuilding(c).name:c.terrain==='water'?'清水河':'可建设空地'):`${TYPES[tool].name} · ₵ ${tool==='road'&&c.terrain==='water'?80:tool==='bulldoze'?fw*fd*20:TYPES[tool].cost}`;$('#hover-tip').style.left=Math.min(innerWidth-150,e.clientX+18)+'px';$('#hover-tip').style.top=Math.min(innerHeight-40,e.clientY+18)+'px'}else $('#hover-tip').classList.add('hidden');});
canvas.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);if(!oldView&&!document.body.classList.contains('scenic')&&dragging&&e.button===0){if(roadStart&&!dragging.shift){const cells=lineCells(roadStart,roadEnd).filter(p=>sim.cell(p.x,p.z)?.type!=='road').map(p=>({...p,type:'road'}));if(cells.length){const result=sim.placeMany(cells,'道路绘制');toast(result.message,!result.ok);if(result.changed){buildDirty=true;updateUI();updateEditButtons();ding()}}}else if(!dragging.moved&&!dragging.shift){build(hitCell(e.clientX,e.clientY));}}clearRoadPreview();dragging=null;pinchDistance=0;if(e.pointerType==='touch')cancelGesture();});
canvas.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);cancelGesture();});
canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);dragging=null;clearRoadPreview()});canvas.addEventListener('pointerleave',()=>{hoverGroup.visible=false;$('#hover-tip').classList.add('hidden')});canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0012),Math.min(.62,fitZoom()),10);updateCamera()},{passive:false});
let interior;
function selectedBuilding(){
  return selectedCell&&!$('#inspection').classList.contains('hidden')?sim.resolveCell(selectedCell.x,selectedCell.z):null;
}
function openRoom(c,floor=1){
  if(!habitable(c)){toast('请先建造住宅或商铺。',true);return}
  cancelGesture();stopFollowing();keys.clear();studio.closeCatalog();
  interior??=new Interior();
  const fromStreet=explore.active;
  interior.preview=(cell,plans,f,point)=>{
    if(!explore.active){
      if(!oldView)toggleNear();
      explore.active=true;explore.sky.visible=true;document.body.classList.add('walking');
      physicalWater.camera=explore.stride.camera;
    }
    paused=prior;
    visit.place(cell,plans,f,point,true);
    returnToEditor=()=>{
      const viewedFloor=visit.floor;
      visit.clear();paused=true;returnToEditor=null;
      if(!fromStreet)toggleWalking();
      interior.resume(viewedFloor);
    };
  };
  const prior=paused;paused=true;
  interior.open(c,getBuilding(c).name,rooms=>{
    const r=sim.decorate(c.x,c.z,rooms);
    if(!r.ok){interior.hint(r.message);return false}
    updateEditButtons();updateUI();
    if(!save())toast('当前浏览器空间不足，请在城市档案导出城市。',true);
    return true;
  },()=>{
    paused=prior;keys.clear();pipeline.resetHistory();
    if(fromStreet)visit.place(c,c.rooms,interior.floor,null,false);
  });
  if(floor!==1){interior.floor=floor;interior.build()}
}
function furnishNearby(){
  const c=selectedBuilding();
  openRoom(habitable(c)?c:nearby(sim,c?.x??target.x,c?.z??target.z,habitable).cell);
}
let returnToEditor=null;
const explore=new Explore(scene,canvas,sim,obstacles,c=>visit.arrive(c),toggleWalking,showGraphics);
const visit=explore.visit=new Visit(explore,()=>cityBatch,(c,f)=>{
  if(returnToEditor)returnToEditor();else openRoom(c,f);
},text=>toast(text,true));
const daily=new DailyPanel(scene,sim,{
  open(){toggleTraffic(false);studio.closeCatalog();cancelGesture();stopFollowing();$('#inspection').classList.add('hidden')},
  focus(){stopFollowing();zoom=6.7;tilt=.88},
  pan(p){target.set(p.x,0,p.z);updateCamera()},
  sun(hour){solarHour=hour;dayCycle=true;updateEnvironment(0,true);if(paused)togglePause()},
  enter(c){
    if(!explore.start(c.x,c.z))return;
    toggleNear();physicalWater.camera=explore.stride.camera;visit.arrive(c);
  }
});
function toggleWalking(){
  if(returnToEditor){returnToEditor();return}
  if(explore.active){
    explore.stop();physicalWater.camera=camera;
    walkers.dirty=true;toggleNear();return;
  }
  const c=selectedBuilding(),x=c?.x??target.x,z=c?.z??target.z;
  if(!explore.start(x,z)){toast('需要先铺设道路。',true);return}
  if(!oldView)toggleNear();
  physicalWater.camera=explore.stride.camera;
}
$('#room-btn').onclick=furnishNearby;
$('#walk-btn').onclick=$('#near-walk').onclick=toggleWalking;
if(sim.lanwan){
  const stops=[
    ['河湾酒店',14,16],['空中花园',14,12],['西关庭院',4,6],['湖心公园',9,12],
    ['东岸度假区',26,18],['南部工坊',11,27],['体育中心',7,24],['花园公馆',24,12]
  ];
  const guide=document.createElement('button');
  guide.id='guide';guide.textContent='澜湾导览';$('#life-btn').after(guide);
  guide.onclick=()=>{
    daily.toggle(false);toggleTraffic(false);
    modal('澜湾 · 两岸漫游',`<p>选择街区定位，在酒店或住宅内可乘电梯登高。按 F 返回城市。</p><div id="bay-stops">${stops.map(([label,x,z],i)=>`<div><b>${label}</b><button data-stop="${i}">定位</button>${habitable(sim.cell(x,z))?`<button data-visit="${i}">进楼</button>`:''}</div>`).join('')}</div><button class="secondary-button" id="bay-goals">全部里程碑 ↗</button>`);
    $('#bay-goals').onclick=()=>$('#goals-btn').click();
    $('#bay-stops').onclick=e=>{
      const {stop,visit:enter}=e.target.dataset;
      const item=stops[stop??enter];if(!item)return;
      const [,x,z]=item,c=sim.resolveCell(x,z);
      closeModal();setTool('inspect');target.set(x,0,z);zoom=4.2;updateCamera();
      if(enter!=null&&habitable(c))daily.actions.enter(c);else inspect(c);
    };
  };
  const old=$('#goals-btn');const shortcut=guide.cloneNode(true);
  shortcut.id='guide-open';shortcut.onclick=guide.onclick;old.before(shortcut);
}
const keys=new Set();window.addEventListener('keydown',e=>{if(e.target.closest('dialog')||interior?.dialog.open)return;
if($('#modal').classList.contains('hidden')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,textarea,select')){
 const k=e.key.toLowerCase();
 if(!oldView&&k==='l'){if(!e.repeat)daily.toggle();return}
 if(k==='escape'&&daily.open){daily.toggle(false);return}
 if(k==='f'||explore.active&&k==='escape'){e.preventDefault();if(!e.repeat)toggleWalking();return}
 if(k==='i'){if(!e.repeat){if(visit.cell)visit.leave();else if(explore.active)explore.enter();else furnishNearby()}return}
 if(explore.active){
   e.preventDefault();
   if(visit.cell&&!e.repeat&&['[',']'].includes(k)){visit.travel(visit.floor+(k===']'?1:-1),true);return}
   if(k==='g'&&!e.repeat){explore.stride.keys.clear();showGraphics()}
   else if(k===' '&&!e.repeat)togglePause();
   else explore.stride.keys.add(k);
   return;
 }
}
if(e.key==='Escape'&&!$('#modal').classList.contains('hidden')){closeModal();return}
if($('#modal').classList.contains('hidden')&&e.key.toLowerCase()==='v'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.matches('input,textarea,select')){
 if(!e.repeat)toggleNear();return;
}
if(oldView&&e.key==='Escape'){toggleNear();return}
if(oldView&&!['w','a','s','d','q','e','g','h',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))return;
if(e.key==='Escape'){closeModal();toggleTraffic(false);setTool('inspect');$('#inspection').classList.add('hidden');return}if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;if(!$('#modal').classList.contains('hidden'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();performEdit(e.shiftKey?'redo':'undo');return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();performEdit('redo');return}keys.add(e.key.toLowerCase());if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();if(e.repeat)return;const t=Object.keys(TYPES).find(t=>TYPES[t].shortcut===e.key);if(t)setTool(t);if(e.key===' '){e.preventDefault();togglePause()}if(e.key.toLowerCase()==='q'){yaw+=Math.PI/4;updateCamera()}if(e.key.toLowerCase()==='e'){yaw-=Math.PI/4;updateCamera()}if(e.key.toLowerCase()==='h')resetView();if(e.key.toLowerCase()==='g')showGraphics();if(e.key.toLowerCase()==='b')$('#catalog-btn').click();if(e.key.toLowerCase()==='t')toggleTraffic();if(e.key.toLowerCase()==='j')showCommissions();if(e.key.toLowerCase()==='p')showTransit();});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();dragging=null;pointers.clear();clearRoadPreview()});
function resetView(){if(oldView)toggleNear();stopFollowing();yaw=Math.PI/4;tilt=.69;zoom=fitZoom();target.set(15.5,0,15.5);updateCamera()}
function drawMinimap(){const context=$('#minimap').getContext('2d');for(const c of sim.cells){context.fillStyle=c.type?{road:'#d9d6b7',residential:'#6a9662',commercial:'#539da6',industrial:'#c99e68',park:'#438767',power:'#e7cc7c',water:'#75b8bf'}[c.type]||'#b89072':c.terrain==='water'?'#77b7c2':'#afc49b';context.fillRect(c.x*4,c.z*4,4,4)}context.fillStyle='#faf6d7';context.fillRect(0,17*4,4,4);}
function updateUI(){updateBusUI();const stats=sim.getStats();updateCommissionTracker();$('#money').innerHTML=Math.round(sim.money).toLocaleString('en-US')+'<span>₵</span>';const net=sim.income-sim.expenses;$('#income').textContent=`${net>=0?'+':''}${Math.round(net)} / 天`;$('#income').style.color=net<0?'#ffae91':'';$('#population').textContent=sim.population.toLocaleString('en-US');$('#happiness').innerHTML=Math.round(sim.happiness)+'<span>%</span>';$('#happy-label').textContent=sim.happiness>75?'这里值得安家':sim.happiness>45?'还可以更美好':'居民需要你的帮助';$('#date').textContent=`第 ${String(sim.day).padStart(3,'0')} 天`;$('#power-label').textContent=`${sim.powerUsed} / ${sim.powerCapacity}`;$('#water-label').textContent=`${sim.waterUsed} / ${sim.waterCapacity}`;$('#power-bar').style.width=Math.min(100,sim.powerUsed/Math.max(1,sim.powerCapacity)*100)+'%';$('#water-bar').style.width=Math.min(100,sim.waterUsed/Math.max(1,sim.waterCapacity)*100)+'%';$('#power-bar').style.background=sim.powerUsed>sim.powerCapacity?'#ce8974':'';$('#water-bar').style.background=sim.waterUsed>sim.waterCapacity?'#ce8974':'';const demand=stats.demand||sim.demand||{residential:75,commercial:50,industrial:40};['residential','commercial','industrial'].forEach((t,i)=>$('#demand-'+['r','c','i'][i]).style.height=Math.max(5,demand[t])+'%');const goals=sim.goals(),goal=goals.find(g=>!g.done)||goals[goals.length-1];$('#goal-title').textContent=goal.title;$('#goal-description').textContent=goal.description.replace(/，奖励.*$/,'');$('#goal-progress').style.width=Math.min(100,goal.progress/goal.target*100)+'%';$('#goal-count').textContent=`${goal.progress} / ${goal.target} 位居民`;$('#goal-badge').textContent=String(goals.indexOf(goal)+1).padStart(2,'0');if(sim.powerUsed>sim.powerCapacity)$('#advisor-text').textContent='用电需求超过了供应。再建一座发电站，让城市继续成长。';else if(sim.waterUsed>sim.waterCapacity)$('#advisor-text').textContent='有居民缺水了。在道路边增设水务站吧。';else if(sim.jobs<sim.population*.5)$('#advisor-text').textContent='居民需要更多工作。建一些商业或工业街区，带来新的机会。';else $('#advisor-text').textContent=sim.lanwan?'按 L 跟随居民出行，或从澜湾导览进入河湾酒店。':'沿着道路规划住宅，再为新邻居建一座公园吧。';
if(sim.lanwan){$('#goal-title').textContent='澜湾大都会';$('#goal-description').textContent=stats.buildingCount+' 栋建筑 · '+stats.connectedRoads+' 格道路';$('#goal-count').textContent=sim.transit.riders+' 公交人次 / 天';$('#goal-badge').textContent='湾';}if(selectedCell&&!$('#inspection').classList.contains('hidden'))inspect(sim.cell(selectedCell.x,selectedCell.z));}
function togglePause(){paused=!paused;$('#pause-btn').innerHTML=icon(paused?'play':'pause');$('#pause-btn').setAttribute('aria-label',paused?'继续模拟':'暂停模拟');toast(paused?'时间暂停了，慢慢规划你的小城。':'城市正在生长。');}
function save(manual=false){const ok=sim.save();lastSave=performance.now();$('#save-status').textContent=ok?`已存档 · 第 ${sim.day} 天`:'当前浏览器无法保存存档';if(manual)toast(ok?'城市已保存，下次回来继续建设。':'浏览器存储不可用，请保留当前页面。',!ok);return ok;}
let modalWasPaused=false,lastFocus=null;
function modal(title,html){$('#modal').querySelector('.modal').classList.remove('commission-modal','bus-modal');if($('#modal').classList.contains('hidden')){lastFocus=document.activeElement;modalWasPaused=paused;}paused=true;keys.clear();cancelGesture();$('#modal-title').textContent=title;$('#modal-content').innerHTML=html;$('#modal').classList.remove('hidden');$('#close-modal').focus();}
function closeModal(){if($('#modal').classList.contains('hidden'))return;$('#modal').classList.add('hidden');paused=modalWasPaused;lastFocus?.focus()}
$('#modal').addEventListener('keydown',e=>{if(e.key!=='Tab')return;const items=[...$('#modal').querySelectorAll('button:not(:disabled):not([hidden]),input,summary,[tabindex="0"]')],first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
function showHelp(){modal('欢迎来到方寸湾。',`<p>你是这座河湾小城的新市长。从一条道路、一间住宅开始，把自己的想象建成一座有生活的城市。</p><p>点选住宅或商店按 I 布置室内。按 F 进入步行，WASD 移动，拖动环视，靠近建筑按 I 进楼。进楼可临窗、用 [ ] 走楼梯或选电梯层数，I 出楼。按 C 切换纯景模式，按 L 打开居民日常，跟随居民上班、购物、回家。切换时段会开启连续昼夜，固定光影时作息钟独立运行。</p><div class="help-grid"><div class="help-item"><b>01 / 连通街区</b><span>选择道路，按住左键拖动铺设。道路需连通地图西侧的城市入口；跨河会自动修桥。</span></div><div class="help-item"><b>02 / 让生活发生</b><span>打开建造目录选择20种建筑；DIY 工坊可逐层拼装住宅与商业建筑。选中地块按 V 进入街巷近景，再按 V 返回。学校、医院及公园各有服务范围。</span></div><div class="help-item"><b>03 / 掌控你的视角</b><span>右键拖动旋转 · 滚轮缩放<br>WASD / 拖动空白处平移<br>Q / E 旋转 · H 恢复视角</span></div><div class="help-item"><b>04 / 留一点时间</b><span>每 8 秒结算一天。空格暂停；B 建筑目录；G 光影设置；Ctrl/⌘ Z 撤销。T 交通观察与拥堵图层；J 城市委托；P 规划公交线路。触屏：单指平移，双指缩放。</span></div></div><p style="font-size:10px">进度保存在当前浏览器。工业会影响附近住宅，税率过高也会影响幸福。完成里程碑可获得资金奖励。</p><div class="modal-footer"><button class="primary-button" id="start-playing">开始建设 →</button><button class="secondary-button" id="reset-city">重新开局</button></div>`);$('#start-playing').onclick=closeModal;$('#reset-city').onclick=()=>{modal('重新开始一座小城？','<p>这会替换此浏览器中的现有城市进度，恢复本地图的初始状态和建设资金。</p><div class="modal-footer"><button class="primary-button" id="confirm-reset">确认重新开局</button><button class="secondary-button" id="cancel-reset">保留我的城市</button></div>');$('#cancel-reset').onclick=closeModal;$('#confirm-reset').onclick=()=>{sim.reset();traffic.reset();stopFollowing();accumulator=0;oldPopulation=sim.population;document.querySelectorAll('[data-speed]').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===1));selectedCell=null;$('#inspection').classList.add('hidden');rebuildCity();updateUI();updateEditButtons();resetView();modalWasPaused=false;closeModal();$('#pause-btn').innerHTML=icon('pause');save();toast('新的一天，新的可能。欢迎回到方寸湾！')}}}
function updateCommissionTracker(){
 const a=sim.commissions.active,board=sim.commissionBoard(),p=board.find(p=>p.active);
 $('#commissions-btn').textContent=a?.status==='ready'?'✦ 委托可领奖':'城市委托';
 const tracker=$('#commission-tracker');tracker.classList.toggle('hidden',!a);
 if(p)tracker.textContent=a.status==='ready'?`${p.title} · 点击领取 ₵${p.reward}`:`${p.title} · 连续达标 ${a.streak}/${p.hold} 天 · 剩余 ${p.remaining} 天`;
}
function showCommissions(){
 const state=sim.commissions,board=sim.commissionBoard(),last=state.last;
 const recent=last?`上次委托：${board.find(p=>p.id===last.id).title} · ${{expired:'到期未完成',abandoned:'已放弃',claimed:'奖金已领取'}[last.outcome]} · 第 ${last.day} 天`:'';
 modal('选择小城的下一步',`<div class="commissions"><p>一次选择一项委托。所有条件连续满足3个结算日即可领奖，每项奖金只能领取一次。查看此面板时城市暂停，关闭后继续原来的速度。</p><div class="commission-summary">已完成 ${state.completed.length} / ${board.length} 项 · ${recent||'从一种发展方向开始。'}</div><div class="commission-grid">${board.map(p=>`<article class="commission-card ${p.active?'is-active':''}"><div class="commission-tag">${p.theme} · ${p.done?'已领奖':p.active?.status==='ready'?'待领奖':p.active?'进行中':p.days+'天期限'}</div><h3>${p.title}<span>₵${p.reward.toLocaleString()}</span></h3><p>${p.description}</p>${p.done?'<p>奖金已存入城市账户。这项委托已永久完成。</p>':`<ul>${p.requirements.map(r=>`<li><span>${r.met?'✓':'○'} ${r.label}</span><b>${r.value} / ${r.target}</b></li>`).join('')}</ul>`}<p class="commission-hint">${p.hint}</p>${p.active?`<div class="commission-streak">连续达标 ${p.active.streak} / ${p.hold} 天${p.active.status==='running'?` · 剩余 ${p.remaining} 天`:''}</div>`:''}${p.done?'<button disabled>已完成并领奖</button>':p.active?.status==='ready'?`<button data-commission="claim" data-id="${p.id}">领取 ₵${p.reward}</button>`:p.active?`<button data-commission="abandon" data-id="${p.id}">放弃此委托</button>`:`<button data-commission="accept" data-id="${p.id}" ${state.active?'disabled':''}>${state.active?'先完成当前委托':'接取委托'}</button>`}</article>`).join('')}</div><p class="commission-footnote">新增数量以接取时为基准，只统计连通建筑。任一条件未达标会清零连续天数；到期未完成不扣款，可重新挑战。委托进度随城市存档保存。</p><button id="commission-return" class="primary-button">返回城市建设</button></div>`);
 $('#modal').querySelector('.modal').classList.add('commission-modal');
 $('#commission-return').onclick=closeModal;
 $('#modal-content').querySelectorAll('[data-commission]').forEach(b=>b.onclick=()=>{
   const action=b.dataset.commission,id=b.dataset.id;
   if(action==='abandon'){
     modal('放弃当前委托？','<p>这次连续达标进度将清空，已建成的建筑和资金保留。之后可以重新接取。</p><div class="modal-footer"><button id="confirm-abandon" class="primary-button">确认放弃</button><button id="keep-commission" class="secondary-button">继续挑战</button></div>');
     $('#keep-commission').onclick=showCommissions;$('#confirm-abandon').onclick=()=>{const r=sim.manageCommission(action,id);toast(r.message,!r.ok);updateUI();showCommissions();};return;
   }
   const r=sim.manageCommission(action,id);toast(r.message,!r.ok);updateUI();if(r.ok&&action==='accept')closeModal();else showCommissions();
 });
}
$('#commissions-btn').onclick=showCommissions;$('#commission-tracker').onclick=showCommissions;
function showBudget(){const stats=sim.getStats();modal('让城市良性生长。',`<p>每天的税收用于公共设施维护。适当的税率让居民愿意留下，也让城市有钱建设。</p><div class="budget-row"><span>每日收入（含票款）</span><b>+₵ ${Math.round(sim.income)}</b></div><div class="budget-row"><span>每日支出（含公交）</span><b>−₵ ${Math.round(sim.expenses)}</b></div><div class="budget-row"><span>每日结余</span><b id="budget-net">₵ ${Math.round(sim.income-sim.expenses)}</b></div><div class="budget-row"><span>其中 · 公交票款 / 运营成本</span><b>₵ ${sim.transit.revenue} / ₵ ${sim.transit.cost}</b></div><div class="service-metrics"><h3>城市服务与发展</h3><div class="service-summary">就业 ${stats.employed} / ${stats.jobs} · 游客 ${stats.tourists} · 地价指数 ${Math.round(stats.landValue)}</div>${Object.entries({education:'教育',health:'医疗',safety:'消防',security:'治安',culture:'文化',recreation:'文体'}).map(([k,label])=>`<div class="service-row"><span>${label}</span><div><i style="width:${stats.serviceCoverage[k]||0}%"></i></div><b>${Math.round(stats.serviceCoverage[k]||0)}%</b><small>${stats.serviceUsage[k]||0} / ${stats.serviceCapacity[k]||0} 人</small></div>`).join('')}</div><div class="tax-control"><label for="tax-slider">城市统一税率 <b id="tax-value">${sim.tax}%</b></label><input id="tax-slider" type="range" min="5" max="18" step="1" value="${sim.tax}"><small>建议 7–12%。更高的税率会降低幸福感和人口增速。</small></div><div class="modal-footer"><button class="primary-button" id="budget-done">完成调整</button></div>`);$('#tax-slider').oninput=e=>{sim.setTax(Number(e.target.value));$('#tax-value').textContent=sim.tax+'%';$('#budget-net').textContent=`₵ ${Math.round(sim.income-sim.expenses)}`;const bs=$('#modal-content').querySelectorAll('.budget-row b');bs[0].textContent=`+₵ ${Math.round(sim.income)}`;bs[3].textContent=`₵ ${sim.transit.revenue} / ₵ ${sim.transit.cost}`;bs[1].textContent=`−₵ ${Math.round(sim.expenses)}`;updateUI()};$('#budget-done').onclick=()=>{save();closeModal()}}
$('#toolbar').onclick=e=>{const b=e.target.closest('[data-tool]');if(b)setTool(b.dataset.tool)};$('#pause-btn').onclick=togglePause;document.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{sim.speed=Number(b.dataset.speed);if(paused)togglePause();document.querySelectorAll('[data-speed]').forEach(x=>x.classList.toggle('active',x===b));toast(`时间速度 · ${sim.speed}×`)});
$('#save-btn').onclick=()=>save(true);$('#help-btn').onclick=showHelp;$('#close-modal').onclick=closeModal;$('#modal').onclick=e=>{if(e.target===$('#modal'))closeModal()};$('#budget-btn').onclick=showBudget;$('#goals-btn').onclick=()=>modal('城市里程碑','<p>让每一位居民安居乐业。达到人口目标即可获得建设奖励。</p>'+sim.goals().map((g,i)=>`<div class="goal-row"><span class="goal-number">${g.done?'✓':String(i+1).padStart(2,'0')}</span><div><h3>${g.title}</h3><p>${g.description}</p></div><strong>${g.done?'已达成':`${Math.min(g.progress,g.target)}/${g.target}`}</strong></div>`).join(''));
$('#rotate-left').onclick=()=>{yaw+=Math.PI/4;updateCamera()};$('#rotate-right').onclick=()=>{yaw-=Math.PI/4;updateCamera()};$('#zoom-in').onclick=()=>{zoom=Math.min(10,zoom*1.2);updateCamera()};$('#zoom-out').onclick=()=>{zoom=Math.max(Math.min(.62,fitZoom()),zoom/1.2);updateCamera()};$('#reset-view').onclick=resetView;$('#dismiss-advisor').onclick=()=>$('.advisor').classList.add('hidden');$('#close-inspection').onclick=()=>$('#inspection').classList.add('hidden');$('#minimap').onclick=e=>{const r=e.target.getBoundingClientRect();target.x=(e.clientX-r.left)/r.width*SIZE;target.z=(e.clientY-r.top)/r.height*SIZE;updateCamera()};
let ambientNodes=[];$('#sound-btn').onclick=async()=>{sound=!sound;if(sound){if(!audioContext)audioContext=new (window.AudioContext||window.webkitAudioContext)();await audioContext.resume();[130.81,164.81,196].forEach((freq,i)=>{const o=audioContext.createOscillator(),gain=audioContext.createGain();o.type='sine';o.frequency.value=freq;gain.gain.value=.009;o.connect(gain).connect(audioContext.destination);o.start();ambientNodes.push(o)});ding()}else{ambientNodes.forEach(o=>o.stop());ambientNodes=[]}$('#sound-btn').innerHTML=icon(sound?'sound':'soundOff');$('#sound-btn').setAttribute('aria-label',sound?'关闭环境音':'开启环境音');toast(sound?'轻柔环境音已开启':'环境音已关闭')};
let resizeFrame;
function resizeView(){
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{
    const ratio=Math.min(devicePixelRatio,1.5);
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth,innerHeight);pipeline.setSize(innerWidth,innerHeight);
    updateCamera();pipeline.resetHistory();
  });
}
window.addEventListener('resize',resizeView);
window.visualViewport?.addEventListener('resize',resizeView);
window.addEventListener('beforeunload',()=>sim.save());
updateUI();setTool('inspect');document.querySelectorAll('[data-speed]').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===sim.speed));

let perfLast=performance.now(),perfWindow=performance.now(),perfFrames=0,displayFps=0;
function updateStreetLights(night){
 street.night.value=night;
 for(const light of streetLights)light.intensity=light.userData.active?night*.75:0;
}
function persistGraphics(){try{localStorage.setItem('pixel-bay-graphics-v2',JSON.stringify(graphics))}catch{}}
function applyGraphics(){
 const p=lighting.setTime(solarHour,graphics.realistic);setMaterialLighting({night:graphics.realistic?p.night:0,wetness:graphics.realistic?p.wetness:0});
 updateStreetLights(graphics.realistic?p.night:0);setDesignerLighting({night:graphics.realistic?p.night:0,wetness:graphics.realistic?p.wetness:0});
 pipeline.setQuality(graphics.quality);pipeline.setOptions({enabled:graphics.realistic,look:graphics.look,temporal:graphics.temporal,ao:graphics.ao?.95:0,gi:graphics.ao?.65:0,bloom:graphics.bloom?.9:0,sharpen:.58,exposure:p.exposure});
 physicalWater.setQuality(graphics.quality);physicalWater.setEnabled(graphics.realistic&&graphics.reflections);
 for(const m of materialCache.values()){if(m.userData.surface==='asphalt'){m.roughness=graphics.realistic?.85-p.wetness*.68:1;m.clearcoat=graphics.realistic?.12+p.wetness*.7:0;}if(m.emissive.getHex()!==0)m.emissiveIntensity=graphics.realistic?.25+p.night*2:0;}
 document.body.classList.toggle('realistic',graphics.realistic);document.body.dataset.light=graphics.preset;
 $('#light-label').textContent=graphics.realistic?`${p.time} · ${p.label}`:'基础光照';
 $('#render-label').textContent=graphics.realistic?'写实光影':'基础光照';
 $('#scene-time').innerHTML=`<i class="sun"></i>${graphics.realistic?p.label:'春日'} · 晴`;
 updateCamera();pipeline.resetHistory();persistGraphics();
}
function updateRenderStatus(now){
 perfFrames++;if(now-perfWindow>1000){displayFps=Math.round(perfFrames*1000/(now-perfWindow));perfFrames=0;perfWindow=now;const info=pipeline.getInfo();$('#render-fps').textContent=`${displayFps} FPS`;const meter=$('#graphics-meter');if(meter)meter.textContent=`${info.width||'—'} × ${info.height||'—'} 渲染 · ${displayFps} FPS`;}
}
function showGraphics(){
 const qualityLabels={performance:'流畅',balanced:'均衡',high:'精细'};
 modal('光影与画质',`<p>保留像素轮廓，观察光线在玻璃、石材与河面上的真实变化。</p>
 <div class="graphics-section"><label>光照时刻</label><div class="graphics-segments">${Object.entries(LIGHT_PRESETS).map(([key,p])=>`<button data-light="${key}" class="${graphics.preset===key?'active':''}"><b>${p.time}</b><span>${p.label}</span></button>`).join('')}</div></div>
 <div class="graphics-section"><label>俯瞰色调</label><div class="graphics-segments">${Object.entries(looks).map(([key,title])=>`<button data-look="${key}" aria-pressed="${graphics.look===key}" class="${graphics.look===key?'active':''}">${title}</button>`).join('')}</div></div>
 <div class="day-cycle-controls"><label><input type="checkbox" id="day-cycle" ${dayCycle?'checked':''}> 连续昼夜循环</label><span>1× 下 10 分钟 / 日</span></div><label class="solar-time-control" for="solar-slider">时刻 <span id="solar-hour">${String(Math.floor(solarHour)).padStart(2,'0')}:${String(Math.floor(solarHour%1*60)).padStart(2,'0')}</span><input type="range" id="solar-slider" min="0" max="23.99" step="0.01" value="${solarHour}"></label><div class="graphics-section"><label>画质与性能 <span id="graphics-meter">正在采样帧率</span></label><div class="graphics-segments quality">${Object.entries(qualityLabels).map(([key,label])=>`<button data-quality="${key}" class="${graphics.quality===key?'active':''}">${label}<small>${{performance:'较低内部像素 · 重建',balanced:'均衡内部像素 · 重建',high:'精细采样 · 重建'}[key]}</small></button>`).join('')}</div></div>
 <div class="graphics-switches">${[['realistic','写实光影','物理材质、天空照明与电影色调'],['temporal','时域超采样重建','多帧采样 + 历史重投影，稳定细小边缘'],['ao','接触阴影与间接光','增强楼宇、街道与树木的空间关系'],['reflections','河面真实反射','镜像相机渲染 + Fresnel 水面反射'],['bloom','柔和高光','保留亮部细节，轻微扩散窗灯与日光']].map(([key,title,desc])=>`<label class="graphics-switch"><div><b>${title}</b><small>${desc}</small></div><input type="checkbox" data-graphics="${key}" ${graphics[key]?'checked':''}><span class="switch-track"></span></label>`).join('')}</div>
 <p class="graphics-note">浏览器混合渲染实验：PBR、平面反射、屏幕空间间接光与时域重建。不是完整路径追踪，也不使用 NVIDIA DLSS。</p><div class="modal-footer"><button class="primary-button" id="graphics-done">回到城市 →</button></div>`);
 document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{
   graphics.look=b.dataset.look;graphics.realistic=true;applyGraphics();
   $('[data-graphics="realistic"]').checked=true;
   document.querySelectorAll('[data-look]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});
 });
 $('#graphics-done').onclick=closeModal;$('#day-cycle').onchange=e=>{dayCycle=e.target.checked;if(dayCycle)daily.life.setHour(solarHour);};$('#solar-slider').oninput=e=>{solarHour=Number(e.target.value);dayCycle=false;$('#day-cycle').checked=false;updateEnvironment(0,true);$('#solar-hour').textContent=solarTimeLabel();};
 $('#modal-content').querySelectorAll('button[data-light]').forEach(b=>b.onclick=()=>{graphics.preset=b.dataset.light;solarHour={morning:8.5,golden:17.5,blue:19.25}[graphics.preset];dayCycle=false;graphics.realistic=true;applyGraphics();$('#day-cycle').checked=false;$('#solar-slider').value=solarHour;$('#solar-hour').textContent=solarTimeLabel();$('#modal-content').querySelectorAll('button[data-light]').forEach(x=>x.classList.toggle('active',x===b));$('[data-graphics="realistic"]').checked=true;});
 document.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>{graphics.quality=b.dataset.quality;applyGraphics();document.querySelectorAll('[data-quality]').forEach(x=>x.classList.toggle('active',x===b));});
 document.querySelectorAll('[data-graphics]').forEach(b=>b.onchange=()=>{graphics[b.dataset.graphics]=b.checked;applyGraphics();});
}
$('#graphics-btn').innerHTML=icon('camera');$('#graphics-btn').onclick=showGraphics;$('#light-chip').onclick=showGraphics;
applyGraphics();
function updateEditButtons(){if($('#undo-btn'))$('#undo-btn').disabled=!sim.canUndo;if($('#redo-btn'))$('#redo-btn').disabled=!sim.canRedo;}
function performEdit(action){cancelGesture();const r=sim[action]();toast(r.message,!r.ok);if(r.changed){buildDirty=true;selectedCell=null;$('#inspection').classList.add('hidden');updateUI();updateEditButtons();}}
function restoreCity(data){const previousCity=sim.exportState();const r=sim.importState(data);toast(r.message,!r.ok);if(r.ok){try{localStorage.setItem(sim.prefix+'pixel-bay-before-import',JSON.stringify(previousCity));}catch{}document.querySelectorAll('[data-speed]').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===sim.speed));selectedCell=null;$('#inspection').classList.add('hidden');buildDirty=true;traffic.reset();stopFollowing();oldPopulation=sim.population;accumulator=0;updateUI();updateEditButtons();closeModal();}}
function showArchives(){
 let slots=[];try{const v=JSON.parse(localStorage.getItem(sim.prefix+'pixel-bay-slots-v1')||'[]');if(Array.isArray(v))slots=v.slice(0,3);}catch{}
 modal('城市档案',`<p>自动存档保留当前城市。另存为城市档案，或导出文件备份与分享。</p><div class="archive-slots">${Array.from({length:3},(_,i)=>{const item=slots[i];return `<div class="archive-slot"><div><b>城市档案 ${String(i+1).padStart(2,'0')}</b><small>${item?`${escText(item.population||0)} 位居民 · 第 ${escText(item.day||1)} 天<br>${escText(item.time||'')}`:'空档案 · 等待一座新城'}</small></div><button data-save-slot="${i}">${item?'覆盖保存':'存入城市'}</button>${item?`<button data-load-slot="${i}">载入</button>`:''}</div>`}).join('')}</div><div class="archive-file-actions"><button id="export-city" class="secondary-button">导出城市 JSON</button><button id="import-city" class="secondary-button">导入城市 JSON</button><input type="file" accept=".json,application/json" id="city-file" hidden></div><p class="graphics-note">档案与蓝图保存在此浏览器。导出文件可跨设备迁移。载入前会在本地保留一份恢复备份。</p><div class="modal-footer"><button class="primary-button" id="archives-done">回到城市</button><button class="secondary-button" id="restore-backup">恢复载入前备份</button></div>`);
 $('#archives-done').onclick=closeModal;$('#export-city').onclick=()=>downloadJSON(sim.exportState(),'pixel-bay-city.json');
 document.querySelectorAll('[data-save-slot]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.saveSlot);const store=()=>{slots[i]={time:new Date().toLocaleString('zh-CN',{timeZone:'Asia/Singapore'}),population:sim.population,day:sim.day,data:sim.exportState()};try{localStorage.setItem(sim.prefix+'pixel-bay-slots-v1',JSON.stringify(slots));toast('城市档案已保存');showArchives()}catch{toast('浏览器存储不足，请导出城市文件。',true)}};if(slots[i]){modal('覆盖这份城市档案？','<p>当前城市将写入这个档位。</p><div class="modal-footer"><button id="confirm-slot" class="primary-button">覆盖保存</button><button id="cancel-slot" class="secondary-button">取消</button></div>');$('#confirm-slot').onclick=store;$('#cancel-slot').onclick=showArchives;}else store();});
 const confirmLoad=(data)=>{modal('载入这座城市？','<p>当前城市会先保留恢复备份，再切换到选中的档案。</p><div class="modal-footer"><button id="confirm-load" class="primary-button">载入城市</button><button id="cancel-load" class="secondary-button">保留当前城市</button></div>');$('#confirm-load').onclick=()=>restoreCity(data);$('#cancel-load').onclick=showArchives;};
 document.querySelectorAll('[data-load-slot]').forEach(b=>b.onclick=()=>confirmLoad(slots[Number(b.dataset.loadSlot)].data));
 const file=$('#city-file');$('#import-city').onclick=()=>file.click();file.onchange=async()=>{const f=file.files?.[0];file.value='';if(!f)return;try{if(f.size>8000000)throw new Error('城市文件过大');const data=JSON.parse(await f.text());confirmLoad(data)}catch{toast('无法读取城市文件，请检查 JSON 格式。',true)}};
 $('#restore-backup').onclick=()=>{try{const data=JSON.parse(localStorage.getItem(sim.prefix+'pixel-bay-before-import')||'null');if(!data){toast('还没有恢复备份');return}confirmLoad(data)}catch{toast('恢复备份不可用',true)}};
}
function escText(text){return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function showTerrain(){modal('编辑地形','<p>在空地开挖水体，或将河面填为可建设土地。已占用地块需要先拆除。</p><div class="terrain-options"><button id="terrain-land"><b>▧ 填海造陆</b><span>水域 → 陆地 · ₵80 / 格</span></button><button id="terrain-water"><b>≈ 开挖水域</b><span>陆地 → 水域 · ₵50 / 格</span></button></div><p class="graphics-note">地形改动支持撤销与重做。道路仍可跨水自动建桥。</p>');for(const type of ['land','water'])$('#terrain-'+type).onclick=()=>{setTool('inspect');terrainTool=type;document.body.dataset.tool='terrain';$('#tool-name').textContent=type==='land'?'填海造陆':'开挖水域';$('#tool-desc').textContent='点击空闲地块 · 可撤销';$('#tool-cost').textContent=`₵ ${type==='land'?80:50} / 格`;closeModal();toast('地形工具已选择，点击地图开始编辑。')};}
studio=new BuildStudio({scene,onSelect:d=>{setTool(BUILDINGS[d.catalogId].baseType,d);},onMessage:toast});
studio.onPause=on=>{if(on){studioWasPaused=paused;paused=true;keys.clear();cancelGesture();}else paused=studioWasPaused;};
$('#catalog-btn').onclick=()=>{daily.toggle(false);toggleTraffic(false);studio.toggleCatalog();};$('#studio-btn').onclick=()=>studio.open(activeDesign);$('#terrain-btn').onclick=showTerrain;$('#undo-btn').onclick=()=>performEdit('undo');$('#redo-btn').onclick=()=>performEdit('redo');$('#archives-btn').onclick=showArchives;
$('#traffic-btn').onclick=()=>toggleTraffic();$('#traffic-close').onclick=()=>toggleTraffic(false);
$('#traffic-overlay').onchange=e=>trafficView.setOverlay(e.target.checked);$('#traffic-follow').onclick=()=>followTraffic();$('#traffic-next').onclick=()=>followTraffic(true);
$('#traffic-hotspots').onclick=e=>{const b=e.target.closest('[data-traffic-road]');if(!b)return;const c=sim.cells[Number(b.dataset.trafficRoad)];setTool('inspect');target.set(c.x,0,c.z);zoom=Math.max(zoom,1.8);updateCamera();inspect(c);};
updateEditButtons();updateTrafficUI();
installHud({
  lanwan:sim.lanwan,
  closePanels(){daily.toggle(false);toggleTraffic(false);studio.closeCatalog();cancelGesture()},
  closeInspection(){$('#inspection').classList.add('hidden')},
  clearTool(){setTool('inspect')}
});
updateCamera();

function solarTimeLabel(){return `${String(Math.floor(solarHour)).padStart(2,'0')}:${String(Math.floor((solarHour%1)*60)).padStart(2,'0')}`;}
function updateEnvironment(dt,force=false){if(dayCycle&&!paused)solarHour=daily.life.hour;environmentTick+=dt;if(!force&&environmentTick<.25)return;environmentTick=0;if(!graphics.realistic)return;const p=lighting.setTime(solarHour,true);pipeline.setOptions({exposure:p.exposure});setMaterialLighting({night:p.night,wetness:p.wetness});setDesignerLighting({night:p.night,wetness:p.wetness});updateStreetLights(p.night);for(const m of materialCache.values()){if(m.userData.surface==='asphalt'){m.roughness=.85-p.wetness*.68;m.clearcoat=.12+p.wetness*.7;}if(m.emissive.getHex()!==0)m.emissiveIntensity=.25+p.night*2;}$('#light-label').textContent=`${solarTimeLabel()} · ${p.label}`;$('#scene-time').innerHTML=`<i class="sun"></i>${p.label} · 晴`;if(force)pipeline.resetHistory();}
const walkFog=new THREE.FogExp2(0xc4d9db,.062);
let previous=performance.now(),accumulator=0,oldPopulation=sim.population,frameCount=0;function frame(now){requestAnimationFrame(frame);const dt=Math.min(.08,(now-previous)/1000);previous=now;if(interior?.dialog.open){interior.frame(dt);return}const f=dt*7/zoom;if(keys.has('w')||keys.has('arrowup'))moveCamera(-Math.sin(yaw)*f,-Math.cos(yaw)*f);if(keys.has('s')||keys.has('arrowdown'))moveCamera(Math.sin(yaw)*f,Math.cos(yaw)*f);if(keys.has('a')||keys.has('arrowleft'))moveCamera(-Math.cos(yaw)*f,Math.sin(yaw)*f);if(keys.has('d')||keys.has('arrowright'))moveCamera(Math.cos(yaw)*f,-Math.sin(yaw)*f);if(!paused){accumulator+=dt*sim.speed;if(accumulator>=8){accumulator-=8;const milestone=sim.milestone;const priorCommission=JSON.stringify(sim.commissions);sim.tick();if(priorCommission!==JSON.stringify(sim.commissions)&&(sim.commissions.active?.status==='ready'||!sim.commissions.active)){toast(sim.lastMessage);ding()}if(sim.milestone>milestone){toast('✦ 达成城市里程碑！奖励已存入城市账户。');ding()}$('#growth').textContent=sim.population>oldPopulation?`+${sim.population-oldPopulation} 位新邻居`:'每个家，都有新的故事';oldPopulation=sim.population;updateUI();buildDirty=true}}if(buildDirty){if(geometryKey()!==renderedGeometry)rebuildCity();buildDirty=false}animateCars(dt);updateEnvironment(dt);if(!paused)rotors.forEach(r=>r.rotation.z-=dt*1.4*sim.speed);if(explore.active)explore.frame($('#modal').classList.contains('hidden')?dt:0,traffic,lighting,street.night.value);physicalWater.update(dt,{sunDirection:lighting.sunDirection,sunColor:lighting.sunColor,skyColor:lighting.skyColor,paused,enabled:graphics.realistic&&graphics.reflections});physicalWater.renderReflection();if(now-lastSave>20000)save();if(explore.active){
    const fog=scene.fog;
    scene.fog=walkFog;walkFog.color.copy(lighting.skyColor);
    renderer.render(scene,explore.stride.camera);scene.fog=fog;
  }else pipeline.render(dt);
  updateRenderStatus(now);if(frameCount++===2){$('#loading').style.opacity='0';setTimeout(()=>$('#loading').remove(),550)}}requestAnimationFrame(frame);
// Exposed read-only diagnostics for local inspection, with all gameplay driven by UI.
window.pixelBay={get stats(){return sim.getStats()},get rendererInfo(){return renderer.info.render},get graphics(){return {...graphics,...pipeline.getInfo()}}};
