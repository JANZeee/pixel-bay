import * as T from './vendor/three.module.js';
import {FURNITURE,TONES,size,fits,canWalk,floors,layout,furnished} from './rooms.js?v=20261216-walk3';
import {Stride,pad,padHTML} from './stride.js?v=20261216-walk3';
import {shell,furniture} from './room-model.js?v=20261216-walk3';
const clone=x=>structuredClone(x);
const snap=n=>Math.round(n*2)/2;
const plane=new T.Plane(new T.Vector3(0,1,0),0);
export class Interior{
  constructor(){
    const dlg=this.dialog=document.createElement('dialog');
    dlg.id='room-editor';
    const get=this.get=id=>dlg.querySelector('#'+id);
    dlg.innerHTML=`<header><div><small>PIXEL BAY　/　INTERIORS</small><h2 id="room-title"></h2></div>
      <select id="floor-choice" aria-label="室内楼层"></select><button id="room-top">俯视</button><button id="tour-room">室内漫游</button>
      <button id="room-close" aria-label="关闭室内布置">×</button></header>
      <div class="room-body"><div id="room-stage" tabindex="0" aria-label="室内三维布置区">
        <div id="room-hint" role="status"></div>${padHTML}</div>
      <aside><div class="room-row"><b>家具与装饰</b><span id="room-count"></span></div>
        <div id="furn-list"></div><div id="room-tones">${TONES.map((t,i)=>`<button style="background:${t}" aria-label="${['松绿','胡桃木','姜黄','雾蓝','陶红','米白'][i]}" data-tone="${i}"></button>`).join('')}</div>
        <div class="room-row"><button id="room-pick">选择</button><button id="room-rotate">旋转 R</button><button id="room-delete">移除</button></div>
        <div class="room-row"><button id="room-preset">推荐布置</button><button id="room-clear">清空本层</button></div>
      </aside></div>
      <footer><button id="room-back">撤销</button><button id="room-redo">重做</button>
        <span>布置免费 · 随城市存档保存</span><button id="room-save">保存布置</button></footer>`;
    document.body.append(dlg);
    const el=this.el=get('room-stage');
    const renderer=this.renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;
    const scene=this.scene=new T.Scene();
    const cam=this.cam=new T.OrthographicCamera(-1,1,1,-1,.05,400);
    const light=this.sun=new T.DirectionalLight('#ffe2b7',3.5);
    light.castShadow=true;light.shadow.mapSize.set(1536,1536);
    light.shadow.normalBias=.034;light.shadow.bias=-.00016;
    scene.add(light,light.target,new T.HemisphereLight('#f2f7ff','#e6b892',1.79));
    this.lamps=Array.from({length:4},()=>{
      const lamp=new T.PointLight('#ffbe71',0,10,2);scene.add(lamp);return lamp;
    });
    const rim=new T.DirectionalLight('#b9d6f6',1.4);rim.position.set(-2,4,-4);scene.add(rim);
    el.append(renderer.domElement);
    this.cursor=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:'#258968',transparent:true,opacity:.39,depthWrite:false}));
    this.ray=new T.Raycaster();
    this.stride=new Stride();pad(el,this.stride.keys);
    // Generate thumbnails with the same models and lighting as the editor.
    renderer.setSize(112,72,false);light.position.set(5,10,6);
    for(const [kind,[label,,,tone]] of Object.entries(FURNITURE)){
      const model=furniture({x:0,z:0,turn:0,kind,tone});
      scene.add(model);this.fit(model,112,72,true);renderer.render(scene,cam);scene.remove(model);
      const b=document.createElement('button');b.dataset.kind=kind;
      b.innerHTML=`<img alt="" src="${renderer.domElement.toDataURL()}">${label}`;
      get('furn-list').append(b);
      b.onclick=()=>{this.reset();this.brush={kind,tone,turn:0};this.sync()};
    }
    scene.add(this.cursor);
    get('floor-choice').onchange=e=>{this.floor=+e.target.value;this.reset();this.build()};
    get('room-pick').onclick=()=>{this.reset();this.sync()};
    get('room-rotate').onclick=()=>this.change('turn',((this.current?.turn||0)+1)%4);
    for(const b of dlg.querySelectorAll('[data-tone]'))b.onclick=()=>this.change('tone',+b.dataset.tone);
    get('room-delete').onclick=()=>{if(this.index>=0)this.commit(this.list.filter((_,i)=>i!==this.index))};
    get('room-back').onclick=()=>this.undo(false);
    get('room-redo').onclick=()=>this.undo(true);
    get('room-preset').onclick=()=>this.commit(furnished(this.cell,this.floor));
    get('room-clear').onclick=()=>this.commit([]);
    get('room-close').onclick=()=>dlg.close();
    get('room-save').onclick=()=>{
      const saved=clone(this.draft);
      // Merely visiting a floor need not bake its default layout into a save.
      for(const f of Object.keys(saved))if(!this.cell.rooms?.[f]&&JSON.stringify(saved[f])===JSON.stringify(furnished(this.cell,+f)))delete saved[f];
      if(this.apply(saved))dlg.close();
    };
    get('room-top').onclick=()=>{
      this.top=!this.top;get('room-top').textContent=this.top?'立体':'俯视';
      this.resize();
    };
    get('tour-room').onclick=()=>this.tour(!this.inside);
    dlg.oncancel=e=>{if(this.inside){e.preventDefault();this.tour(false)}};
    dlg.onclose=()=>{this.stride.keys.clear();this.finish()};
    dlg.onkeydown=e=>{
      if(e.target.tagName==='SELECT'&&e.key!=='Escape')return;
      const k=e.key.toLowerCase();
      if(this.inside){this.stride.keys.add(k);if(k.startsWith('arrow'))e.preventDefault();return}
      if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();this.undo(e.shiftKey)}
      if(this.index>=0&&k.startsWith('arrow')){
        e.preventDefault();
        const {x,z}=this.current;
        this.put({...this.current,x:x+(k==='arrowleft'?-.5:k==='arrowright'?.5:0),z:z+(k==='arrowup'?-.5:k==='arrowdown'?.5:0)});
      }
      if(k==='r')get('room-rotate').click();
      if(k==='delete'||k==='backspace')get('room-delete').click();
    };
    dlg.onkeyup=e=>this.stride.keys.delete(e.key.toLowerCase());
    window.addEventListener('blur',()=>this.stride.keys.clear());
    el.ondblclick=e=>{
      if(this.inside||this.brush||this.index>=0||e.target.closest('button'))return;
      const {x,z}=this.ground(e);
      if(canWalk(this.room,this.list,x,z))this.startHere({x,z});
    };
    el.onpointerdown=e=>this.down(e);
    el.onpointermove=e=>this.move(e);
    el.onpointerup=e=>this.up(e);
    el.onlostpointercapture=e=>{if(this.drag?.id===e.pointerId){this.drag=null;this.build()}};
    el.onpointerleave=()=>{if(!this.drag&&this.brush){this.cursor.visible=false;this.dirty=true}};
  }
  fit(model,w,h,icon=false){
    const box=new T.Box3().setFromObject(model),center=box.getCenter(new T.Vector3()),c=this.cam;
    c.position.copy(center).add(this.top&&!this.inside?new T.Vector3(0,110,.001):new T.Vector3(51,icon?51:103,93));c.lookAt(center);c.updateMatrixWorld();
    const view=box.clone().applyMatrix4(c.matrixWorldInverse),extent=view.getSize(new T.Vector3());
    const half=Math.max(extent.x*h/w,extent.y)*(icon?.53:.56);
    Object.assign(c,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});c.updateProjectionMatrix();
    this.sun.position.copy(center).add(new T.Vector3(34,95,28));
    this.sun.target.position.copy(center);
    const s=extent.x*.7+4;
    Object.assign(this.sun.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:.1,far:250});
    this.sun.shadow.camera.updateProjectionMatrix();
  }
  open(c,name,apply,finish,visit=false){
    this.cell=c;this.apply=apply;this.finish=finish;
    this.draft=clone(c.rooms||{});this.history=[];this.future=[];this.floor=1;
    this.get('room-title').textContent=name+' · 室内布置';
    this.get('floor-choice').innerHTML=Array.from({length:floors(c)},(_,i)=>`<option value="${i+1}">${i+1} 层</option>`).join('');
    this.dialog.showModal();this.tour(visit);
  }
  tour(on){
    this.inside=on;this.dialog.classList.toggle('touring',on);
    this.get('tour-room').textContent=on?'返回布置':'室内漫游';
    this.reset();this.build();this.el.focus();
  }
  startHere(position){
    this.tour(true);
    this.stride.x=position.x;this.stride.z=position.z;
    const {dx,dz}=this.room;
    this.stride.yaw=Math.atan2(position.x-dx*1.5,position.z-dz*1.5);
  }
  reset(){this.index=-1;this.brush=null;this.drag=null;this.cursor.visible=false}
  get current(){return this.brush||this.list[this.index]}
  get list(){return this.draft[this.floor]??=furnished(this.cell,this.floor)}
  build(){
    if(this.model)this.scene.remove(this.model);
    this.room=layout(this.cell,this.floor);
    const model=this.model=shell(this.room,this.inside);
    this.items=this.list.map((item,i)=>{
      const m=furniture(item);m.traverse(o=>o.userData.item=i);model.add(m);return m;
    });
    this.scene.add(model);
    if(this.inside){
      Object.assign(this.stride,this.room.entry,{y:4.65,pitch:-.19,yaw:0});this.stride.keys.clear();
    }
    const lit=this.list.filter(p=>p.kind==='lamp');
    this.lamps.forEach((l,i)=>{
      l.intensity=lit[i]?13:0;
      if(lit[i])l.position.set(lit[i].x,3.43,lit[i].z);
    });
    this.resize();this.sync();
  }
  resize(){
    const w=this.w=this.el.clientWidth,h=this.h=this.el.clientHeight;
    if(!w||!h)return;
    this.renderer.setSize(w,h,false);this.fit(this.model,w,h);this.dirty=true;
  }
  frame(dt){
    if(!this.dialog.open)return;
    if(this.w!==this.el.clientWidth||this.h!==this.el.clientHeight)this.resize();
    if(!this.inside&&!this.dirty)return;
    if(this.inside)this.stride.update(dt,this.w,this.h,6.2,(x,z)=>canWalk(this.room,this.list,x,z));
    this.renderer.render(this.scene,this.inside?this.stride.camera:this.cam);this.dirty=false;
  }
  hint(text){this.get('room-hint').textContent=text}
  sync(){
    const cur=this.current,g=this.get;
    g('floor-choice').value=this.floor;
    g('room-count').textContent=this.list.length+' / 64';
    g('room-rotate').disabled=!cur;g('room-delete').disabled=this.index<0;
    g('room-back').disabled=!this.history.length;g('room-redo').disabled=!this.future.length;
    for(const b of this.dialog.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===cur?.kind));
    for(const b of this.dialog.querySelectorAll('[data-tone]')){
      b.disabled=!cur;b.setAttribute('aria-pressed',String(+b.dataset.tone===cur?.tone));
    }
    this.hint(this.inside?'WASD 移动 · 拖动环视 · Esc 返回':this.brush?
      FURNITURE[cur.kind][0]+' · '+cur.turn*90+'° · 点地板放置，按 R 旋转':
      cur?FURNITURE[cur.kind][0]+' · 拖动移动 · 方向键微调 · R 旋转':'点地板放置 · 拖动家具 · 双击空地漫游');
    this.cursor.visible=false;
    if(this.index>=0)this.highlight(cur,true);
    this.dirty=true;
  }
  highlight(item,valid){
    const [w,d]=size(item);
    this.cursor.visible=true;this.cursor.position.set(item.x,.14,item.z);
    this.cursor.scale.set(w+.17,.028,d+.17);
    this.cursor.material.color.set(valid?'#10aa76':'#e92c20');this.dirty=true;
  }
  change(key,value){
    if(this.brush){this.brush[key]=value;this.sync();return}
    if(this.index>=0)this.put({...this.current,[key]:value});
  }
  commit(items,index=-1){
    const f=this.floor;
    if(JSON.stringify(items)!==JSON.stringify(this.list)){
      this.history.push({f,list:this.list});this.future=[];if(this.history.length>60)this.history.shift();
      this.draft[f]=items;
    }
    this.reset();this.index=index;this.build();
  }
  undo(redo){
    const from=redo?this.future:this.history,to=redo?this.history:this.future;
    if(!from.length)return;
    const {f,list}=from.pop();this.floor=f;to.push({f,list:this.list});
    this.draft[f]=list;this.reset();this.build();
  }
  put(item){
    const i=this.index<0?this.list.length:this.index;
    if(i>=64||!fits(this.room,this.list,item,i)){
      this.build();this.hint(i>=64?'每层最多 64 件':'请避开门口、墙面和其他家具');return;
    }
    const items=this.list.slice();items[i]=item;this.commit(items,i);
  }
  ground(e){
    const r=this.el.getBoundingClientRect();
    this.ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},this.cam);
    return this.ray.ray.intersectPlane(plane,new T.Vector3());
  }
  down(e){
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
    this.el.focus();this.el.setPointerCapture(e.pointerId);
    const drag=this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(this.inside)return;
    drag.origin=this.ground(e);
    if(!this.brush){
      const [hit]=this.ray.intersectObjects(this.items,true);
      this.index=hit?.object.userData.item??-1;this.sync();
    }
  }
  move(e){
    const p=this.drag;
    if(!p||p.id!==e.pointerId){
      if(this.brush&&!this.inside){const pt=this.ground(e),item={...this.brush,x:snap(pt.x),z:snap(pt.z)};this.highlight(item,fits(this.room,this.list,item))}
      return;
    }
    if(this.inside){this.stride.look(e.clientX-p.x,e.clientY-p.y);p.x=e.clientX;p.y=e.clientY;return}
    if(!this.current||!this.brush&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<3&&!p.item)return;
    const pt=this.ground(e),base=this.current;
    const item=p.item={...base,x:snap(pt.x+(this.brush?0:base.x-p.origin.x)),z:snap(pt.z+(this.brush?0:base.z-p.origin.z))};
    if(this.index>=0)this.items[this.index].position.set(item.x,0,item.z);
    this.highlight(item,fits(this.room,this.list,item,this.index));
  }
  up(e){
    if(this.drag?.id!==e.pointerId)return;
    this.move(e);const {item}=this.drag;this.drag=null;
    if(item)this.put(item);
  }
}
