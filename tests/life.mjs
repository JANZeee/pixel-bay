import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {CitySimulation} from '../dist/simulation.js';
import {BUILDINGS,sanitizeDesign} from '../dist/catalog.js';
import {habitable,floors,validRooms} from '../dist/rooms.js';
import {planPreset} from '../dist/assembly.js';
import {TrafficSimulation} from '../dist/traffic.js';
import {DailyLife} from '../dist/residents.js';
import {Visit} from '../dist/visit.js';
import {walkable} from '../dist/explore.js';
import {address,conceal,openSpace,routeToLanding,floorData,STOREY,EYE,liftCabin} from '../dist/live-building.js';
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
let count=0;
function test(name,run){store.clear();run();count++;console.log('PASS',name)}
const eps=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y);
test('all building rotations have reversible local coordinates and aligned centres',()=>{
  for(let rotation=0;rotation<4;rotation++)for(const width of [1,2,3])for(const depth of [1,2,3]){
    const a=address(null,{x:6,z:8,design:{rotation,width,depth}});
    const m=a.world(a.mid,0,a.front/2);
    eps(m.x,6+((rotation%2?depth:width)-1)/2);eps(m.z,8+((rotation%2?width:depth)-1)/2);
    const p=a.world(7,2*STOREY,9),back=a.local(p.x,p.y,p.z);
    eps(back.x,7);eps(back.y,2*STOREY);eps(back.z,9);
    eps(a.outside.distanceTo(a.center),Math.hypot(.16,depth*.5+.052));
  }
});
test('only instances belonging to the current lot disappear and restore',()=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3);
  mesh.userData.cellIndices=[2,3,2];
  for(let i=0;i<3;i++)mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i,2,4));
  const before=mesh.instanceMatrix.array.slice(),restore=conceal({children:[mesh]},2);
  assert.equal(mesh.instanceMatrix.array[0],0);assert.equal(mesh.instanceMatrix.array[16],1);
  assert.equal(mesh.instanceMatrix.array[32],0);restore();assert.deepEqual(mesh.instanceMatrix.array,before);
});
test('hallway connects every furnished courtyard and setback floor',()=>{
  for(const preset of ['court','sky','steps'])for(const width of [1,2,3]){
    const c={type:'residential',design:sanitizeDesign({catalogId:'tower',width,plan:planPreset(preset)})},a=address(null,c);
    for(let f=1;f<=floors(c);f++){
      const d=floorData(c,f),path=routeToLanding(a,d,d.room.entry);
      assert(path);eps(path.at(-1).z,a.front+1.5);
      for(let z=d.room.entry.z;z<a.front+1.5;z+=.1)assert(openSpace(a,d,d.room.entry.x,z));
    }
  }
});
test('path to the stairs avoids furniture and refuses sealed rooms',()=>{
  const c=new CitySimulation().cell(13,16),a=address(new CitySimulation(),c),d=floorData(c,1);
  d.items=[{kind:'sofa',x:12,z:14,turn:0}];
  const pos={x:12,z:7},steps=routeToLanding(a,d,pos);
  assert(steps.length>1);
  for(const p of steps){
    for(let i=1;i<=50;i++)assert(openSpace(a,d,pos.x+(p.x-pos.x)*i/50,pos.z+(p.z-pos.z)*i/50));
    Object.assign(pos,p);
  }
  d.items=[3.5,9.5,15.5,21].map(x=>({kind:'divider',x,z:14,turn:0}));
  assert.equal(routeToLanding(a,d,{x:12,z:7}),null);
});
function tour(city,cell){
  const view={city,obstacles:[],scene:new T.Scene(),stride:{keys:new Set()}};
  const controls=new Map();
  globalThis.document={body:{classList:{add(){},remove(){}}}};
  const v=Object.assign(Object.create(Visit.prototype),{view,s:view.stride,batch:()=>({children:[]}),queue:[],
    get(id){if(!controls.has(id))controls.set(id,{});return controls.get(id)},message:m=>assert.fail(m)});
  v.place(cell,cell.rooms,1,null,false);return v;
}
function drive(v){
  const ys=[];
  for(let i=0;v.busy&&i<3000;i++){v.advance(.025);ys.push(v.s.y)}
  assert(!v.busy);return ys;
}
test('stairs, window, lift and street use a single viewpoint without a floor jump',()=>{
  const city=new CitySimulation('lanwan'),v=tour(city,city.cell(14,16));
  v.travel(2,true);
  const ys=drive(v);assert.equal(v.floor,2);
  assert(ys.some(y=>y>.26&&y<.37));
  assert(ys.slice(1).every((y,i)=>Math.abs(y-ys[i])<.014));
  v.travel(1,true);drive(v);assert.equal(v.floor,1);
  v.travel(5,false);drive(v);assert.equal(v.floor,5);
  eps(v.s.y,.08+.024*(4*STOREY+EYE));assert.equal(v.levels.size,1);
  v.window();drive(v);
  const p=v.a.local(v.s.x,v.s.y,v.s.z);assert(p.z<v.a.front&&openSpace(v.a,v.data,p.x,p.z));
  v.leave();drive(v);assert(!v.cell);assert(walkable(city,[],v.s.x,v.s.z));
  assert.equal(v.view.scene.children.length,0);
});
test('cab doors close for travel and invalid floors never begin a trip',()=>{
  const city=new CitySimulation(),v=tour(city,city.cell(13,16));
  for(const f of [0,6,1.5])v.travel(f,false);
  v.travel(3,true);assert(!v.busy);
  const cab=liftCabin(v.a),door=cab.model.children.at(-1);
  cab.move(0,0);eps(door.scale.x,1.8);cab.move(4*STOREY,1);eps(cab.model.position.y,4*STOREY);assert(door.scale.x<.1);v.clear();
});
function routine(city){
  const t=new TrafficSimulation(),l=new DailyLife();t.sync(city);l.sync(city,t);
  return {t,l};
}
test('both cities complete shifts, shop visits and returns on protected crossings',()=>{
  for(const map of ['', 'lanwan']){
    const city=new CitySimulation(map),{t,l}=routine(city);
    assert.equal(l.people.length,24);
    let crossings=0;
    for(let i=0;i<2500;i++){
      t.update(.24);l.update(.24,t);
      for(const p of l.people){
        if(!p.dest||p.offset===0)continue;
        const id=p.path[0].signal;
        if(id!==null){assert(t.walking(id));assert.equal(t.nodes.get(id).holder,null);crossings++}
        const tile=city.cell(Math.round(p.x),Math.round(p.z));
        assert.equal(tile.type,'road');assert.equal(tile.terrain,'land');
      }
    }
    assert(crossings>10);assert(l.people.every(p=>p.place==='home'&&p.trips>=3));
    console.log(map||'starter','car trips',t.completed,'sample trips',l.people.reduce((sum,p)=>sum+p.trips,0));
  }
});
test('paused clocks hold and financial ticks do not restart journeys',()=>{
  const city=new CitySimulation(),{t,l}=routine(city);
  l.setHour(8.5);t.update(.18);l.update(.18,t);
  const p=l.people[0],old=[p.x,p.z,l.hour];assert(p.dest);
  city.tick();t.sync(city);l.sync(city,t);l.update(0,t);assert.equal(p,l.people[0]);assert.deepEqual([p.x,p.z,l.hour],old);
});
test('lost destinations and disconnected roads invalidate trips, empty cities do not spawn',()=>{
  const c=new CitySimulation(),{t,l}=routine(c);
  for(const dest of t.targets)c.cells[dest.id].type=null;
  c.recompute();c.revision++;t.sync(c);l.sync(c,t);
  assert(l.people.every(p=>!p.work&&!p.shop));
  c.cell(0,17).type=null;c.recompute();c.revision++;t.sync(c);l.sync(c,t);
  assert.equal(l.people.length,0);
});
test('Lanwan can be imported and has every catalog type and seven complete services',()=>{
  const c=new CitySimulation('lanwan'),copy=new CitySimulation();
  assert(copy.importState(c.exportState()).ok);
  assert.deepEqual(copy.exportState(),c.exportState());
  assert.deepEqual(new Set(c.cells.map(c=>c.design?.catalogId).filter(Boolean)),new Set(Object.keys(BUILDINGS)));
  assert.equal(c.connectedBuildings,c.buildingCount);assert.equal(c.connectedRoads,c.roadCount);
  assert(c.population>=3000&&c.netIncome>0&&c.unemployment===0);
  assert.equal(Object.keys(c.serviceCoverage).length,7);assert(Object.values(c.serviceCoverage).every(n=>n===100));
  assert.equal(c.transit.lines.filter(l=>l.status==='running').length,3);
  for(const cell of c.cells.filter(habitable))if(cell.rooms)assert(validRooms(cell,cell.rooms));
});
test('Lanwan sustains jobs, finances and utilities over 90 economic days',()=>{
  const c=new CitySimulation('lanwan'),money=c.money;
  for(let i=0;i<90;i++){c.tick();assert.equal(c.powerRatio,1);assert.equal(c.waterRatio,1);assert.equal(c.unemployment,0)}
  assert(c.money>money&&c.population>=3456);
});
test('save, reset and backup recovery stay isolated by scenario',()=>{
  const normal=new CitySimulation();normal.tick();
  const big=new CitySimulation('lanwan');big.tick();big.tick();
  store.set('lanwan-pixel-bay-city-v2','bad');
  assert.equal(new CitySimulation('lanwan').day,129);
  big.reset();assert.equal(new CitySimulation().day,normal.day);
  assert.equal(new CitySimulation('lanwan').day,128);
});
console.log(count+' life and Lanwan groups passed');
