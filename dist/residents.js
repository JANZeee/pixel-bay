import {getBuilding} from './catalog.js?v=life28';
import {roadSurface} from './scene-geometry.js?v=life28';

// Clockwise kerbs. Only the marked arms of a protected junction can be crossed.
// Keep two sides of the same road distinct, including at a T intersection.
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
function link(a,b,signal=null){
  if(!a||!b)return;
  const distance=Math.hypot(b.x-a.x,b.z-a.z);
  a.links.push({to:b,signal,distance});b.links.push({to:a,signal,distance});
}
export function sidewalks(traffic){
  const tiles=new Map();
  for(const [id,n] of traffic.nodes){
    if(n.terrain!=='land')continue;
    const r=n.walkEnabled?.376:.455;
    const point=(x,z)=>({x:n.x+x*r,z:n.z+z*r,y:roadSurface(n)+.018,links:[]});
    const corners=[point(-1,-1),point(1,-1),point(1,1),point(-1,1)];
    const edges=sides.map(([dx,dz],i)=>{
      const a=corners[i],b=corners[(i+1)%4];
      if(n.links.includes(id+dx+dz*traffic.size)){
        if(n.walkEnabled)link(a,b,id);
        return null;
      }
      const m=point(dx,dz);link(a,m);link(m,b);return m;
    });
    tiles.set(id,{corners,edges,n});
  }
  for(const [id,{corners,n}] of tiles){
    for(const i of [1,2]){
      const next=id+(i===1?1:traffic.size),other=tiles.get(next);
      if(!other||!n.links.includes(next))continue;
      link(corners[i],other.corners[(i+3)%4]);
      link(corners[i+1],other.corners[(i+2)%4]);
    }
  }
  return tiles;
}
function entry(city,tiles,endpoint){
  const c=city.cells[endpoint.id],d=c.design;
  const w=(d?.rotation%2?d.depth:d?.width)||1,h=(d?.rotation%2?d.width:d?.depth)||1;
  for(const id of endpoint.roads){
    const tile=tiles.get(id);if(!tile)continue;
    const {n,edges}=tile;
    for(let i=0;i<4;i++){
      const x=n.x+sides[i][0],z=n.z+sides[i][1];
      if(edges[i]&&x>=c.x&&x<c.x+w&&z>=c.z&&z<c.z+h)return edges[i];
    }
  }
}
function distances(start){
  const q=[start],seen=new Map([[start,{depth:0}]]);
  for(let i=0;i<q.length;i++){
    const prev=q[i];
    for(const edge of prev.links)if(!seen.has(edge.to)){
      seen.set(edge.to,{prev,edge,depth:seen.get(prev).depth+1});q.push(edge.to);
    }
  }
  return seen;
}
const names='陈林江周谢顾苏钟沈杜梁秦叶朱许吴孟李徐郝方温金余';
const given='夏禾 安然 南星 予宁 知遥 明川 晓春 子墨 佳宁 林野 星河 小满'.split(' ');
export const at={home:'在家休息',work:'工作中',shop:'挑选商品'};
export const going={home:'回家路上',work:'上班途中',shop:'前往购物'};
export class DailyLife{
  constructor(){this.people=[];this.hour=7.25;this.day=0;this.elapsed=0}
  sync(city,traffic){
    if(this.revision===city.revision&&this.nodes===traffic.nodes)return;
    this.revision=city.revision;
    if(this.nodes!==traffic.nodes){
      this.nodes=traffic.nodes;this.tiles=sidewalks(traffic);this.key=null;this.people=[];
    }
    const jobs=traffic.targets.map(e=>{
      const c=city.cells[e.id],m=getBuilding(c);
      return {id:e.id,point:entry(city,this.tiles,e),slots:Math.floor(m.jobs*c.activity),
        shop:c.type==='commercial'&&(!c.design||m.service==='retail')};
    }).filter(t=>t.point&&t.slots>0);
    const homes=traffic.homes.map(e=>({id:e.id,point:entry(city,this.tiles,e)})).filter(h=>h.point)
      .sort((a,b)=>(a.id*127%1021)-(b.id*127%1021)).slice(0,24);
    const count=Math.round(homes.length*city.employed/Math.max(1,city.workers));
    const key=[count,...homes.map(h=>h.id),'-',...jobs.map(t=>[t.id,t.shop,t.slots])].join('|');
    if(key===this.key)return;
    this.key=key;
    const old=this.people;
    this.people=homes.map((home,i)=>{
      const id=home.id,reachable=distances(home.point);
      const near=jobs.filter(j=>reachable.has(j.point)).sort((a,b)=>reachable.get(a.point).depth-reachable.get(b.point).depth);
      const available=near.filter(j=>j.slots>0);
      const work=i<count?available[id%Math.min(3,available.length||1)]:null;
      if(work)work.slots--;
      const shop=near.find(j=>j.shop&&j!==work)||near.find(j=>j.shop);
      const same=old.find(p=>p.id===id&&p.home.point===home.point&&p.work?.point===work?.point&&p.shop?.point===shop?.point&&p.work?.id===work?.id&&p.shop?.id===shop?.id);
      if(same)return same;
      return {id,name:names[id%24]+given[(Math.floor(id/24)+Math.floor(id/97))%12],home,work,shop,place:'home',
        start:7+(id%16)/12,end:16.5+(id%13)/10,speed:.34+(id%8)*.017,
        trips:0,bought:-1,step:0,walked:0,waiting:false,yaw:0};
    });
  }
  setHour(h){
    if(h<this.hour)this.day++;
    this.hour=h;
  }
  depart(p,dest){
    const from=p[p.place].point,to=p[dest].point;
    const seen=distances(from);
    if(!seen.has(to))return;
    const path=[];
    for(let cur=to;cur!==from;){
      const {edge,prev}=seen.get(cur);path.unshift(edge);cur=prev;
    }
    p.dest=dest;p.path=path;p.node=from;p.offset=0;
    p.x=from.x;p.z=from.z;p.y=from.y;
  }
  move(p,dt,traffic){
    while(p.path.length&&dt>0){
      const {signal,to,distance}=p.path[0],from=p.node;
      p.yaw=Math.atan2(to.x-from.x,to.z-from.z);
      if(signal!==null&&!p.offset){
        const start=traffic.nodes.get(signal)?.crossing;
        if(!start||traffic.time-start>.42){p.waiting=true;p.step=0;return}
      }
      p.waiting=false;
      const speed=signal===null?p.speed:.39,dx=Math.min(dt*speed,distance-p.offset);
      p.offset+=dx;dt-=dx/speed;p.walked+=dx;
      const t=p.offset/distance;
      p.x=from.x+(to.x-from.x)*t;p.z=from.z+(to.z-from.z)*t;
      p.y=from.y+(to.y-from.y)*t-(signal!==null&&t>.07&&t<.93?.014:0);
      p.step=Math.sin(p.walked*Math.PI/.078);
      if(p.offset+1e-8<distance)return;
      p.path.shift();p.node=to;p.offset=0;
    }
    if(!p.path.length){
      p.place=p.dest;p.dest=null;p.step=0;p.trips++;p.arrived=this.elapsed;
      if(p.place==='shop')p.bought=this.day;
    }
  }
  update(dt,traffic){
    if(dt<=0)return;
    this.elapsed+=dt;this.setHour((this.hour+dt/25)%24);
    for(const p of this.people){
      if(!p.dest){
        let desired='home';
        if(this.hour>=p.start&&this.hour<p.end&&p.work)desired='work';
        else if(this.hour>=p.end&&this.hour<20.5&&p.shop&&
          (p.bought!==this.day||p.place==='shop'&&this.elapsed-p.arrived<16+p.id%10))desired='shop';
        if(desired!==p.place)this.depart(p,desired);
      }
      if(p.dest)this.move(p,dt,traffic);
    }
  }
}
