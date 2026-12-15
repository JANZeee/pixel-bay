// City commissions advance only at economic day settlement, never during rendering.
export const COMMISSIONS = Object.freeze([
  {id:'green',title:'街角花园',theme:'生态社区',days:30,hold:3,reward:2400,metric:'parks',growth:2,description:'新增两座连通公园，让居民在稳定水电与良好生活环境中度过三天。',hint:'公园需紧邻连通道路；增加绿地时也要留意水电需求。'},
  {id:'trade',title:'沿街生意',theme:'商业发展',days:35,hold:3,reward:3200,metric:'shops',growth:2,description:'新增两栋连通商业，维持每日结余至少₵100与稳定水电供应。',hint:'商业需要顾客和就业人口。过度建设会增加维护费用。'},
  {id:'growth',title:'欢迎新邻居',theme:'人口发展',days:40,hold:3,reward:4200,metric:'population',growth:80,description:'比接取时增加80位居民，同时保持幸福度与水电供应。',hint:'住房、工作、水电都影响迁入；住宅升级可以增加容量。'},
  {id:'care',title:'安心生活圈',theme:'公共服务',days:40,hold:3,reward:5000,metric:'population',growth:0,description:'将教育和医疗覆盖率都提升至30%，持续服务至少200位居民。',hint:'将学校和医院建在住宅附近；覆盖率同时受到距离、容量与水电影响。'},
  {id:'bus',title:'第一班车',theme:'公共交通',days:30,hold:3,reward:2800,metric:'population',growth:0,description:'公交日客流达到 20 人次，全网收支平衡，水电供应充足。',hint:'按 P 打开公交地图。把住宅和就业区串起来，比较不同票价和班次的收益。'},
]);
export const emptyCommissions = () => ({active:null,completed:[],last:null});
const known = id => COMMISSIONS.some(p=>p.id===id);
const int = (n,min,max) => Number.isInteger(n)&&n>=min&&n<=max;
const keys = (v,names) => v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>names.includes(k));
export function validCommissions(value,day){
  if(!keys(value,['active','completed','last'])||!Array.isArray(value.completed)||value.completed.length>COMMISSIONS.length||new Set(value.completed).size!==value.completed.length||!value.completed.every(known))return false;
  const a=value.active;
  if(a!==null){
    if(!keys(a,['id','start','baseline','streak','status'])||!known(a.id)||value.completed.includes(a.id))return false;
    const p=COMMISSIONS.find(p=>p.id===a.id);
    if(!int(a.start,1,day)||!int(a.baseline,0,1000000)||!int(a.streak,0,p.hold)||!['running','ready'].includes(a.status))return false;
    if((a.status==='ready')!==(a.streak===p.hold)||a.streak>day-a.start||a.status==='running'&&day>=a.start+p.days)return false;
  }
  const last=value.last;
  return last===null||!!(keys(last,['id','outcome','day'])&&known(last.id)&&['expired','abandoned','claimed'].includes(last.outcome)&&int(last.day,1,day));
}
export function commissionMetrics(city){
  const buildings=city.cells.filter(c=>c.connected&&!c.anchor);
  return {parks:buildings.filter(c=>c.type==='park').length,shops:buildings.filter(c=>c.type==='commercial').length,population:city.population};
}
export function commissionRequirements(city,p,baseline){
  const m=commissionMetrics(city),rows=[];
  if(p.growth)rows.push({label:p.metric==='parks'?'连通公园':p.metric==='shops'?'连通商业':'居民人数',value:m[p.metric],target:baseline+p.growth});
  if(p.id==='green'||p.id==='growth')rows.push({label:'幸福度',value:city.happiness,target:70});
  if(p.id==='trade')rows.push({label:'每日结余',value:city.netIncome,target:100});
  if(p.id==='bus')rows.push({label:'公交日客流',value:city.transit.riders,target:20},{label:'公交日结余',value:city.transit.net,target:0});
  if(p.id==='care')rows.push({label:'居民人数',value:city.population,target:200},{label:'教育覆盖率 %',value:city.serviceCoverage.education,target:30},{label:'医疗覆盖率 %',value:city.serviceCoverage.health,target:30});
  rows.push({label:'电力满足率 %',value:Math.floor(city.powerRatio*100),target:100},{label:'供水满足率 %',value:Math.floor(city.waterRatio*100),target:100});
  return rows.map(r=>({...r,met:r.value>=r.target}));
}
export function advanceCommission(city){
  const a=city.commissions.active;if(!a||a.status!=='running')return;
  const p=COMMISSIONS.find(p=>p.id===a.id);
  a.streak=commissionRequirements(city,p,a.baseline).every(r=>r.met)?a.streak+1:0;
  // The deadline day is playable and can be the final qualifying day.
  if(a.streak>=p.hold){a.status='ready';city.lastMessage=`城市委托「${p.title}」已完成，请前往委托板领取奖金。`;}
  else if(city.day>=a.start+p.days){city.commissions.last={id:a.id,outcome:'expired',day:city.day};city.commissions.active=null;city.lastMessage=`城市委托「${p.title}」已到期，可以重新选择；不会扣除资金。`;}
}
