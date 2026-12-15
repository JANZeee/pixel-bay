import * as THREE from './vendor/three.module.js';
import {roadSurface} from './scene-geometry.js?v=life28';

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
// Each pedestrian waits at the kerb, crosses one open arm of the junction,
// and remains at the far kerb until the next protected phase.
export function crossingPose(traffic,id,n){
  const exit=traffic.nodes.get(n.links[id%n.links.length]);
  const dx=exit.x-n.x,dz=exit.z-n.z;
  const t=n.crossing?Math.min(1,(traffic.time-n.crossing)/2.85):0;
  const sign=n.reverse?-1:1,offset=(t-.5)*.746*sign;
  return {x:n.x+dx*.376+dz*offset,z:n.z+dz*.376+dx*offset,
    y:roadSurface(n)+(Math.abs(offset)>.325?.019:.004),
    yaw:Math.atan2(dz*sign,dx*sign),step:Math.sin(t*10*Math.PI)};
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
    // Small facial features are batched only for close-up cameras.
    this.detail=new THREE.InstancedMesh(this.mesh.geometry,this.mesh.material,limit*8);
    this.detail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.detail.frustumCulled=false;this.detail.count=0;this.mesh.add(this.detail);
    this.clock=0;this.tracks=[];
    this.root=new THREE.Object3D();this.limb=new THREE.Object3D();this.matrix=new THREE.Matrix4();
  }
  rebuild(city){
    this.tracks=walks(city).slice(0,limit);
    this.dirty=true;
    for(let i=0;i<limit;i++){
      const seed=this.tracks[i]?.seed??i+29;
      const coat=coats[seed%coats.length],face=skin[seed%3];
      const colors=[coat,face,seed%2?'#3b3027':'#76523b','#413d37','#2c424c',coat,'#272d33','#2c424c',coat,'#272d33'];
      colors.forEach((v,p)=>this.mesh.setColorAt(i*parts+p,new THREE.Color(v)));
      const detail=['#292122','#292122',colors[2],'#723a28',face,face,'#c2a07d','#b69468'];
      detail.forEach((v,p)=>this.detail.setColorAt(i*8+p,new THREE.Color(v)));
    }
    this.detail.instanceColor.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  update(delta,population,night,zoom,traffic,eye,people=[]){
    this.clock+=delta;
    const crossings=people.slice();
    if(traffic&&zoom>=1.15&&population>0){
      for(const [id,n] of traffic.nodes){
        if(n.walkEnabled)crossings.push(crossingPose(traffic,id,n));
        if(crossings.length-people.length>=Math.min(32,population))break;
      }
    }
    const count=zoom<1.15?0:Math.min(limit,this.tracks.length+crossings.length,Math.max(crossings.length,Math.ceil(population*(.32-.17*night))));
    const details=zoom>=4?count*8:0;
    if(!eye&&!this.dirty&&!delta&&this.mesh.count===count*parts&&this.detail.count===details)return;
    this.detail.count=details;
    this.mesh.count=count*parts;this.dirty=false;
    if(!count)return;
    const {root,limb,mesh,matrix}=this;
    let k=0,d=0;
    const block=(x,y,z,w,h,depth,angle=0,detail=false)=>{
      limb.position.set(x,y,z);limb.scale.set(w,h,depth);limb.rotation.x=angle;
      limb.updateMatrix();(detail?this.detail:mesh).setMatrixAt(detail?d++:k++,matrix.multiplyMatrices(root.matrix,limb.matrix));
    };
    for(let i=0;i<count;i++){
      const t=this.tracks[i-crossings.length]||{seed:i+29,phase:0,length:1,start:0,speed:0,side:0,y:0},u=(t.phase+this.clock*t.speed/(t.length*2))%1;
      const v=t.start+t.length*(1-Math.abs(u*2-1));
      const cross=crossings[i];
      const step=cross?.step??Math.sin((v-t.start)*Math.PI/.078),stride=step*.48;
      root.position.set(t.horizontal?v:t.side,t.y,t.horizontal?t.side:v);
      root.rotation.y=(t.horizontal?Math.PI/2:0)+(u>.5?Math.PI:0);
      if(cross){root.position.set(cross.x,cross.y,cross.z);root.rotation.y=cross.yaw}
      const hide=i<people.length&&!cross||eye&&Math.hypot(root.position.x-eye.x,root.position.z-eye.z)<.11;
      root.scale.setScalar(hide?0:.88+t.seed%5*.037);
      root.updateMatrix();
      const bob=.004*Math.abs(step);
      block(0,.102+bob,0,.052,.072,.035);
      block(0,.158+bob,.003,.044,.046,.043);
      block(0,.182+bob,0,.047,.016,.047);
      block(0,.112+bob,-.023,.037,.047,.015);
      if(details){
        const fine=(...args)=>block(...args,0,true);
        for(const s of [-1,1])fine(.01*s,.161+bob,.025,.0065,.007,.004);
        fine(0,.166+bob,-.016,.046,.027,.019);
        fine(0,.145+bob,.025,.009,.003,.003);
        for(const s of [-1,1])fine(s*.032,.073+bob,.055*Math.sin(stride*s),.014,.016,.017);
        fine(0,.119+bob,.018,.009,.039,.003);
        fine(0,.117+bob,-.032,.036,.009,.005);
      }
      for(const s of [-1,1]){
        const a=stride*s;
        block(s*.014,.04,-.031*Math.sin(a),.02,.066,.021,a);
        block(s*.032,.102+bob,.026*Math.sin(a),.014,.059,.018,-a);
        block(s*.014,.008,.005-.059*Math.sin(a),.021,.016,.031);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;if(details)this.detail.instanceMatrix.needsUpdate=true;
  }
}
