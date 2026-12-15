// One city bay contains eight furnishing units. Coordinates are local to the
// unrotated floor, so the same footprint works in the editor and walking view.
export const FURNITURE={
 sofa:['双人沙发',8,3.5,0],chair:['单椅',3,3,2],table:['矮桌',5,3,1],
 bed:['床铺',6,8,3],shelf:['书柜',5,2,1],desk:['工作台',6,3,1],
 plant:['绿植',2,2,0],lamp:['落地灯',2,2,2],rug:['编织毯',9,6,3],
 counter:['吧台',7,2.5,0],divider:['格栅隔断',6,1,1],art:['装饰画架',3,1.5,4]
};
export const TONES=['#38847c','#ac7047','#da9b3f','#587797','#bd6249','#e4cfac'];
export const habitable=c=>!!c&&!c.anchor&&['residential','commercial'].includes(c.type);
export function floors(c){
  return c.design?.floors||(c.level===1?1:c.type==='commercial'?c.level===2?3:5:(c.level===2?3:6)+c.variant%2);
}
export function layout(c,f){
  const dx=8*(c.design?.width||1),dz=8*(c.design?.depth||1);
  const active=i=>i>=0&&i<9&&(!c.design?.plan||c.design.plan.stacks[i].length>=f);
  const cells=Array.from({length:9},(_,i)=>i).filter(active);
  const door=[7,6,8,4,3,5,1,0,2].find(active);
  const entry={x:(door%3+.5)*dx,z:(Math.floor(door/3)+1)*dz-1.7};
  function inside(x,z,w,d){
    const left=x-w/2,top=z-d/2,right=x+w/2,bottom=z+d/2;
    if(left<0||top<0||right>dx*3||bottom>dz*3)return false;
    for(let i=Math.floor(left/dx);i<Math.ceil(right/dx);i++)
      for(let j=Math.floor(top/dz);j<Math.ceil(bottom/dz);j++)if(!active(j*3+i))return false;
    return true;
  }
  return {cells,dx,dz,entry,door,active,inside};
}
export function size(item){
  const [,w,d]=FURNITURE[item.kind];
  return item.turn%2?[d,w]:[w,d];
}
function overlaps(a,b,w,d){
  const [u,v]=size(b);
  return Math.abs(a.x-b.x)<(w+u)*.5&&Math.abs(a.z-b.z)<(d+v)*.5;
}
export function fits(room,list,item,ignore=-1){
  if(!item||typeof item!=='object'||!Object.hasOwn(FURNITURE,item.kind)||typeof item.kind!=='string'||
    !Number.isInteger(item.turn)||item.turn<0||item.turn>3||!Number.isInteger(item.tone)||!TONES[item.tone]||
    ![item.x,item.z].every(v=>Number.isFinite(v)&&Number.isInteger(v*2))||Object.keys(item).length!==5)return false;
  const [w,d]=size(item);
  if(!room.inside(item.x,item.z,w+.5,d+.5))return false;
  if(item.kind!=='rug'&&overlaps(room.entry,item,3,3))return false;
  return !list.some((p,i)=>i!==ignore&&(p.kind==='rug')===(item.kind==='rug')&&overlaps(item,p,w,d));
}
export function canWalk(room,list,x,z){
  return room.inside(x,z,1.55,1.55)&&!list.some(p=>p.kind!=='rug'&&overlaps({x,z},p,1.32,1.32));
}
export function validRooms(c,rooms){
  if(!habitable(c)||!rooms||typeof rooms!=='object'||Array.isArray(rooms))return false;
  return Object.entries(rooms).every(([f,items])=>{
    if(!/^([1-9]|1[0-2])$/.test(f)||Number(f)>floors(c)||!Array.isArray(items)||items.length>64)return false;
    const room=layout(c,+f),seen=[];
    for(const item of items){if(!fits(room,seen,item))return false;seen.push(item)}
    return true;
  });
}
export function furnished(c,f){
  const room=layout(c,f),list=[];
  const add=(kind,x,z,turn=0,tone=FURNITURE[kind][3])=>{
    const item={kind,x,z,turn,tone};
    if(fits(room,list,item))list.push(item);
  };
  if(c.type==='commercial'){
    add('counter',7,7);add('shelf',6,2);add('shelf',13,2);
    add('plant',2,3);add('art',18,4,3);add('lamp',13,6);
    for(const x of [6,18]){
      add('table',x,15);add('chair',x,11);add('chair',x,19,2,0);
      add('plant',x+4,15);
    }
  }else{
    add('rug',7.5,9);add('sofa',7.5,4);add('table',7.5,9);
    add('chair',3,13,1);add('lamp',2,3);add('plant',13,3);add('plant',14,13,0,4);
    add('bed',19.5,5);add('divider',15,6,1);add('shelf',22,13,3);
    add('desk',3,19,1);add('chair',6.5,19,3,0);add('plant',2,22);add('plant',22,22);
    add('shelf',18,22,2);add('lamp',22,17);
  }
  if(!list.length){
    const {x,z}=room.entry;add('chair',x,z-4);add('plant',x-2.5,z-4);
  }
  return list;
}
