import * as T from './vendor/three.module.js';
import {DailyLife,at,going} from './residents.js?v=life28';
import {getBuilding} from './catalog.js?v=life28';
import {canWalk,habitable} from './rooms.js?v=life28';

const clock=h=>[Math.floor(h),Math.floor((h%1)*60)].map(n=>String(n).padStart(2,'0')).join(':');
const $=id=>document.getElementById(id);
const loc=c=>getBuilding(c).name+'　'+(c.x+1)+' · '+(c.z+1);
const labels={home:'住处',work:'工作',shop:'购物'};
export class DailyPanel{
  constructor(scene,city,actions){
    this.city=city;this.actions=actions;this.life=new DailyLife();
    this.ring=new T.Mesh(new T.RingGeometry(.087,.107,32),new T.MeshBasicMaterial({color:0xffc142,depthTest:false,transparent:true,depthWrite:false}));
    this.ring.rotation.x=-Math.PI/2;this.ring.renderOrder=100;this.ring.visible=false;scene.add(this.ring);
    const panel=this.panel=document.createElement('aside');
    panel.id='daily';panel.className='panel hidden';
    panel.innerHTML=`<header><b>居民日常</b><time></time><button aria-label="关闭居民日常" id="life-close">×</button></header>
      <div id="life-count"></div>
      <div id="life-card"><select id="life-picker" aria-label="选择居民"></select>
      <strong id="life-status"></strong><div id="life-address"></div>
      <div class="life-actions"><button id="life-follow">跟随居民</button><button id="life-enter">进楼探访</button></div></div>
      <footer>切换时段并同步日照 · 自动继续模拟</footer>
      <div class="life-actions"><button data-time="8.5">早班</button><button data-time="17.75">逛街</button><button data-time="21">回家</button></div>`;
    document.body.append(panel);
    $('life-btn').onclick=()=>this.toggle();
    $('life-close').onclick=()=>this.toggle(false);
    $('life-picker').onchange=e=>{this.selected=+e.target.value;e.target.blur();this.draw()};
    $('life-follow').onclick=()=>{
      if(this.follow){this.stop();return}
      this.actions.focus();this.follow=true;this.draw();
    };
    $('life-enter').onclick=()=>{
      const p=this.person;if(!p||p.dest)return;
      const c=this.city.cells[p[p.place].id];
      if(habitable(c)){this.toggle(false);actions.enter(c)}
    };
    panel.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>{
      this.life.setHour(+b.dataset.time);actions.sun(this.life.hour);this.draw();
    });
  }
  get person(){return this.life.people.find(p=>p.id===this.selected)||this.life.people[0]}
  toggle(open=!this.open){
    if(open)this.actions.open();else this.stop();
    this.open=open;this.panel.classList.toggle('hidden',!open);
    document.body.classList.toggle('daily-open',open);
    $('life-btn').setAttribute('aria-expanded',String(open));
    if(open)this.draw();
  }
  stop(){this.follow=false;this.ring.visible=false;$('life-follow').textContent='跟随居民'}
  draw(){
    const {people,hour}=this.life,p=this.person;
    this.panel.querySelector('time').textContent=clock(hour);
    const count=k=>people.filter(r=>!r.dest&&r.place===k).length;
    $('life-count').textContent=p?`抽样 ${people.length} 人　在途 ${people.filter(r=>r.dest).length} · 在岗 ${count('work')} · 购物 ${count('shop')}`:'需要已有居民的住宅接入陆地道路';
    $('life-card').hidden=!p;
    if(!p){this.stop();return}
    if(people!==this.list){
      this.list=people;
      $('life-picker').innerHTML=people.map((r,i)=>`<option value="${r.id}">${String(i+1).padStart(2,'0')}　${r.name}</option>`).join('');
    }
    this.selected=p.id;$('life-picker').value=p.id;
    $('life-status').textContent=(p.waiting?'等候绿灯 · ':'')+(p.dest?going[p.dest]:at[p.place]);
    const html=Object.keys(labels).map(k=>`<div class="${k===(p.dest||p.place)?'current':''}"><span>${labels[k]}</span>${p[k]?loc(this.city.cells[p[k].id]):'附近暂无可达地点'}</div>`).join('');
    if(html!==this.last){$('life-address').innerHTML=html;this.last=html}
    $('life-follow').textContent=this.follow?'停止跟随':'跟随居民';
    $('life-enter').disabled=!!p.dest||!habitable(this.city.cells[p[p.place].id]);
  }
  update(dt,traffic,visit){
    const l=this.life;l.sync(this.city,traffic);l.update(dt,traffic);
    if(this.open&&(this.next==null||this.next<=l.elapsed||this.list!==l.people)){
      this.draw();this.next=l.elapsed+.24;
    }
    const p=this.person;
    if(this.follow&&p){
      const pos=p.dest?p:p[p.place].point;
      this.ring.position.set(pos.x,pos.y+.006,pos.z);
      this.ring.visible=true;this.actions.pan(pos);
    }
    const interior=visit.cell&&visit.floor===1&&!visit.preview;
    if(this.data!==visit.data){this.data=visit.data;this.spots=[]}
    const occupants=[];
    const poses=l.people.map(r=>{
      if(r.dest)return r;
      if(!interior||this.city.cells[r[r.place].id]!==visit.cell)return null;
      const index=occupants.push(r)-1;
      if(index>=4)return null;
      const {room,items}=visit.data;
      if(!this.spots[index]){
        const spots=this.spots;
        for(let z=room.entry.z-4;z>=2&&!spots[index];z-=3)
          for(let x=room.entry.x-3;x<room.dx*3;x+=3)
            if(canWalk(room,items,x,z)&&canWalk(room,items,x+.8,z)&&!spots.some(q=>Math.hypot(q.x-x,q.z-z)<3)){
              spots[index]={x,z};break;
            }
      }
      const q=this.spots[index];if(!q)return null;
      const t=l.elapsed*.8+r.id;
      return {...visit.a.world(q.x+.4+.4*Math.sin(t),0,q.z),yaw:visit.a.angle+.46*Math.sin(t*.8),step:0};
    });
    const info=interior&&occupants.length?occupants[0].name+' '+at[occupants[0].place]+(occupants.length>1?' 等 '+occupants.length+' 人':''):'';
    if(visit.info!==info){visit.info=info;if(visit.cell&&!visit.busy)visit.ui()}
    return poses;
  }
}
