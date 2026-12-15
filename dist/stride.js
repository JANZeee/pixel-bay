import * as T from './vendor/three.module.js';
export const padHTML='<div class="stride-pad" aria-label="移动"><button data-move="a" aria-label="向左">←</button><button data-move="w" aria-label="向前">↑</button><button data-move="s" aria-label="向后">↓</button><button data-move="d" aria-label="向右">→</button></div>';
export function pad(root,keys){
  for(const b of root.querySelectorAll('[data-move]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.move)};
    b.onlostpointercapture=()=>keys.delete(b.dataset.move);
    b.onclick=e=>{if(!e.detail){keys.add(b.dataset.move);setTimeout(()=>keys.delete(b.dataset.move),180)}};
  }
}
export class Stride{
  constructor(){
    this.camera=new T.PerspectiveCamera(66,1,.009,200);
    this.yaw=0;this.pitch=-.06;this.keys=new Set();this.step=0;
  }
  look(dx,dy){
    this.yaw-=dx*.0045;
    this.pitch=T.MathUtils.clamp(this.pitch-dy*.0045,-1.32,1.3);
  }
  update(dt,width,height,speed,ok){
    const k=(...names)=>Number(names.some(n=>this.keys.has(n)));
    this.yaw+=(k('q','arrowleft')-k('e','arrowright'))*dt*1.75;
    const a=k('d')-k('a'),b=k('w','arrowup')-k('s','arrowdown');
    const len=Math.hypot(a,b),distance=dt*speed*(k('shift')?1.75:1);
    if(len&&distance>0){
      const steps=Math.max(1,Math.ceil(distance/(speed*.025)));
      const s=Math.sin(this.yaw),c=Math.cos(this.yaw),scale=distance/len/steps;
      for(let i=0;i<steps;i++){
        const x=this.x+(a*c-b*s)*scale,z=this.z-(b*c+a*s)*scale;
        if(ok(x,this.z))this.x=x;
        if(ok(this.x,z))this.z=z;
      }
      this.step+=dt*10;
    }
    const cam=this.camera;
    cam.aspect=width/height;cam.updateProjectionMatrix();
    cam.rotation.set(this.pitch,this.yaw,0,'YXZ');
    cam.position.set(this.x,this.y+Math.sin(this.step)*speed*.007,this.z);
    cam.updateMatrixWorld();
  }
}
