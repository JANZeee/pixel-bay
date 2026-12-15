import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.js';
import {BUILDINGS,STYLES,WINDOWS,sanitizeDesign,designCost} from '../dist/catalog.js';
import {CitySimulation} from '../dist/simulation.js';
import {createDesignedBuilding,setDesignerLighting} from '../dist/building-designer.js';
import {createStreetLighting} from '../dist/street-lighting.js';
import {createBuilding} from '../dist/voxels.js';
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
let count=0;
function test(name,fn){fn();console.log('PASS '+name);count++}
function materials(model,match){
  const list=[];
  model.traverse(o=>{if(o.material&&match(o.material))list.push(o.material)});
  return list;
}
test('finishes persist through city saves and do not change costs',()=>{
  const sim=new CitySimulation(), d={catalogId:'villa',cladding:'brick',windows:'grid'};
  assert.equal(designCost(d),designCost({catalogId:'villa'}));
  assert(sim.place(8,13,'residential',d).ok);
  assert(sim.undo().ok&&sim.redo().ok);
  const state=sim.exportState(),other=new CitySimulation();
  assert(other.importState(state).ok);
  assert.deepEqual(other.cell(8,13).design,sanitizeDesign(d));
  for(const key of ['cladding','windows']){
    const bad=structuredClone(state);
    bad.cells.find(c=>c.design).design[key]='constructor';
    assert.equal(other.importState(bad).ok,false);
    assert.deepEqual(other.exportState(),state);
  }
  for(const c of state.cells)if(c.design){delete c.design.cladding;delete c.design.windows}
  assert(other.importState(state).ok);
  assert.equal(other.cell(8,13).design.cladding,'auto');
  assert.equal(other.cell(8,13).design.windows,'auto');
});
test('cladding shares mipmapped textures across colors, not across materials',()=>{
  const texture=(cladding,color)=>materials(createDesignedBuilding({cladding,color}),m=>m.map?.name==='cladding-'+cladding)[0].map;
  const maps=new Set();
  for(const key of ['plaster','brick','stone','timber']){
    const t=texture(key,'#908070');
    assert.equal(t,texture(key,'#9080a0'));
    assert(t.generateMipmaps);assert.equal(t.magFilter,THREE.NearestFilter);maps.add(t);
  }
  assert.equal(maps.size,4);
});
test('every wall of houses, apartments and shops has glazing',()=>{
  for(const type of ['commercial','residential'])for(const level of [1,2,3]){
    const model=createBuilding(type,level,1),directions=new Set();
    model.traverse(o=>{
      if(o.material?.userData.surface!=='glass')return;
      for(let i=0;i<(o.count||1);i++){
        const matrix=new THREE.Matrix4();
        if(o.isInstancedMesh)o.getMatrixAt(i,matrix);else{ o.updateMatrix();matrix.copy(o.matrix) }
        const [x,,z]=new THREE.Vector3().setFromMatrixPosition(matrix).toArray();
        const size=new THREE.Vector3().setFromMatrixScale(matrix);
        directions.add(size.x<size.z?'x'+Math.sign(x):'z'+Math.sign(z));
      }
    });
    assert.equal(directions.size,4,type+level);
  }
});
test('indoor lighting responds to time without replacing the mesh',()=>{
  const m=createDesignedBuilding({catalogId:'tower',floors:9,windows:'wide'});
  const lit=materials(m,s=>s.userData.surface==='glass'&&s.userData.nightEmissive>0);
  const dark=materials(m,s=>s.userData.surface==='glass'&&!s.userData.nightEmissive);
  assert(lit.length&&dark.length);
  setDesignerLighting({night:1});
  assert(lit.every(s=>s.emissiveIntensity>0));assert(dark.every(s=>!s.emissiveIntensity));
  setDesignerLighting({night:0});assert(lit.every(s=>!s.emissiveIntensity));
});
test('street irradiance falls off, tracks connection and clears after removal',()=>{
  const field=createStreetLighting(32), bytes=field.map.image.data,n=field.map.image.width;
  const read=(x,z)=>bytes[4*(Math.floor((z+.5)*n/32)*n+Math.floor((x+.5)*n/32))];
  field.rebuild([{x:2,z:3}],[]);
  assert(read(2,3)>read(2.5,3)&&read(2.5,3)>read(4,3));
  const c={x:5,z:6,connected:true,type:'commercial',design:{width:3,depth:1,rotation:1}};
  field.rebuild([],[c]);assert.equal(read(2,3),0);assert(read(5,8)>read(7,6));
  field.rebuild([],[{...c,connected:false}]);assert(!bytes.some(Boolean));
});
test('window and roof variants stay on bare plots without accessory resizing',()=>{
  let cases=0;
  for(const catalogId of Object.keys(BUILDINGS))for(const {id:style} of STYLES)for(const windows of Object.keys(WINDOWS))for(const roof of ['flat','pitched','garden']){
    const model=createDesignedBuilding({catalogId,style,windows,roof,floors:6,width:1,depth:1});
    const b=new THREE.Box3().setFromObject(model);
    assert(Math.max(-b.min.x,b.max.x,-b.min.z,b.max.z)<=.50001,[catalogId,style,windows,roof,JSON.stringify(b)].join(' '));
    model.traverse(o=>{if(o.isInstancedMesh)o.dispose()});cases++;
  }
  console.log(cases+' bare plots checked');
});
console.log(count+' architecture groups passed.');
