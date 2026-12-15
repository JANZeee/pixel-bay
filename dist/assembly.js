// Each column stores its rooms from ground to roof. Contiguous strings
// make unsupported upper floors unrepresentable, including in imported saves.
export const ROOMS={a:'主墙',b:'红砖',w:'木格',v:'玻璃',l:'阳台'};
export const CAPS={f:'平台',g:'花园',p:'坡顶',t:'廊架',s:'光伏'};
export function validPlan(plan){
  if(!plan||typeof plan!=='object'||Object.keys(plan).length!==2||
    !Array.isArray(plan.stacks)||plan.stacks.length!==9||typeof plan.caps!=='string'||
    !/^[fgpts]{9}$/.test(plan.caps))return false;
  for(let i=0;i<9;i++){
    const s=plan.stacks[i];
    if(typeof s!=='string'||!/^[abwvl]{0,12}$/.test(s)||(!s&&plan.caps[i]!=='f'))return false;
  }
  return plan.stacks.some(Boolean);
}
export const entrance=plan=>[7,6,8,4,3,5,1,0,2].find(i=>plan.stacks[i]);
export const copyPlan=p=>({stacks:[...p.stacks],caps:p.caps});
export const heightOf=p=>Math.max(...p.stacks.map(s=>s.length));
export function planPreset(name,floors=2){
  if(name==='court')return {stacks:['bbb','vvv','bbb','bl','','bl','b','','b'],caps:'pgpgfgpfp'};
  if(name==='sky')return {stacks:['vvaavvl','vvv','vvaavvl','vvall','vva','vvall','va','v','va'],caps:'gsgtftgfg'};
  if(name==='steps')return {stacks:['waaa','vvvv','waa','wal','vvl','wa','a','v',''],caps:'gtsggtgff'};
  return {stacks:Array(9).fill('a'.repeat(floors)),caps:'fffffffff'};
}
export function drawCell(plan,index,level,brush){
  if(!Number.isInteger(index)||index<0||index>8||!Number.isInteger(level)||level<1||level>12)return plan;
  const next=copyPlan(plan),stack=next.stacks[index];
  function cap(type){next.caps=next.caps.slice(0,index)+type+next.caps.slice(index+1)}
  if(brush.startsWith('roof-')){
    if(!stack)return plan;
    cap(brush.slice(5));
  }else if(brush==='erase'){
    next.stacks[index]=stack.slice(0,level-1);
    if(!next.stacks[index])cap('f');
  }else next.stacks[index]=stack.padEnd(level-1,'a').slice(0,level-1)+brush+stack.slice(level);
  return validPlan(next)?next:plan;
}
export function copyFloor(plan,level){
  if(!Number.isInteger(level)||level<1||level>=12||level>heightOf(plan))return plan;
  const next=copyPlan(plan);
  next.stacks=next.stacks.map(s=>s.length>=level?s.slice(0,level)+s[level-1]+s.slice(level+1):s);
  return next;
}
export function planStats(plan){
  const base=plan.stacks.filter(Boolean).length;
  const volume=plan.stacks.reduce((n,s)=>n+s.length,0);
  const upgrades={g:50,s:75,t:35,p:15,f:0};
  const extras=[...plan.caps].reduce((n,k)=>n+upgrades[k],0)+[...plan.stacks.join('')].filter(k=>k==='l').length*8;
  return {base,volume,extras:extras/9,solar:[...plan.caps].filter(k=>k==='s').length/base};
}
export function floorFactor(d,rate){
  if(!d.plan)return 1-rate+d.floors*rate;
  const {base,volume}=planStats(d.plan);
  return (base*(1-rate)+volume*rate)/9;
}
