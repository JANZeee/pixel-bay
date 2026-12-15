import {walkable,spawn} from './explore.js?v=life28';
import * as T from './vendor/three.module.js';
import {address,conceal,makeFloor,liftCabin,openSpace,routeToLanding,clearModel,floorData,STOREY,EYE} from './live-building.js?v=life28';
import {floors} from './rooms.js?v=life28';
import {getBuilding} from './catalog.js?v=life28';

const smooth=t=>t*t*(3-2*t);
const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class Visit{
  constructor(explore,batch,edit,message){
    this.view=explore;this.s=explore.stride;this.batch=batch;this.edit=edit;this.message=message;
    this.queue=[];
    const el=this.el=document.createElement('div');el.id='floor-hud';
    el.innerHTML=`<div id="floor-name"></div><div class="floor-tools">
      <button id="visit-exit">出楼 I</button><button id="visit-window">临窗</button>
      <button id="step-down">下楼</button><button id="step-up">上楼</button>
      <label id="lift-label">电梯<select aria-label="电梯目的楼层" id="lift-to"></select></label>
      <button id="visit-edit">布置</button></div>`;
    document.querySelector('#walk-hud').append(el);
    const get=this.get=id=>el.querySelector('#'+id);
    get('visit-exit').onclick=()=>this.leave();
    get('step-up').onclick=()=>this.travel(this.floor+1,true);
    get('step-down').onclick=()=>this.travel(this.floor-1,true);
    get('lift-to').onchange=e=>{const f=+e.target.value;e.target.blur();e.target.value=this.floor;this.travel(f,false)};
    get('visit-window').onclick=()=>this.window();
    get('visit-edit').onclick=()=>{if(!this.busy)this.edit(this.cell,this.floor)};
  }
  get busy(){return !!(this.anim||this.queue.length)}
  mount(cell,plans,preview=false){
    this.clear();
    this.cell=cell;this.plans=plans;this.preview=preview;
    const a=this.a=address(this.view.city,cell);
    const valid=p=>walkable(this.view.city,this.view.obstacles,p.x,p.z);
    // A rotated DIY facade may face another lot or even the map edge.
    if(!valid(a.outside)){
      const back=spawn(this.view.city,this.view.obstacles,cell.x,cell.z);
      if(back)a.outside.set(back.x,back.y,back.z);
      else if(valid(this.s))a.outside.set(this.s.x,this.s.y,this.s.z);
      else a.outside=null;
    }
    this.total=floors(cell);this.levels=new Map();
    this.root=new T.Group();this.root.matrixAutoUpdate=false;this.root.matrix.copy(a.matrix);
    this.view.scene.add(this.root);
    this.lift=liftCabin(a);
    if(this.total>1)this.root.add(this.lift.model);
    this.fill=new T.PointLight('#ffe0aa',.046,1.3,2);
    this.ceiling=new T.PointLight('#ffe1b0',.014,.79,2);
    this.view.scene.add(this.fill,this.ceiling);
    this.bind();
    this.get('lift-to').innerHTML=Array.from({length:this.total},(_,i)=>`<option value="${i+1}">${i+1} F</option>`).join('');
    this.get('visit-edit').textContent=preview?'返回布置':'布置';
    this.get('visit-exit').hidden=preview;
    this.setFloor(1);
    document.body.classList.add('visiting');
    this.s.keys.clear();this.view.drag=null;
  }
  bind(){
    if(this.host===this.batch())return;
    this.host=this.batch();
    this.restore=conceal(this.host,this.view.city.cells.indexOf(this.cell));
  }
  register(f){
    if(!this.levels.has(f)){
      const data=floorData(this.cell,f,this.plans);
      const model=makeFloor(this.a,data,f,this.total);this.root.add(model);
      this.levels.set(f,{...data,model});
    }
    return this.levels.get(f);
  }
  setFloor(f){
    this.floor=f;this.data=this.register(f);
    this.lift.move(this.data.base,1);
    for(const [n,d]of this.levels)if(n!==f){clearModel(d.model);this.levels.delete(n)}
    this.ui();
  }
  ui(status=''){
    const g=this.get;
    g('floor-name').textContent=getBuilding(this.cell).name+'　'+this.floor+' / '+this.total+' F　'+(status||this.info||'拖动环视 · WASD 移动');
    g('step-down').hidden=g('step-up').hidden=g('lift-label').hidden=this.total===1;
    g('step-down').disabled=this.floor===1||!!status;
    g('step-up').disabled=this.floor===this.total||!!status;
    g('lift-to').value=this.floor;
    for(const id of ['lift-to','visit-exit','visit-window','visit-edit'])g(id).disabled=!!status;
  }
  clear(){
    if(!this.cell)return;
    this.restore?.();this.host=null;this.restore=null;
    clearModel(this.root);this.fill.removeFromParent();this.ceiling.removeFromParent();this.levels.clear();
    this.cell=null;this.preview=false;this.anim=null;this.queue=[];this.s.keys.clear();
    document.body.classList.remove('visiting');
  }
  place(cell,plans,f,point,preview){
    this.mount(cell,plans,preview);this.setFloor(f);
    const {x,z}=point||this.data.room.entry;
    this.snap(this.a.world(x,this.data.base+EYE,z),this.a.angle,-.15);
    if(point)this.s.yaw+=Math.atan2(x-this.a.mid,z-this.a.front*.5);
  }
  snap(p,yaw,pitch){
    this.s.x=p.x;this.s.z=p.z;this.s.y=p.y;this.s.yaw=yaw;this.s.pitch=pitch;
  }
  move(x,z,yaw,pitch=-.11,time=0,base=this.data.base,extra={}){
    this.queue.push({p:this.a.world(x,base+EYE,z),yaw:this.a.angle+yaw,pitch,time,...extra});
  }
  atDoor(cell){
    if(!this.s.keys.has('w')&&!this.s.keys.has('arrowup'))return false;
    const a=address(this.view.city,cell);
    return Math.hypot(this.s.x-a.outside.x,this.s.z-a.outside.z)<.065&&Math.cos(this.s.yaw-a.angle)>.8;
  }
  arrive(cell){
    if(this.cell)return;
    this.mount(cell,cell.rooms);
    const {gate,front,local,mid}=this.a;
    const p=local(this.s.x,this.s.y,this.s.z);
    // The entrance is recessed within the lot. Approach from the perimeter
    // to keep a side entrance from carrying the viewpoint through a wall.
    const edge=mid+1.88,side=p.x<mid?mid-edge:mid+edge;
    const z=front+7.78;
    if(p.z<front+6.2){
      if(p.z<0)this.move(side,-2,0);
      this.move(side,z,0);
    }
    this.move(gate,z,0,-.04);
    this.move(gate,front+1.48,0,-.07,.65);
    this.toDoor(1);
    this.ui('进入大堂');
  }
  toDoor(f){
    const data=this.register(f),{x,z}=data.room.entry;
    this.move(x,this.a.front+1.48,0,-.08,0,data.base);
    this.move(x,z,0,-.16,0,data.base);
  }
  approach(){
    const path=routeToLanding(this.a,this.data,this.a.local(this.s.x,this.s.y,this.s.z));
    if(!path){this.message('通道被隔断或家具挡住了，可在布置中调整。');return false}
    for(const p of path)this.move(p.x,p.z,Math.PI,-.1);
    return true;
  }
  window(){
    if(this.busy)return;
    const {room}=this.data,a=this.a,pos=a.local(this.s.x,this.s.y,this.s.z);
    // Prefer a corner window looking down the street, then the gallery bay.
    const choices=[];
    for(const i of [...room.cells].reverse()){
      const col=i%3,row=Math.floor(i/3);
      for(const side of [1,-1]){
        if(col+side>=0&&col+side<3&&room.active(i+side))continue;
        const x=(col+.5+side*.5)*room.dx-side*3.5;
        choices.push({x,z:(row+.5)*room.dz+.6,yaw:-side*2.01});
      }
    }
    choices.push({x:a.mid-5,z:a.front+3.9,yaw:Math.PI});
    for(const target of choices){
      if(!openSpace(a,this.data,target.x,target.z))continue;
      const path=routeToLanding(a,this.data,pos,target);
      if(!path)continue;
      for(const p of path)this.move(p.x,p.z,target.yaw,this.floor===1?-.08:-.31);
      this.ui('前往窗边');return;
    }
    this.message('窗前的通道被挡住了，可在布置中调整。');
  }
  travel(f,stairs,then){
    if(this.busy||!Number.isInteger(f)||f<1||f>this.total||f===this.floor)return;
    if(stairs&&Math.abs(f-this.floor)!==1)return;
    if(!this.approach())return;
    const a=this.a,x=a.mid,z=a.front,from=this.data.base,to=this.register(f).base;
    if(stairs){
      const sign=f>this.floor?1:-1,start=x+(sign>0?-2.63:10),end=x+(sign>0?10:-2.63);
      const yaw=-sign*Math.PI/2;
      this.move(start,z+1.5,Math.PI);
      this.move(start,z+4.55,yaw,sign>0?.16:-.51,.6);
      this.move(x+(sign>0?-1.25:8.75),z+4.55,yaw,sign>0?.23:-.58,.28);
      this.move(x+(sign>0?8.75:-1.25),z+4.55,yaw,sign>0?.21:-.58,1.85,to,{steps:true});
      this.move(end,z+4.55,yaw,-.12,.35,to);
      this.move(end,z+1.52,Math.PI,-.14,.6,to);
    }else{
      this.move(x-9.04,z+1.48,Math.PI);
      this.move(x-9.04,z+4.45,Math.PI,-.08,.56);
      this.move(x-9.04,z+4.45,Math.PI,-.13,.46,from,{doors:-1});
      this.move(x-9.04,z+4.45,Math.PI,-.16,.9+Math.abs(this.floor-f)*.49,to,{ride:true});
      this.move(x-9.04,z+4.45,0,-.06,.72,to,{doors:1});
      this.move(x-9.04,z+1.5,0,-.12,.49,to);
    }
    this.move(x-5,z+1.6,Math.PI,-.15,0,to);
    this.move(x-5,z+3.85,Math.PI+.16,-.18,.52,to,{done:()=>{this.setFloor(f);then?.()}});
    this.ui((stairs?'沿楼梯前往 ':'乘观光电梯前往 ')+f+' 层');
  }
  leave(){
    if(!this.cell||this.busy)return;
    if(this.preview){this.edit(this.cell,this.floor);return}
    if(this.floor>1){this.travel(1,false,()=>this.leave());return}
    const {gate,front,outside,angle}=this.a;
    if(!outside){this.message('附近没有通道，按 F 返回总览。');return}
    const here=this.a.local(this.s.x,this.s.y,this.s.z);
    if(Math.abs(here.x-gate)>1||here.z<front+1.4){
      if(!this.approach())return;
      this.move(gate,front+1.5,Math.PI);
    }
    this.queue.push({p:outside.clone().setY(.237),yaw:angle+Math.PI,pitch:-.04,time:.95,done:()=>this.clear()});
    this.ui('走出大堂');
  }
  advance(dt){
    const s=this.s;
    if(!this.anim){
      const next=this.queue.shift(),start=new T.Vector3(s.x,s.y,s.z);
      this.anim={...next,start,dir:s.yaw,look:s.pitch,t:0,duration:next.time||Math.max(.34,start.distanceTo(next.p)/.39)};
    }
    const k=this.anim,t=Math.min(1,k.t+=dt/k.duration),r=smooth(t);
    const p=k.start.clone().lerp(k.p,r);
    if(k.steps)p.y+=Math.sin(r*Math.PI*32)*.003;
    if(k.ride)this.lift.move(this.a.local(p.x,p.y,p.z).y-EYE,0);
    if(k.doors)this.lift.move(this.a.local(p.x,p.y,p.z).y-EYE,k.doors===1?r:1-r);
    this.snap(p,k.dir+short(k.yaw-k.dir)*r,T.MathUtils.lerp(k.look,k.pitch,r));
    if(t===1){this.anim=null;k.done?.();if(this.cell&&!this.busy)this.ui()}
  }
  frame(dt,night){
    const s=this.s;this.bind();
    const a=this.a;
    if(this.busy){
      this.advance(dt);s.update(0,innerWidth,innerHeight,0,()=>false);
    }else{
      s.update(dt,innerWidth,innerHeight,.188,(x,z)=>{
        const p=a.local(x,s.y,z);return openSpace(a,this.data,p.x,p.z);
      });
      const p=a.local(s.x,s.y,s.z);
      if(!this.preview&&this.floor===1&&p.z>a.front+5.12&&Math.abs(p.x-a.gate)<1)this.leave();
    }
    if(this.cell){
      this.fill.position.copy(s.camera.position);this.fill.position.y+=.054;
      this.fill.intensity=.048+night*.095;
      // Keep the room softly lit after sunset without lighting the whole street.
      const center=a.world(this.data.room.entry.x,this.data.base+7.3,this.data.room.entry.z-4);
      this.ceiling.position.copy(center);
      this.ceiling.intensity=.014+night*.19;
    }
  }
}
