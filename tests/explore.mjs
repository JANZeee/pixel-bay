import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {CitySimulation} from '../dist/simulation.js';
import {TrafficSimulation,STEP} from '../dist/traffic.js';
import {Walkers,crossingPose} from '../dist/walkers.js';
import {layout,furnished,floors,canWalk,fits,size,validRooms,FURNITURE} from '../dist/rooms.js';
import {furniture,shell} from '../dist/room-model.js';
import {spawn,walkable,nearby} from '../dist/explore.js';
import {Stride} from '../dist/stride.js';
import {planPreset} from '../dist/assembly.js';
import {sanitizeDesign} from '../dist/catalog.js';
const local=new Map();
globalThis.localStorage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)};
let count=0;
function test(name,fn){local.clear();fn();count++;console.log('PASS '+name)}
const prop=(kind,x,z,turn=0)=>({kind,x,z,turn,tone:0});
test('floor plates and collision preserve courtyards and split towers',()=>{
  const c={type:'residential',design:sanitizeDesign({catalogId:'villa',plan:planPreset('court')})};
  const r=layout(c,1);
  assert(!r.inside(12,12,1,1));assert(!r.inside(12,6,3,6));
  assert(!canWalk(r,[],8,12));assert(canWalk(r,[],3,12));
  c.design=sanitizeDesign({...c.design,plan:planPreset('sky')});
  assert.deepEqual(layout(c,7).cells,[0,2]);
  assert(!validRooms(c,{8:[]}));
});
test('furniture rotates in bounds, blocks other items and leaves entry clear',()=>{
  const r=layout({},1),bench=prop('sofa',6,6);
  assert(fits(r,[],bench));assert(!fits(r,[bench],prop('lamp',6,6)));
  assert(fits(r,[bench],prop('rug',6,6)));assert(!canWalk(r,[bench],6,6));
  assert(canWalk(r,[prop('rug',6,6)],6,6));
  assert(!fits(r,[],prop('bed',12,19)));
  assert(fits(r,[],prop('sofa',6,2)));assert(!fits(r,[],prop('sofa',6,2,1)));
  assert(fits(r,[bench],bench,0));
});
test('all 48 furniture orientations stay inside their reserved dimensions',()=>{
  for(const kind of Object.keys(FURNITURE))for(let t=0;t<4;t++){
    const item=prop(kind,0,0,t),[w,d]=size(item);
    const b=new T.Box3().setFromObject(furniture(item));
    assert(Math.max(-b.min.x,b.max.x)<=w/2+.001&&Math.max(-b.min.z,b.max.z)<=d/2+.001&&b.max.y<8.25&&b.min.y>=-.001,kind);
  }
});
test('default interiors fit every preset at all floor sizes and keep the spawn open',()=>{
  let total=0;
  for(const name of ['steps','court','sky','flat'])for(const width of [1,2,3])for(const depth of [1,2,3])
  for(const [catalogId,type] of [['tower','residential'],['shop','commercial']]){
    const c={type,design:sanitizeDesign({catalogId,width,depth,plan:planPreset(name,12)})};
    for(let f=1;f<=floors(c);f++){
      const r=layout(c,f),items=furnished(c,f);
      assert(validRooms(c,{[f]:items}));assert(canWalk(r,items,r.entry.x,r.entry.z));
      if(width===1&&depth===1)assert(shell(r,true).children.length>0);
      total++;
    }
  }
  console.log(total+' floor variants');
});
test('city save, export, undo, redo, demolition and restoration isolate layouts',()=>{
  const city=new CitySimulation(),money=city.money,rooms={1:[prop('chair',4,4)],2:[]};
  assert(city.decorate(11,18,rooms).changed);
  rooms[1][0].x=17;
  const stored=new CitySimulation();
  assert.equal(stored.cell(11,18).rooms[1][0].x,4);
  assert.equal(city.money,money);
  assert(city.undo().ok);assert(!city.cell(11,18).rooms);
  assert(city.redo().ok);assert.deepEqual(city.cell(11,18).rooms,stored.cell(11,18).rooms);
  assert(city.place(11,18,'bulldoze').ok);assert(!city.cell(11,18).rooms);
  assert(city.undo().ok);assert.deepEqual(city.cell(11,18).rooms,stored.cell(11,18).rooms);
  const state=city.exportState();assert(stored.importState(JSON.stringify(state)).ok);
  assert.deepEqual(stored.exportState(),state);
});
test('bad interiors cannot replace a working city or attach to roads',()=>{
  const city=new CitySimulation(),old=city.exportState(),chair=prop('chair',5,5);
  for(const items of [null,'a',[],{0:[]},{1:[null]},{1:[chair,chair]},...[
    {x:NaN},{tone:7},{turn:-1},{kind:'constructor'},{kind:'__proto__'},{z:5.75},{extra:1}
  ].map(p=>({1:[{...chair,...p}]}))]){
    const data=structuredClone(old);data.cells[18*32+11].rooms=items;
    assert(!city.importState(data).ok);assert.deepEqual(city.exportState(),old);
  }
  assert(!city.decorate(12,17,{1:[chair]}).ok);assert(city.importState(old).ok);
});
test('first person spawn avoids blocked paths, lots, map edges and water',()=>{
  const city=new CitySimulation(),at=spawn(city,[],13.7,15.4);
  assert(at&&walkable(city,[],at.x,at.z));
  assert(!walkable(city,[{...at,w:.1,d:.1}],at.x,at.z));
  assert(!walkable(city,[],11,18));assert(!walkable(city,[],-.49,17));
  const water=city.cells.find(c=>c.terrain==='water'&&!c.type);
  assert(!walkable(city,[],water.x,water.z));
  assert.equal(nearby(city,11,18,c=>c.type==='residential').cell.x,11);
  assert.equal(spawn({cells:[]},[],0,0),null);
});
test('perspective motion is independent of frame rate and cannot tunnel through a thin divider',()=>{
  const s=new Stride();Object.assign(s,{x:5,y:4,z:8});
  s.keys.add('w');s.keys.add('shift');
  s.update(.45,500,300,6,(x,z)=>z>=6||z<5.5);
  assert(s.z>=6&&s.z<6.3);assert(s.camera.isPerspectiveCamera);
  s.look(0,999);assert(Math.abs(s.pitch)<Math.PI/2);
  function run(rate){const walk=new Stride();Object.assign(walk,{x:0,y:0,z:0});walk.keys.add('w');
    for(let i=0;i<rate;i++)walk.update(1/rate,300,150,1,()=>true);return walk.z}
  assert(Math.abs(run(30)-run(120))<1e-7);
});
test('protected phase blocks arrivals and spawning, late traffic defers the crossing',()=>{
  const t=new TrafficSimulation();t.sync(new CitySimulation());
  const id=17*32+12,n=t.nodes.get(id);
  t.time=14.2-id%5*1.7;n.holder=10;t.crossings();assert(!n.crossing);
  n.holder=null;t.crossings();assert.equal(t.signal(id),'walk');
  assert(!t.spawn({id:3,index:0,path:[id,n.links[0]]}));
  assert(!t.canEnter({id:4,index:0,path:[n.links[1],id]},id));
  const before=crossingPose(t,id,n);t.update(0);assert.deepEqual(crossingPose(t,id,n),before);
  t.time+=2.9;t.crossings();assert(!n.crossing&&n.reverse);
  t.time+=16.2;t.crossings();assert(!n.crossing);
});
test('180 seconds of live traffic clear every active pedestrian path',()=>{
  const city=new CitySimulation(),t=new TrafficSimulation();t.sync(city);
  let starts=0;
  for(let i=0;i<180/STEP;i++){
    t.step(STEP);
    for(const [id,n] of t.nodes){
      if(!n.crossing)continue;
      if(t.time===n.crossing)starts++;
      assert.equal(n.holder,null);
      const p=crossingPose(t,id,n);
      for(const {pose} of t.vehicles)if(pose){
        const {x,z,yaw}=pose,dx=x-p.x,dz=z-p.z;
        const a=dx*Math.sin(yaw)+dz*Math.cos(yaw),b=dx*Math.cos(yaw)-dz*Math.sin(yaw);
        assert(Math.abs(a)>.195||Math.abs(b)>.128);
      }
    }
  }
  assert(starts>50);console.log(starts+' crossings started');
});
test('an isolated intersection supports waiting walkers without other sidewalks',()=>{
  const city=new CitySimulation(),t=new TrafficSimulation();t.sync(city);
  const group=new Walkers(new T.Scene());group.rebuild({cells:[]});
  group.update(.1,180,0,9,t);
  assert(group.mesh.count>0&&group.detail.count>0);
  group.update(0,180,0,2,t);assert.equal(group.detail.count,0);
  t.reset();group.rebuild({cells:[]});group.update(.1,180,0,9,t);
  assert.equal(group.mesh.count,0);
});
console.log(count+' interiors and exploration groups passed');
