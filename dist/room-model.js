import * as T from './vendor/three.module.js';
import {TONES} from './rooms.js?v=20261216-walk3';
const cube=new T.BoxGeometry(),materials=new Map();
const oak='#ae754e',dark='#60453a',brass='#cf9951',white='#f8edd6',ink='#31403f';
function block(parent,color,x,y,z,w,h,d,light=false){
  const key=color+light;
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:.81,
    emissive:light?color:0,emissiveIntensity:light?.66:0,flatShading:true}));
  const m=new T.Mesh(cube,materials.get(key));
  m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=!light;m.receiveShadow=true;
  parent.add(m);return m;
}
export function furniture(item){
  const root=new T.Group(),color=TONES[item.tone],kind=item.kind;
  const b=(...a)=>block(root,...a);
  const legs=(w,h,d)=>{for(const i of [-1,1])for(const j of [-1,1])b(dark,w*i,h/2,d*j,.26,h,.26)};
  const pot=(x,y,z,k)=>{
    b('#a85238',x,y+.5*k,z,k,k,k);b('#d5865a',x,y+.94*k,z,k*1.15,.23*k,k*1.15);
    b('#496344',x,y+1.55*k,z,k*.28,1.3*k,k*.28);
    for(let i=0;i<5;i++)b(['#508054','#809b54','#325f49'][i%3],x+Math.sin(i*2)*k*.46,y+(1.42+i*.34)*k,z+Math.cos(i*2)*k*.47,.83*k,.68*k,.78*k);
  };
  switch(kind){
    case 'chair':case 'sofa':{
      const wide=kind==='sofa',w=wide?8:3;
      legs(w/2-.4,.58,1.1);b(color,0,.73,0,w,.59,2.94);
      b(color,0,1.63,-1.19,w,1.82,.56);
      for(const i of [-1,1])b(color,i*(w/2-.24),1.34,.21,.47,1,2.46);
      for(const i of wide?[-1,1]:[0]){
        b(color,i*1.75,1.14,.3,wide?3.41:1.94,.44,2.27);
        b(color,i*1.75,1.91,-.66,wide?3.41:1.94,1.4,.5);
        if(wide)b(i<0?white:'#ebae52',i*2.58,1.97,-.07,1.2,1.15,.61);
      }break;
    }
    case 'bed':
      b(oak,0,.52,0,6,1,8);b(color,0,1.56,-3.76,6,2.4,.45);
      b(white,0,1.21,.2,5.83,.63,7.5);
      b(color,0,1.58,1.34,5.91,.39,5.27);b('#ede0c4',0,1.83,-.96,5.92,.2,.57);
      for(const i of [-1,1])b(white,i*1.39,1.81,-2.47,2.49,.52,1.51);
      break;
    case 'table':case 'desk':{
      const desk=kind==='desk',h=desk?2.25:1.21,w=desk?6:5;
      legs(w/2-.38,h,1.16);b(color,0,h,0,w,.3,3);
      b(white,.35,h+.25,.57,1.51,.19,.86);b('#c57345',.35,h+.36,.57,1.54,.06,.88);
      if(desk){
        b(ink,0,h+.55,-.75,.31,.82,.28);
        b(ink,0,h+1.46,-.75,2.9,1.68,.24);
        b('#6d9caa',0,h+1.46,-.61,2.63,1.4,.06,true);
        pot(-2.15,h+.15,-.6,.58);
      }else pot(-1.38,h+.15,-.43,.62);
      break;
    }
    case 'shelf':
      for(const i of [-1,1])b(color,i*2.35,2.8,0,.3,5.6,2);
      b(dark,0,2.8,-.9,4.6,5.56,.2);
      for(let i=0;i<=3;i++)b(color,0,.2+i*1.76,.08,4.51,.27,1.81);
      for(let i=0;i<3;i++)for(let k=0;k<8;k++){
        const h=1.03+((i+k)%3)*.17;
        b(TONES[(k*5+i)%6],-1.92+k*.53,.34+i*1.76+h/2,0,.46,h,1.31);
      }break;
    case 'art':
      for(const s of [-1,1])b(dark,.95*s,1,0,.24,2,1.21);
      b(oak,0,2.98,0,3,3.53,.27);b(white,0,3,.15,2.63,3.2,.05);
      b(color,.41,3.6,.2,1,1,.1);b('#5a856c',-.53,2.49,.22,1.31,1.62,.11);
      b('#285d60',.43,2.16,.27,1.46,1,.11);break;
    case 'divider':
      for(let i=-5;i<=5;i++)b(color,i*.56,3.2,0,.29,6.4,.42);
      for(const y of [.16,6.26])b(dark,0,y,0,6,.28,.85);break;
    case 'lamp':
      b(dark,0,.15,0,1.58,.28,1.58);b(brass,0,2.36,0,.22,4.6,.22);
      b('#ffdfa1',0,4.4,0,1.75,1.42,1.75,true);b(color,0,5.18,0,1.69,.17,1.69);
      b(color,0,3.65,0,1.81,.14,1.81);break;
    case 'plant':
      pot(0,0,0,1.09);b(color,0,.4,0,1.18,.73,1.18);break;
    case 'counter':
      b(color,0,1.42,0,6.58,2.83,2.03);b(white,0,2.93,0,7,.28,2.5);
      for(let i=-5;i<=5;i++)b(oak,.56*i,1.43,1.055,.24,2.58,.09);
      b(ink,1.53,3.28,0,1.8,.5,1.1);b(ink,1.53,3.89,-.34,1.62,.99,.22);
      pot(-2.48,3.07,0,.63);break;
    case 'rug':
      b(color,0,.045,0,9,.09,6);
      for(const i of [-1,1]){
        b(white,0,.1,2.49*i,8.21,.03,.13);b(white,4*i,.1,0,.13,.03,4.9);
        for(let k=-2;k<=2;k++)b('#d59560',k*1.5,.1,1.91*i,.79,.04,.39);
      }break;
  }
  root.position.set(item.x,0,item.z);root.rotation.y=item.turn*Math.PI/2;
  return root;
}
export function shell(room,inside=false){
  const root=new T.Group(),{dx,dz,active}=room;
  const b=(...a)=>block(root,...a);
  for(const i of room.cells){
    const col=i%3,row=Math.floor(i/3),x=(col+.5)*dx,z=(row+.5)*dz;
    b(dark,x,-.58,z,dx,1.04,dz);
    for(let k=0;k<8;k++)b(['#c88f61','#d49e70','#d7a77b','#d59c6b'][(k+col+row)%4],x,-.066,z+(k-3.5)*dz/8,dx-.035,.13,dz/8-.034);
    if(inside){
      // Let the studio key pass through the ceiling like a light portal.
      b('#f6ebd6',x,8.45,z,dx,.3,dz).castShadow=false;
      if(i%2===0){
        b(oak,x,8.19,z,2.24,.17,2.24).castShadow=false;
        b('#ffe1a0',x,8.04,z,2,.16,2,true);
      }
    }
    for(const [nx,nz] of [[0,-1],[-1,0],[1,0],[0,1]]){
      if(col+nx>=0&&col+nx<3&&active(i+nx+nz*3))continue;
      const w=nx?dz:dx;
      const wall=(color,u,y,a,h,t=.3,inset=0,lit=false)=>b(color,
        x+nx*(dx/2-inset)+nz*u,y,z+nz*(dz/2-inset)-nx*u,nx?t:a,h,nz?t:a,lit);
      const door=i===room.door&&nz===1;
      if(!inside&&(nx>0||nz>0)){
        if(!door)wall('#e5d9ba',0,.26,w,.52);
        else wall(brass,0,.055,3.4,.11,.4);
        continue;
      }
      const glass=!door&&(i%2===1||nx===-1);
      const width=door?3.5:glass?Math.min(w*.72,10):0;
      const paint=nx?'#87a39a':'#f1dfc2';
      if(!width)wall(paint,0,4.15,w,8.3);
      else{
        for(const s of [-1,1])wall(paint,s*(w+width)/4,4.15,(w-width)/2,8.3);
        wall(paint,0,7.68,width,1.24);
        if(glass){
          wall(paint,0,1.32,width,2.64);
          wall('#94c5d5',0,4.84,width,4.44,.11,-.06,true);
          if(inside){
            // Layer a distant pixel skyline behind the window mullions.
            for(let k=-3;k<=3;k++){
              const h=.53+((i*3+k+7+nx+nz)%5)*.26;
              wall(k%2?'#83a7a9':'#688f9a',k*width/7,2.64+h/2,width/7,h,.03,.02,true);
              wall('#cbe1df',k*width/7,2.34+h,width/13,.15,.04,.05,true);
            }
          }
          for(const v of [-1,0,1])wall(white,v*width*.48,4.88,.19,4.6,.28,.08);
          wall(white,0,5.61,width,.17,.31,.08);wall(oak,0,2.64,width+.34,.24,.71,.2);
        }else{
          wall(oak,0,3.53,width,7.06);
          wall(brass,-1.13,3,.26,.54,.32,.19);
        }
      }
      wall(dark,0,.27,w,.53,.34,.06);wall(oak,0,8.22,w,.24,.46);
      if(!width&&nz===-1){
        wall(dark,0,4.8,3.8,3.6,.14,.17);wall(white,0,4.8,3.5,3.3,.06,.24);
        wall(i?'#e9ae62':'#dd8652',.52,5.21,1.26,1.26,.04,.29);wall(i?'#657184':'#477b70',-.48,4.24,1.91,1.41,.04,.33);
      }
    }
  }
  return root;
}
