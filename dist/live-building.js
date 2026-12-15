import * as T from './vendor/three.module.js';
import {block,shell,furniture} from './room-model.js?v=life28';
import {layout,floors,canWalk,furnished} from './rooms.js?v=life28';
import {facing} from './streets.js?v=life28';
import {batchModels} from './scene-geometry.js?v=life28';

// Room coordinates stay identical to the furniture editor. The front strip is
// outside the furnishing area, so no old layout ever loses a piece to a stair.
export const STOREY=9.8,EYE=4.9;
const scale=new T.Vector3(.032,.024,.026);
export function address(city,c){
  const turn=c.design?.rotation??facing(city,c),angle=turn*Math.PI/2;
  const width=c.design?.width||1,depth=c.design?.depth||1;
  const center=new T.Vector3(c.x+((turn%2?depth:width)-1)/2,.080,c.z+((turn%2?width:depth)-1)/2);
  const mid=width*12,front=depth*24;
  const origin=new T.Vector3(-mid*scale.x,0,-front*.5*scale.z).applyAxisAngle(new T.Vector3(0,1,0),angle).add(center);
  const matrix=new T.Matrix4().compose(origin,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle),scale);
  const inverse=matrix.clone().invert();
  const world=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(matrix);
  const local=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(inverse);
  const gate=mid-5, outside=world(gate,0,front+2+depth*.188/.026);
  return {matrix,world,local,angle,turn,front,mid,gate,outside,center,width,depth};
}
export function conceal(batch,id){
  const hidden=[],off=new T.Matrix4().makeScale(0,0,0);
  for(const mesh of batch.children){
    const ids=mesh.userData.cellIndices;if(!ids)continue;
    for(let i=0;i<ids.length;i++)if(ids[i]===id){
      const m=new T.Matrix4();mesh.getMatrixAt(i,m);hidden.push([mesh,i,m]);
      mesh.setMatrixAt(i,off);mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return ()=>{for(const [mesh,i,m]of hidden){mesh.setMatrixAt(i,m);mesh.instanceMatrix.needsUpdate=true}};
}
export function floorData(c,f,plans=c.rooms){
  const room=layout(c,f);
  return {room,items:plans?.[f]??furnished(c,f),base:(f-1)*STOREY};
}
export function openSpace(a,data,x,z){
  const {room,items}=data,{mid,front}=a,dx=x-mid,dz=z-front;
  if(dz>=.78&&dz<=2.27&&x>=.84&&x<=mid*2-.84)return true;
  if(Math.abs(x-room.entry.x)<.96&&z>=room.entry.z&&dz<=1.5)return true;
  if(dz>2.2&&dz<=5.54&&(Math.abs(dx+5)<1||Math.abs(dx-10)<1||Math.abs(dx+2.6)<1))return true;
  return canWalk(room,items,x,z);
}
export function routeToLanding(a,data,point,target={x:data.room.entry.x,z:a.front+1.5}){
  // Small local search only when taking a tour action. The camera follows
  // obstacle-free line segments rather than cutting diagonally across a table.

  const clear=(from,to)=>{
    const n=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)*8);
    for(let i=1;i<=n;i++)if(!openSpace(a,data,from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n))return false;
    return true;
  };
  if(clear(point,target))return [target];
  const key=p=>p.x*1000+p.z;
  const start={x:Math.round(point.x*2)/2,z:Math.round(point.z*2)/2};
  const q=[],seen=new Set();
  for(const dx of [0,-.5,.5])for(const dz of [0,-.5,.5]){
    const p={x:start.x+dx,z:start.z+dz};
    if(clear(point,p)){q.push(p);seen.add(key(p))}
  }
  for(let i=0;i<q.length;i++){
    const p=q[i];
    if(Math.hypot(p.x-target.x,p.z-target.z)<.6&&clear(p,target)){
      let steps=[target],v=p;
      while(v){steps.unshift(v);v=v.prev}
      const result=[];let source=point;
      for(let j=0;j<steps.length;j++){
        while(j+1<steps.length&&clear(source,steps[j+1]))j++;
        source=steps[j];result.push(source);
      }
      return result;
    }
    for(const [dx,dz] of [[.5,0],[0,.5],[-.5,0],[0,-.5]]){
      const n={x:p.x+dx,z:p.z+dz,prev:p};
      if(!seen.has(key(n))&&openSpace(a,data,n.x,n.z)){seen.add(key(n));q.push(n)}
    }
  }
  return null;
}
const metal='#395756',oak='#ae7346',white='#f7e6c6',light='#ffcb72';
export function gallery(a,data,f,total){
  const g=new T.Group(),{mid,front}=a;
  g.position.set(mid,0,front);
  const b=(color,x,y,z,w,h,d,emit=false)=>block(g,color,x,y,z,w,h,d,emit);
  const platform=(x,z,w,d)=>{b('#8d8b7d',x,-.18,z,w,.33,d);b('#cdbb9f',x,-.041,z,w,.07,d)};
  platform(0,1.5,2*mid,3);
  const rear=data.room.entry.z+1.7,gap=front-rear;
  if(gap>.01){
    const dx=data.room.entry.x-mid;
    platform(dx,-gap/2,3.45,gap);
    for(const s of [-1,1])b(metal,dx+s*1.7,1.47,-gap/2,.12,2.94,gap);
  }
  // Side landings around the open stairwell.
  platform((-mid-1.25)/2,4.55,mid-1.25,3.1);
  platform((mid+8.75)/2,4.55,mid-8.75,3.1);
  if(total===1)platform(3.75,4.55,10,3.1);
  for(const sign of [-1,1]){
    b(metal,sign*(mid-.1),1.32,3,.16,2.64,6.1);
    b(oak,sign*(mid-.1),2.66,3,.24,.16,6.1);
  }
  for(const [start,end] of (f===1?[[-mid,-6.55],[-3.45,mid]]:[[-mid,mid]])){
    b(metal,(start+end)/2,1.54,6.03,end-start,.14,.12);
    b(oak,(start+end)/2,2.91,6.03,end-start,.2,.24);
    for(let i=start;i<end;i+=3)b(metal,i,1.46,6.03,.11,2.91,.12);
  }
  for(const x of [-6.55,-3.45])b(metal,x,4.6,6.03,.16,9.2,.16);
  if(f>1){
    b(metal,-5,7.5,6.02,3.2,.24,.2);
    b(oak,-5,2.95,6.02,3.2,.19,.38);
  }
  if(f===1)b(light,-5,7.62,6.03,3.43,.18,.26,true);
  if(total>1){
    for(const x of [-10.93,-7.15])b(metal,x,4.9,4.55,.21,STOREY,3.11);
    b(metal,-9.04,8.38,3.1,3.8,2.44,.24);
    b(light,-9.04,7.64,2.94,2.36,.23,.14,true);
    for(let i=0;i<f;i++)b('#f9dc80',-10.53+(i%6)*.45,8.24+Math.floor(i/6)*.46,2.95,.26,.28,.09,true);
    b(metal,3.75,2.72,3.03,10,.16,.13);
    for(let i=0;i<=5;i++)b(metal,-1.25+i*2,1.35,3.03,.12,2.7,.12);
    if(f<total){
      for(let i=0;i<16;i++){
        const x=-1.25+(i+.5)*10/16,y=(i+1)*STOREY/16;
        b(oak,x,y-.35,4.55,.624,.59,2.85);
        b(white,x,y-.04,4.55,.625,.08,2.87);
        if(i%2===0)b(metal,x,y+1.32,5.86,.1,2.75,.1);
      }
      const hand=b(metal,3.75,STOREY/2+2.96,5.86,Math.hypot(10,STOREY),.18,.18);
      hand.rotation.z=Math.atan2(STOREY,10);
    }
  }
  return g;
}
export function liftCabin(a){
  const g=new T.Group();
  g.position.set(a.mid-9.04,0,a.front+4.55);
  const b=(...args)=>block(g,...args);
  b(metal,0,-.04,0,3.6,.11,3.06);
  b(white,0,7.19,0,3.6,.16,3.06);
  b(light,0,7.07,0,2.7,.11,1.7,true);
  b(metal,0,1.22,1.46,3.68,2.44,.16);
  b(oak,0,2.63,1.36,3.68,.18,.26);
  const doors=[-1,1].map(sign=>b('#607879',sign*.9,3.53,-1.48,1.8,7.06,.15));
  return {model:g,move(y,open){
    g.position.y=y;
    doors.forEach((d,i)=>{d.scale.x=Math.max(.045,1.8*(1-open));d.position.x=(i?1:-1)*(1.8-d.scale.x*.5)});
  }};
}
export function makeFloor(a,data,f,total){
  const root=shell(data.room,true,true);
  root.add(gallery(a,data,f,total));
  for(const item of data.items)root.add(furniture(item));
  const group=batchModels(root);
  group.position.y=data.base;
  return group;
}
export function clearModel(model){
  model.removeFromParent();
  model.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
}
