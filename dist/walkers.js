import * as THREE from './vendor/three.module.js';
import {roadSurface} from './scene-geometry.js?v=20261215-street3';

// One sampled walker per sidewalk interval. Intervals terminate before
// crosswalks, bends, bridges and dead ends. No crossings or car-lane shortcuts.
export function walks(city){
  const tracks=[];
  for(const axis of ['x','z']){
    const horizontal=axis==='x';
    const pieces=new Map();
    for(const c of city.cells){
      if(!c.connected||c.type!=='road'||c.terrain!=='land')continue;
      const road=(x,z)=>city.cell(c.x+x,c.z+z)?.type==='road';
      if(![-1,1].every(s=>horizontal?road(s,0)&&!road(0,s):road(0,s)&&!road(s,0)))continue;
      pieces.set(c.x+','+c.z,c);
    }
    const next=(c,s)=>pieces.get((c.x+(horizontal?s:0))+','+(c.z+(horizontal?0:s)));
    for(const first of pieces.values()){
      if(next(first,-1))continue;
      let last=first;
      while(next(last,1))last=next(last,1);
      const span=last[axis]-first[axis]+1;
      const sections=Math.ceil(span/3);
      for(let j=0;j<sections;j++)for(const sign of [-1,1]){
        const seed=first.x*47+first.z*29+j*13+sign*7+(horizontal?3:0);
        tracks.push({horizontal,side:(horizontal?first.z:first.x)+sign*.455,y:roadSurface(first)+.018,
          start:first[axis]-.5+j*span/sections+.092,length:span/sections-.184,seed,
          phase:(seed*.618)%1,speed:.184+(seed%8)*.014});
      }
    }
  }
  return tracks.sort((a,b)=>(a.seed*73)%101-(b.seed*73)%101);
}
const limit=96,parts=10;
const coats=['#d58a41','#bf5542','#36697d','#e4d5ae','#638964','#934f60'];
const skin=['#cb8660','#e4b084','#956143'];
export class Walkers{
  constructor(scene){
    this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.85,flatShading:true}),limit*parts);
    this.mesh.name='sidewalk-walkers';this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow=this.mesh.receiveShadow=true;
    this.mesh.count=0;scene.add(this.mesh);
    this.clock=0;this.tracks=[];
    this.root=new THREE.Object3D();this.limb=new THREE.Object3D();this.matrix=new THREE.Matrix4();
  }
  rebuild(city){
    this.tracks=walks(city).slice(0,limit);
    this.dirty=true;
    this.tracks.forEach(({seed},i)=>{
      const coat=coats[seed%coats.length],face=skin[seed%3];
      const colors=[coat,face,seed%2?'#3b3027':'#76523b','#413d37','#2c424c',coat,'#272d33','#2c424c',coat,'#272d33'];
      colors.forEach((v,p)=>this.mesh.setColorAt(i*parts+p,new THREE.Color(v)));
    });
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  update(delta,population,night,zoom){
    this.clock+=delta;
    const count=zoom<1.15?0:Math.min(this.tracks.length,Math.ceil(population*(.32-.17*night)));
    if(!this.dirty&&!delta&&this.mesh.count===count*parts)return;
    this.mesh.count=count*parts;this.dirty=false;
    if(!count)return;
    const {root,limb,mesh,matrix}=this;
    let k=0;
    const block=(x,y,z,w,h,d,angle=0)=>{
      limb.position.set(x,y,z);limb.scale.set(w,h,d);limb.rotation.x=angle;
      limb.updateMatrix();mesh.setMatrixAt(k++,matrix.multiplyMatrices(root.matrix,limb.matrix));
    };
    for(let i=0;i<count;i++){
      const t=this.tracks[i],u=(t.phase+this.clock*t.speed/(t.length*2))%1;
      const v=t.start+t.length*(1-Math.abs(u*2-1));
      const step=Math.sin((v-t.start)*Math.PI/.078),stride=step*.48;
      root.position.set(t.horizontal?v:t.side,t.y,t.horizontal?t.side:v);
      root.rotation.y=(t.horizontal?Math.PI/2:0)+(u>.5?Math.PI:0);
      root.scale.setScalar(.88+t.seed%5*.037);
      root.updateMatrix();
      const bob=.004*Math.abs(step);
      block(0,.102+bob,0,.052,.072,.035);
      block(0,.158+bob,.003,.044,.046,.043);
      block(0,.182+bob,0,.047,.016,.047);
      block(0,.112+bob,-.023,.037,.047,.015);
      for(const s of [-1,1]){
        const a=stride*s;
        block(s*.014,.04,-.031*Math.sin(a),.02,.066,.021,a);
        block(s*.032,.102+bob,.026*Math.sin(a),.014,.059,.018,-a);
        block(s*.014,.008,.005-.059*Math.sin(a),.021,.016,.031);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
}
