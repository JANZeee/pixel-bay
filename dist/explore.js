import * as T from './vendor/three.module.js';
import {Stride,padHTML,pad} from './stride.js?v=bay29';
import {roadSurface} from './scene-geometry.js?v=bay29';
import {habitable} from './rooms.js?v=bay29';

export function nearby(city,x,z,accept){
  let best=null,dist=Infinity;
  for(const c of city.cells){
    if(!accept(c))continue;
    const d=c.design,odd=d?.rotation%2,w=(odd?d.depth:d?.width)||1,h=(odd?d.width:d?.depth)||1;
    const dx=Math.max(0,c.x-.5-x,x-c.x-w+.5),dz=Math.max(0,c.z-.5-z,z-c.z-h+.5);
    const s=Math.hypot(dx,dz);
    if(s<dist){best=c;dist=s}
  }
  return {cell:best,dist};
}
export function walkable(city,obstacles,x,z){
  for(const a of [-.026,.026])for(const b of [-.026,.026]){
    const c=city.cell(Math.round(x+a),Math.round(z+b));
    if(!c||c.type!=='road'&&(c.type||c.terrain==='water'))return false;
  }
  return !obstacles.some(b=>Math.abs(x-b.x)<b.w*.5+.02&&Math.abs(z-b.z)<b.d*.5+.02);
}
export function spawn(city,obstacles,x,z){
  const road=nearby(city,x,z,c=>c.type==='road'&&c.connected&&c.terrain==='land').cell||
    nearby(city,x,z,c=>c.type==='road').cell;
  if(!road)return null;
  const linked=(dx,dz)=>city.cell(road.x+dx,road.z+dz)?.type==='road';
  let horizontal=linked(1,0)||linked(-1,0);
  if(horizontal&&linked(0,-1)&&Math.abs(x-road.x)>Math.abs(z-road.z))horizontal=false;
  const side=Math.sign(horizontal?z-road.z:x-road.x)||1;
  for(const off of [side*.454,-side*.454,0]){
    const sx=road.x+(horizontal?0:off),sz=road.z+(horizontal?off:0);
    if(walkable(city,obstacles,sx,sz)){
      const dir=horizontal?(linked(-1,0)?1:-1):(linked(0,-1)?1:-1);
      const yaw=horizontal?dir*(Math.PI/2-off*.63):(dir===1?0:Math.PI)+dir*off*.63;
      // Start near the leading edge of a block, clear of the bench backs.
      const ax=sx-(horizontal?dir*.36:0),az=sz-(horizontal?0:dir*.36);
      const free=walkable(city,obstacles,ax,az);
      return {x:free?ax:sx,z:free?az:sz,y:roadSurface(road)+.17,yaw,pitch:.017};
    }
  }
  return null;
}
function skyDome(){
  const material=new T.ShaderMaterial({
    uniforms:{sun:{value:new T.Vector3()},night:{value:0}},depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 v;uniform vec3 sun;uniform float night;
      float skyHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float haze(vec2 uv){
        vec2 i=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        return mix(mix(skyHash(i),skyHash(i+vec2(1,0)),f.x),
                   mix(skyHash(i+vec2(0,1)),skyHash(i+vec2(1)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(v);
        float h=smoothstep(-.09,.68,d.y);
        vec3 tint=mix(vec3(.97,.84,.68),vec3(.26,.54,.85),h);
        float a=max(dot(d,sun),0.);
        tint+=vec3(1.,.63,.3)*(.5*pow(a,12.)+2.*pow(a,400.)+6.*smoothstep(.9997,.99985,a));
        tint=mix(tint,mix(vec3(.115,.15,.195),vec3(.012,.024,.057),h),night);
        if(d.y>.035){
          vec2 q=floor(d.xz/(d.y+.24)*89.)/32.;
          float cloud=.73*haze(q)+.27*haze(q*3.5);
          float density=floor(smoothstep(.51,.87,cloud)*5.)*.2*smoothstep(.035,.29,d.y);
          vec3 vapor=mix(vec3(1.07,.98,.89),vec3(.14,.16,.22),night);
          tint=mix(tint,vapor,density*(.57-.34*night)*(1.-pow(a,45.)));
          vec2 skyUV=d.xz/(1.+d.y)*290.;
          float star=step(.996,skyHash(floor(skyUV)))*(1.-smoothstep(.08,.38,length(fract(skyUV)-.5)));
          tint+=vec3(.62,.77,1.)*star*night*h*(1.-density);
        }
        gl_FragColor=vec4(tint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(110,32,16),material);
  sky.frustumCulled=false;sky.renderOrder=-100;sky.visible=false;return sky;
}
export class Explore{
  constructor(scene,canvas,city,obstacles,enter,exit,graphics){
    this.stride=new Stride();this.city=city;this.obstacles=obstacles;
    this.sky=skyDome();scene.add(this.sky);this.scene=scene;
    this.enter=()=>{if(this.door){this.stride.keys.clear();this.drag=null;enter(this.door)}};
    const root=document.createElement('div');root.id='walk-hud';
    root.innerHTML=`<div id="walk-info"><b>第一人称</b><span id="walk-coord"></span><span id="walk-signal"></span></div>
      <div id="walk-tools"><button id="leave-walk">返回城市　F</button><button id="walk-enter"></button>
      <button id="walk-light">光影</button><span>WASD 行走 · 拖动环视 · Shift 加速</span></div>${padHTML}`;
    document.body.append(root);pad(root,this.stride.keys);
    this.entry=root.querySelector('#walk-enter');this.entry.onclick=this.enter;
    this.info=root.querySelector('#walk-coord');this.signal=root.querySelector('#walk-signal');
    root.querySelector('#leave-walk').onclick=exit;
    root.querySelector('#walk-light').onclick=()=>{this.stride.keys.clear();graphics()};
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active)return;
      e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);this.drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    },true);
    canvas.addEventListener('pointermove',e=>{
      if(!this.active)return;
      e.stopImmediatePropagation();const p=this.drag;
      if(p?.id===e.pointerId){this.stride.look(e.clientX-p.x,e.clientY-p.y);p.x=e.clientX;p.y=e.clientY}
    },true);
    canvas.addEventListener('lostpointercapture',()=>this.drag=null);
    canvas.addEventListener('wheel',e=>{if(this.active){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false});
    window.addEventListener('keyup',e=>this.stride.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>this.stride.keys.clear());
  }
  start(x,z){
    const at=spawn(this.city,this.obstacles,x,z);
    if(!at)return false;
    Object.assign(this.stride,at);this.active=true;this.sky.visible=true;
    document.body.classList.add('walking');return true;
  }
  stop(){
    this.visit?.clear();this.stride.keys.clear();this.active=false;this.sky.visible=false;
    document.body.classList.remove('walking');
  }
  frame(dt,traffic,lighting,night){
    const s=this.stride;
    this.sky.material.uniforms.sun.value.copy(lighting.sunDirection);
    this.sky.material.uniforms.night.value=night;
    if(this.visit?.cell){
      this.visit.frame(dt,night);this.sky.position.copy(s.camera.position);return;
    }
    s.update(dt,innerWidth,innerHeight,.43,(x,z)=>walkable(this.city,this.obstacles,x,z));
    const c=this.city.cell(Math.round(s.x),Math.round(s.z)),r=c.type==='road';
    const base=r?roadSurface(c):.005;
    const curb=r&&c.terrain==='land'&&Math.max(Math.abs(s.x-c.x),Math.abs(s.z-c.z))>.325;
    s.y=T.MathUtils.lerp(s.y,base+.158+(curb?.018:0),1-Math.exp(-14*dt));
    this.sky.position.copy(s.camera.position);
    const near=nearby(this.city,s.x,s.z,habitable);
    this.door=near.dist<=.73?near.cell:null;
    if(this.door&&this.visit?.atDoor(this.door)){this.enter();return}
    this.entry.hidden=!this.door;
    if(this.door)this.entry.textContent='进入'+(this.door.type==='residential'?'住宅':'商铺')+'　I';
    this.info.textContent=(c.x+1)+' / '+(c.z+1);
    const id=c.z*traffic.size+c.x;
    this.signal.textContent=traffic.signal(id)==='none'?'':traffic.walking(id)?'行人绿灯':'请等候过街';
  }
}
