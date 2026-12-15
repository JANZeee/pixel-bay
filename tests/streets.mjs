import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {copyFloor,drawCell,heightOf,planPreset,planStats,validPlan} from '../dist/assembly.js';
import {BUILDINGS,canAssemble,designCost,getBuilding,sanitizeDesign} from '../dist/catalog.js';
import {createDesignedBuilding} from '../dist/building-designer.js';
import {CitySimulation} from '../dist/simulation.js';
import {ROAD_SIDES,roadSurface} from '../dist/scene-geometry.js';
import {streetTile,stopsFor,facing} from '../dist/streets.js';
import {createStreetLighting} from '../dist/street-lighting.js';
import {walks,Walkers} from '../dist/walkers.js';
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
let count=0;
function test(name,fn){fn();count++;console.log('PASS '+name)}

test('presets, infill, roof edits and erasure keep all columns supported',()=>{
  for(const name of ['steps','court','sky'])assert(validPlan(planPreset(name)));
  const p=planPreset('court');
  const deep=drawCell(p,7,12,'l');
  assert.equal(deep.stacks[7],'a'.repeat(11)+'l');
  assert.equal(p.stacks[7],'');
  assert.equal(heightOf(deep),12);
  const roof=drawCell(deep,7,1,'roof-s');
  assert.equal(roof.caps[7],'s');
  assert.deepEqual(drawCell(roof,7,1,'erase'),p);
  assert.equal(drawCell(p,7,1,'roof-s'),p);
  assert.equal(drawCell(p,7,13,'a'),p);
  const one={stacks:['a',...Array(8).fill('')],caps:'fffffffff'};
  assert.equal(drawCell(one,0,1,'erase'),one);
});
test('copy floor retains higher levels and never exceeds twelve stories',()=>{
  const p=planPreset('steps'),q=copyFloor(p,1);
  assert.equal(p.stacks[0],'waaa');assert.equal(q.stacks[0],'wwaa');
  assert.equal(q.stacks[8],'');assert.equal(q.stacks[6],'aa');
  assert.equal(copyFloor(q,0),q);
  let tall=q;
  for(let i=2;i<13;i++)tall=copyFloor(tall,i);
  assert(validPlan(tall));assert.equal(heightOf(tall),12);
  assert.equal(copyFloor(tall,12),tall);
});
test('room count drives cost, maintenance, capacity, jobs and retail throughput',()=>{
  const full=planPreset('flat',3),thin={...full,stacks:['aaa',...Array(8).fill('')]};
  assert.equal(planStats(full).volume,27);
  assert.equal(planStats(drawCell(thin,0,1,'roof-s')).solar,1);
  for(const catalogId of Object.keys(BUILDINGS)){
    const design={catalogId,plan:full,components:{garage:true}};
    const d=sanitizeDesign(design);
    if(!canAssemble(catalogId)){assert(!d.plan);continue}
    assert(!d.components.garage);
    const meta=plan=>getBuilding({type:BUILDINGS[catalogId].baseType,level:1,design:{catalogId,plan}});
    const a=meta(full),b=meta(thin);
    assert(a.cost>b.cost&&a.maintenance>b.maintenance);
    assert((a.jobs||a.capacity)>(b.jobs||b.capacity));
    if(a.serviceCapacity)assert(a.serviceCapacity>b.serviceCapacity);
    assert(designCost({...d,plan:drawCell(full,1,1,'roof-s')})>a.cost);
  }
});
test('save, undo and import isolate valid plans and reject corrupt city data',()=>{
  const c=new CitySimulation(),d={catalogId:'villa',plan:planPreset('steps')};
  const money=c.money;
  assert(c.place(8,13,'residential',d).ok);
  assert.equal(c.money,money-designCost(d));
  d.plan.stacks[0]='broken';
  assert(c.undo().ok&&c.redo().ok);
  assert.deepEqual(c.cell(8,13).design.plan,planPreset('steps'));
  const state=c.exportState(),other=new CitySimulation();
  assert(other.importState(state).ok);
  for(const patch of [{caps:'ggggggggg'},{stacks:[]},{stacks:Array(9).fill('a'.repeat(13))},{extra:true},{stacks:Array(9).fill(' ')}]){
    const bad=structuredClone(state);
    Object.assign(bad.cells.find(x=>x.design?.plan).design.plan,patch);
    assert(!other.importState(bad).ok);
    assert.deepEqual(other.exportState(),state);
  }
});
test('360 rotated assemblies and roofs fit their city footprints',()=>{
  for(let width=1;width<=3;width++)for(let depth=1;depth<=3;depth++)
  for(let rotation=0;rotation<4;rotation++)for(const catalogId of ['villa','hotel'])
  for(const plan of [planPreset('steps'),planPreset('court'),planPreset('sky'),
    {stacks:Array(9).fill('bwlvaallbvwl'),caps:'gstpfgstp'},
    {stacks:['v',...Array(8).fill('')],caps:'gffffffff'}]){
    const d={catalogId,width,depth,rotation,plan,windows:'bay'};
    const model=createDesignedBuilding(d,1,3);
    const {min,max}=new THREE.Box3().setFromObject(model);
    const x=(rotation%2?depth:width)/2+.00001,z=(rotation%2?width:depth)/2+.00001;
    assert(min.x>=-x&&min.z>=-z&&max.x<=x&&max.z<=z&&min.y>=-.00001&&max.y>.229*heightOf(plan),JSON.stringify({d,min,max}));
    assert(model.children.length<50);
  }
});
function road(x,z,terrain='land'){return {type:'road',x,z,terrain,connected:true}}
function grid(cells){return {cells,cell:(x,z)=>cells.find(c=>c.x===x&&c.z===z)}}
function parts(city,c,stops){
  const list=[];
  streetTile(city,c,(color,x,y,z,w,h,d)=>list.push({color,x:x-c.x,y,z:z-c.z,w,h,d}),[],stops);
  return list;
}
test('road details stay inside tiles and out of driving lanes for every exit mask',()=>{
  for(const terrain of ['land','water'])for(let mask=0;mask<16;mask++)for(let k=1;k<=7;k++){
    const c=road(k,5,terrain),exits=ROAD_SIDES.filter((_,i)=>mask&(1<<i));
    const city=grid([c,...exits.map(([x,z])=>road(k+x,5+z))]);
    for(const stops of [undefined,[0,1,2]])for(const p of parts(city,c,stops)){
      assert(Math.abs(p.x)+p.w/2<=.50001&&Math.abs(p.z)+p.d/2<=.50001&&p.w*p.h*p.d>0,JSON.stringify(p));
      if(p.y+p.h/2<=roadSurface(c)+.023||p.y-p.h/2>roadSurface(c)+.24)continue;
      for(const [x,z] of exits){
        const lateral=Math.abs(p.x*z+p.z*x)-(z?p.w:p.d)/2;
        const end=p.x*x+p.z*z+(x?p.w:p.d)/2;
        assert(end<=0||lateral>.25,JSON.stringify({p,mask,terrain}));
      }
    }
  }
});
test('bus signs track active line slots and shops face an adjacent road',()=>{
  const c=road(5,5),city=grid([c,road(4,5),road(6,5)]);
  city.lines=[{slot:0,stops:[7,10]},{slot:2,stops:[10,13]}];
  assert.equal(facing(city,{x:5,z:6}),2);
  assert.deepEqual(stopsFor(city).get(10),[0,2]);
  const signage=()=>parts(city,c,stopsFor(city).get(10)).filter(p=>['#007c73','#7051b1'].includes(p.color)).length;
  assert.equal(signage(),2);
  city.lines.pop();assert.equal(signage(),1);
  city.lines=[];assert.equal(signage(),0);
});
test('walkers stop before crossings, bridges and dead ends, pause and cull at distance',()=>{
  const city=grid([...Array.from({length:10},(_,i)=>road(i,4,i===6?'water':'land')),road(3,5)]);
  const tracks=walks(city);
  assert(tracks.length>0);
  for(const t of tracks){
    assert(t.horizontal&&Math.abs(Math.abs(t.side-4)-.455)<1e-6);
    for(let j=0;j<=20;j++)assert(![0,3,6,9].includes(Math.round(t.start+t.length*j/20)));
  }
  const scene=new THREE.Scene(),crowd=new Walkers(scene);
  crowd.rebuild(city);crowd.update(1,200,0,6);
  assert.equal(scene.children.length,1);
  assert.equal(crowd.mesh.count,tracks.length*10);
  const before=crowd.mesh.instanceMatrix.array.slice();
  crowd.update(0,200,0,6);assert.deepEqual(crowd.mesh.instanceMatrix.array,before);
  crowd.update(.2,200,0,6);assert.notDeepEqual(crowd.mesh.instanceMatrix.array,before);
  crowd.update(0,200,0,1);assert.equal(crowd.mesh.count,0);
  crowd.rebuild(grid([]));crowd.update(1,200,0,8);assert.equal(crowd.mesh.count,0);
});
test('night pools follow the entrance after rotation and disappear when disconnected',()=>{
  const field=createStreetLighting(12),{width,data}=field.map.image;
  const read=(x,z)=>data[4*(Math.floor((z+.5)*width/12)*width+Math.floor((x+.5)*width/12))];
  const c={x:4,z:4,connected:true,type:'commercial',design:{width:1,depth:1,rotation:0,plan:planPreset('steps')}};
  for(const [rotation,[x,z]] of [[0,1],[1,0],[0,-1],[-1,0]].entries()){
    c.design.rotation=rotation;
    field.rebuild([],[c]);
    assert(read(4+x*.58,4+z*.58)>read(4-x*.58,4-z*.58)+50);
  }
  field.rebuild([],[{...c,connected:false}]);assert(!data.some(Boolean));
});
console.log(count+' street and modular construction groups passed');
