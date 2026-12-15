import assert from 'node:assert/strict';
import {CitySimulation} from '../dist/simulation.js';
import {suggestStops, previewLine, traceRoute, network} from '../dist/transit.js';
import {TrafficSimulation} from '../dist/traffic.js';
import {TransitView} from '../dist/transit-view.js';
import * as THREE from '../dist/vendor/three.module.js';
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
let groups=0;
function test(name,fn){
  saved.clear();
  const city=new CitySimulation();
  const line={slot:0,stops:suggestStops(city),minutes:20,fare:2,enabled:true};
  fn(city,line);groups++;console.log('PASS',name);
}
test('recommended line joins real connected roads and preserves station order',(c,l)=>{
  const route=traceRoute(c.cells,l.stops);
  assert(l.stops.length>=2);
  let i=-1;
  for(const stop of l.stops){i=route.indexOf(stop,i+1);assert(i>=0);}
  for(let j=1;j<route.length;j++){
    const a=c.cells[route[j-1]],b=c.cells[route[j]];
    assert(b.connected&&b.type==='road');
    assert.equal(Math.abs(a.x-b.x)+Math.abs(a.z-b.z),1);
  }
  assert.deepEqual(traceRoute(c.cells,[0,l.stops[0]]),[]);
});
test('preview is free, only new stations are charged and the operating margin settles once',(c,l)=>{
  const before=c.exportState(),net=c.netIncome;
  const p=previewLine(c,l);
  assert.deepEqual(c.exportState(),before);
  assert(c.setBusLine(0,l).ok);
  assert.equal(c.money,before.money-300-l.stops.length*80);
  assert.equal(c.netIncome,net+p.forecast.net);
  const current=c.money, projected=c.netIncome;
  c.tick();assert.equal(c.money,current+projected);
  const atEdit=c.money;
  assert(c.setBusLine(0,{...l,fare:3}).ok);assert.equal(c.money,atEdit);
  assert(c.setBusLine(0,{...l,stops:[...l.stops,17*32+12]}).ok);
  assert.equal(c.money,atEdit-80);
});
test('higher fares reduce demand, frequency trades money for capacity and riders',(c,l)=>{
  const get=changes=>previewLine(c,{...l,...changes}).route;
  assert(get({fare:1}).riders>get({fare:4}).riders);
  const fast=get({minutes:10}),slow=get({minutes:30});
  assert(fast.riders>slow.riders&&fast.cost>slow.cost&&fast.capacity>slow.capacity);
  assert.equal(get({stops:[17*32+26,17*32+30]}).riders,0);
});
test('overlapping services do not sell the same trip twice; transit reduces car demand',(c,l)=>{
  const t=new TrafficSimulation();t.sync(c);const base=t.targetCount;
  c.setBusLine(0,l);t.sync(c);assert(t.targetCount<base);
  const a=c.transit;assert(a.riders>0);
  c.setBusLine(1,{...l,slot:1});
  assert.equal(c.transit.riders,a.riders);assert.equal(c.transit.coverage,a.coverage);
  assert.equal(c.transit.cost,2*a.cost);
  assert(c.setBusLine(0,null).ok);assert(c.setBusLine(1,{...l,slot:1,enabled:false}).ok);
  assert.equal(c.transit.net,0);assert.equal(c.transit.riders,0);t.sync(c);assert.equal(t.targetCount,base);
});
test('alternate roads reroute, missing stops suspend service and road undo restores it',(c,l)=>{
  c.setBusLine(0,l);
  const original=c.transit.lines[0];
  const via=c.cells[original.path.find(id=>!l.stops.includes(id))];
  assert(c.place(via.x,via.z,'bulldoze').ok);
  assert.equal(c.transit.lines[0].status,'running');
  assert(!c.transit.lines[0].path.includes(via.z*32+via.x));
  assert(c.undo().ok);
  const stop=c.cells[l.stops[0]];assert(c.place(stop.x,stop.z,'bulldoze').ok);
  assert.equal(c.transit.lines[0].status,'broken');
  assert.equal(c.transit.revenue,0);assert.equal(c.transit.cost,0);
  const reload=new CitySimulation();assert.equal(reload.transit.lines[0].status,'broken');
  assert(c.undo().ok);assert.equal(c.transit.lines[0].status,'running');
  assert(c.redo().ok);assert.equal(c.transit.riders,0);
});
test('invalid lines, insufficient funds and corrupt saves fail without mutating the city',(c,l)=>{
  const before=c.exportState();
  for (const patch of [{stops:[0,0]},{stops:[-1,700]},{stops:[1]},{fare:99},{minutes:0},{enabled:1},{slot:4},{extra:1}]){
    const bad={...l,...patch};
    assert(!c.setBusLine(0,bad).ok);
    assert(!c.importState({...before,lines:[bad]}).ok);
    assert.deepEqual(c.exportState(),before);
  }
  assert(!c.importState({...before,lines:[l,l]}).ok);
  assert(!c.setBusLine(0,{...l,stops:[0,1]}).ok);
  c.money=10;assert(!c.setBusLine(0,l).ok);assert.equal(c.money,10);assert.equal(c.lines.length,0);
});
test('legacy cities, independent save copies, active lines and reset',(c,l)=>{
  const old=c.exportState();assert(!Object.hasOwn(old,'lines'));
  c.setBusLine(0,l);const state=c.exportState();
  assert.deepEqual(new CitySimulation().exportState(),state);
  state.lines[0].stops.pop();assert.deepEqual(c.lines[0],l);
  assert(c.importState(old).ok);assert.equal(c.lines.length,0);
  c.setBusLine(0,l);c.reset();assert.equal(c.transit.riders,0);assert.equal(c.lines.length,0);
});
test('bus commission requires three operating days and pays exactly once',(c,l)=>{
  assert(c.manageCommission('accept','bus').ok);c.setBusLine(0,l);c.tick();
  assert.equal(c.commissions.active.streak,1);
  c.setBusLine(0,{...l,enabled:false});c.tick();assert.equal(c.commissions.active.streak,0);
  c.setBusLine(0,l);for(let d=0;d<3;d++)c.tick();
  assert.equal(c.commissions.active.status,'ready');const money=c.money;
  assert(c.manageCommission('claim','bus').ok);assert.equal(c.money,money+2800);
  assert(!c.manageCommission('claim','bus').ok);
});
test('3D line batches stay stable between ticks and clear on suspension',(c,l)=>{
  const view=new TransitView(new THREE.Scene());
  c.setBusLine(0,l);view.update(c);const batch=view.group.children[0];
  assert.equal(view.group.children.length,3);assert.equal(batch.count,c.transit.lines[0].length);
  c.tick();view.update(c);assert.equal(view.group.children[0],batch);
  c.setBusLine(0,{...l,enabled:false});view.update(c);assert.equal(view.group.children.length,0);
});
console.log(groups+' transit regression groups passed.');
