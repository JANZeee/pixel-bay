import {BUILDINGS,sanitizeDesign,getBuilding} from './catalog.js?v=life28';
import {planPreset} from './assembly.js?v=life28';
import {furnished} from './rooms.js?v=life28';

// A separate playable scenario. All lots use normal catalog entries, room
// layouts and transport routes and can be redeveloped by the player.
export function buildLanwan(city){
  const at=(x,z)=>city.cell(x,z);
  const road=(x,z)=>at(x,z).type='road';
  for(const [x,start,end] of [[3,5,23],[8,3,28],[13,5,28],[17,5,26],[25,4,27],[29,8,23]])
    for(let z=start;z<=end;z++)road(x,z);
  for(const [z,left,right] of [[5,3,25],[11,3,19],[11,25,29],[17,0,31],[23,3,29],[28,8,15],[8,25,29]])
    for(let x=left;x<=right;x++)road(x,z);
  // Water garden within the central park and a sheltered lagoon on the east.
  for(const [x,z] of [[10,13],[11,13],[10,14],[11,14],[10,15],[27,19],[27,20],[27,21],[28,20],[26,21]])at(x,z).terrain='water';
  const occupied=c=>!c||c.type||c.terrain!=='land';
  const colors=['#eedbb8','#dac4a9','#dfab87','#c7d3c8','#ebe1cf','#92b7b1','#e7cbab','#e8eee4'];
  const fronts=[[0,1],[1,0],[0,-1],[-1,0]];
  function put(x,z,id,style='modern',o={}){
    const c=at(x,z),n=x*19+z*31+x*z;
    const turn=fronts.findIndex(([dx,dz])=>at(x+dx,z+dz)?.type==='road');
    if(occupied(c)||turn<0)throw Error('Invalid parcel '+[x,z,id]);
    const m=BUILDINGS[id];c.type=m?.baseType||id;
    c.level=o.level||1;
    if(m){
      const cottage=['villa','townhouse','manor'].includes(id);
      const {width=1,depth=1,rotation=turn}=o;
      c.design=sanitizeDesign({catalogId:id,rotation,style,color:colors[n%8],
        roof:cottage?'pitched':n%3?'flat':'garden',
        windows:style==='future'?'wide':style==='chinese'?'grid':'auto',
        components:{garden:cottage,pool:id==='manor',solar:n%4===1,terrace:n%4===2},...o});
      for(let i=0;i<(rotation%2?depth:width);i++)for(let j=0;j<(rotation%2?width:depth);j++){
        if(!i&&!j)continue;
        const q=at(x+i,z+j);if(occupied(q))throw Error('Overlap '+[x+i,z+j,id]);
        Object.assign(q,{type:c.type,anchor:{x,z},level:c.level});
      }
    }
    if(c.type==='residential')c.population=getBuilding(c).capacity;
    return c;
  }
  // A stepped central skyline, an enclosed courtyard and a lake on the west.
  put(14,12,'office','future',{width:2,depth:2,rotation:2,plan:planPreset('sky'),color:'#a8c2c7'});
  put(12,12,'office','modern',{floors:11,color:'#aac2c4'});
  put(16,13,'tower','modern',{floors:10,roof:'garden'});
  put(14,14,'mall','modern',{width:1,rotation:3,depth:2,plan:planPreset('steps')});
  put(14,16,'hotel','european',{floors:7,color:'#e7c59a'});
  put(15,16,'shop','japanese');put(16,16,'supermarket','industrial');
  put(9,12,'centralPark','nordic',{rotation:2,width:2,level:3});
  put(9,15,'botanical','modern',{level:3});
  put(12,14,'library','industrial',{level:3});
  put(11,16,'market','japanese');
  put(4,6,'manor','chinese',{rotation:2,width:2,depth:2,plan:planPreset('court')});
  put(26,18,'hotel','future',{rotation:2,width:2,floors:5,roof:'garden'});
  put(26,22,'botanical','japanese',{width:2,rotation:0,level:3});
  put(24,12,'manor','nordic',{roof:'garden'});
  put(24,14,'hotel','modern',{floors:6});
  put(24,16,'market','chinese');put(23,18,'centralPark','nordic',{level:3});
  put(18,16,'botanical','european',{level:3});
  put(18,18,'market','industrial');
  put(7,24,'stadium','industrial',{level:3});
  put(9,24,'centralPark','nordic',{level:3});
  put(6,22,'office','industrial',{floors:4});
  // Wind farms, filtered water works and a service street downwind of homes.
  for(const [id,list] of Object.entries({
    power:[[8,2],[2,22],[11,29],[14,29],[17,27],[25,28],[29,24],[30,9]],
    water:[[19,6],[18,12],[18,21],[23,22],[24,25],[21,4],[3,24],[7,26]],
    industrial:[[10,27],[11,27],[12,26],[14,26],[15,27],[16,25],[16,26]]
  }))for(const [x,z] of list)put(x,z,id,'industrial',{level:id==='industrial'?2:1});
  // Civic centres in the old town, innovation quarter, southern belt and east bank.
  const services={
    school:[[6,6],[14,8],[7,16],[12,20],[26,10],[28,18]],
    hospital:[[4,8],[9,8],[15,10],[4,14],[7,19],[12,18],[16,20],[26,7],[28,14],[26,19]],
    fire:[[5,10],[12,8],[7,14],[4,20],[14,19],[26,9],[26,16],[28,21]],
    police:[[7,8],[12,10],[4,15],[9,19],[16,19],[28,9],[26,14],[28,22]],
    library:[[4,9],[14,6],[7,20],[26,12],[24,20]],
    stadium:[[10,6],[7,12],[14,21],[28,10],[26,20]],
    communityPark:[[2,9],[7,6],[12,7],[16,8],[4,13],[7,18],[12,21],[16,22],[28,7],[28,16],[24,19]],
    supermarket:[[6,10],[9,7],[16,6],[4,16],[9,20],[15,22],[26,6],[28,13],[24,21]],
    shop:[[2,8],[9,10],[12,15],[7,21],[14,18],[30,13],[26,15],[27,24]],
    market:[[4,12],[9,22],[18,9],[28,12]],
    office:[[9,9],[14,10],[7,15],[12,19],[16,12],[26,13],[28,15]],
    hotel:[[18,6],[18,14],[25,3],[30,20]]
  };
  for(const [id,lots] of Object.entries(services))for(const [x,z]of lots){
    const style=x>=24?'nordic':x<8?'european':z<11?'chinese':'modern';
    put(x,z,id,style,{level:['public','park'].includes(BUILDINGS[id].category)?3:1});
  }
  // Vary density by neighbourhood and leave development sites along each belt.
  for(const c of city.cells){
    const {x,z}=c,n=x*137+z*79+x*z*11;
    if(occupied(c)||z<4||z>22||x<2||x>30||x>=19&&x<24||x>17&&x<25&&z>=13||
      !fronts.some(([dx,dz])=>at(x+dx,z+dz)?.type==='road'))continue;
    if(x>=26&&z>18||x<=5&&z>=21||n%9===1)continue;
    const west=x<8,east=x>=24,old=z<11,core=x>=12&&x<=16&&z>=9&&z<=20;
    const style=west?(old?'chinese':'european'):east?(z<12?'japanese':'nordic'):core?(n%2?'future':'modern'):old?'european':'industrial';
    let id=west||east?['villa','townhouse','townhouse','villa','apartment'][n%5]:
      core&&n%3===0?'tower':n%3?'apartment':'townhouse';
    if(n%13===0)id='communityPark';
    const floors=id==='tower'?8+n%5:id==='apartment'?3+n%3:BUILDINGS[id].floors;
    put(x,z,id,style,{floors});
  }
  // Additional service catchments at the fringes of the dense blocks.
  for(const [id,lots] of Object.entries({
    fire:[[9,4],[18,15],[18,4],[4,22]],police:[[19,4],[9,3],[2,12]],
    hospital:[[20,4]],library:[[14,9],[18,13]],communityPark:[[0,16]]
  }))for(const [x,z] of lots)put(x,z,id,'modern',{level:3});
  const lines=[
    [[3,7],[8,5],[13,5],[17,5],[25,5],[25,11],[29,11],[29,16]],
    [[3,17],[8,17],[13,17],[17,17],[25,17],[29,17],[29,23],[25,23]],
    [[8,7],[8,11],[13,11],[13,17],[13,23],[13,27],[8,28],[8,23]]
  ];
  city.lines=lines.map((stops,slot)=>({slot,minutes:slot===1?10:20,fare:2,enabled:true,stops:stops.map(([x,z])=>z*32+x)}));
  for(const [x,z] of [[14,16],[16,13],[24,14],[12,12],[26,18],[4,6]]){
    const c=at(x,z);
    c.rooms={1:furnished(c,1).map(o=>({...o,tone:(o.tone+c.variant)%6}))};
  }
  city.money=125000;city.tax=10;city.day=128;city.milestone=4;
  city.lastMessage='欢迎来到澜湾。到河湾酒店的高层看看两岸的街景吧。';
  city.revision++;
}
