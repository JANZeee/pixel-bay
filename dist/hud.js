import {cityArt,sprite} from './pixel-icons.js?v=bay29';

const $=s=>document.querySelector(s);
const paths={
  build:'M3 20V8l9-5 9 5v12zM8 20v-7h8v7M8 9h8',
  edit:'m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z',
  walk:'M12 7l-2 7 4 2 1 5M5 21l4-5M5 13l2-4 5-2 4 5h4M14 3a1.4 1.4 0 1 1-2.8 0A1.4 1.4 0 1 1 14 3',
  town:'M2 9h20L12 3zM5 12v6m5-6v6m4-6v6m5-6v6M3 21h18',
  dots:'M5 12h.1m6.9 0h.1m6.9 0h.1',
  undo:'M9 5 3 11l6 6m-6-6h11a7 7 0 0 1 7 7',
  redo:'M15 5l6 6-6 6m6-6H10a7 7 0 0 0-7 7',
  pulse:'M2 12h5l3-8 4 16 3-8h5',
  scenic:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  orbit:'M3 10l5-3m-5 3 4 4m-4-4c1-6 17-6 18 1 1 6-10 8-14 6M12 3v3m0 10v5',
  down:'m7 10 5 5 5-5',
  goals:'M5 21V4m0 1c5-6 9 5 15-1v10c-6 6-10-5-15 1',
  close:'m6 6 12 12m0-12L6 18'
};
const line=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}" stroke-width="${n==='dots'?4:1.9}"/></svg>`;
function button(id,label,art,caption=''){
  const b=document.createElement('button');b.id=id;b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML=line(art)+(caption?`<span>${caption}</span>`:'');return b;
}

export function installHud({lanwan,closePanels,closeInspection,clearTool}){
  const body=document.body,bar=$('.city-command-bar'),actions=$('.top-actions');
  $('.brand-mark').innerHTML=sprite('logo');
  $('.loading-mark').innerHTML=sprite('logo');
  $('.mission').insertAdjacentHTML('afterbegin',cityArt());
  $('#goals-btn').textContent='里程碑';
  $('#budget-btn').lastElementChild.remove();
  $('#light-chip').setAttribute('aria-label','调整光照时刻');
  $('#light-chip').prepend($('.sun').cloneNode(true));
  $('.time-control').prepend($('#light-chip'));
  $('.brand').append($('#city-switch'));
  const change=$('#city-switch');change.setAttribute('aria-label',lanwan?'返回方寸湾':'游玩澜湾');
  change.title=change.getAttribute('aria-label')+' · 两座城市独立存档';
  change.innerHTML=line('down');
  const name=$('.brand h1');name.title=change.title;name.onclick=()=>change.click();
  const pulse=button('pulse-toggle','城市脉搏与财政','pulse');
  const view=button('clear-view','纯景模式 C','scenic');
  const map=button('map-toggle','显示城市地图','map');
  const goals=button('goal-toggle',lanwan?'澜湾导览':'城市里程碑','goals');
  goals.onclick=()=>($('#guide')||$('#goals-btn')).click();
  const rail=$('.view-controls');
  for(const side of ['left','right'])$('#rotate-'+side).innerHTML=line('orbit');
  rail.prepend(pulse,goals,map);rail.append(view);
  const exit=button('return-hud','恢复界面','scenic','恢复界面');
  body.append(exit);
  $('.minimap').insertAdjacentHTML('beforeend','<svg id="map-view" viewBox="0 0 128 128" aria-hidden="true"><polygon/><circle r="3"/></svg>');
  $('.minimap-head').lastElementChild.textContent='N';
  const menu=document.createElement('section');
  menu.id='hud-pop';menu.className='hud-surface';menu.hidden=true;
  const close=button('pop-close','关闭菜单','close');
  const head=document.createElement('header');head.append(document.createElement('b'),close);menu.append(head);
  const dock=$('.build-dock');
  dock.prepend(bar);dock.append(menu);
  const groups=[
    ['craft','建筑工坊','edit',['studio-btn','room-btn','terrain-btn']],
    ['explore','漫游','walk',['walk-btn','near-btn','life-btn','guide']],
    ['manage','市政','town',['traffic-btn','bus-btn','commissions-btn','finance','services']],
    ['more','更多','dots',['switch-map','archives-btn','save-copy','milestones','quality','sound-copy','how-to','hide-ui']]
  ];
  const popupNames={craft:'设计与地形',explore:'探索城市',manage:'市政管理',more:'游戏选项'};
  const copies={
    finance:['财政与税收','budget-btn'],services:['水电与需求','pulse-toggle'],
    'switch-map':[change.getAttribute('aria-label'),'city-switch'],'save-copy':['保存城市','save-btn'],
    milestones:['城市里程碑','goals-btn'],quality:['光影与画质','graphics-btn'],
    'sound-copy':['环境音','sound-btn'],'how-to':['操作说明','help-btn'],'hide-ui':['纯景模式','clear-view']
  };
  const labels={'studio-btn':'DIY 工坊','walk-btn':'步行探索','terrain-btn':'编辑地形','archives-btn':'城市档案','traffic-btn':'交通观察'};
  const keys={'studio-btn':'','walk-btn':'F','life-btn':'L','near-btn':'V','bus-btn':'P','room-btn':'I','traffic-btn':'T',quality:'G','commissions-btn':'J','hide-ui':'C'};
  let current;
  function collapse(focus=false){
    if(!current)return;
    current.setAttribute('aria-expanded','false');menu.hidden=true;
    if(focus)current.focus();
    current=null;
  }
  close.onclick=()=>collapse(true);
  const catalog=$('#catalog-btn');
  catalog.innerHTML=line('build')+'<span>建造目录</span>';
  bar.querySelector(':scope > span')?.remove();
  for(const [id,title,art,ids] of groups){
    const b=button('open-'+id,title,art,title);
    b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','hud-pop');
    bar.insertBefore(b,$('#undo-btn'));
    const list=document.createElement('div');list.id='list-'+id;list.hidden=true;
    for(const k of ids){
      let item=$('#'+k);
      if(copies[k]){
        item=document.createElement('button');item.id=k;item.textContent=copies[k][0];
        item.onclick=()=>$('#'+copies[k][1]).click();
      }
      if(!item)continue;
      if(labels[k])item.textContent=labels[k];
      if(keys[k])item.dataset.key=keys[k];
      list.append(item);
    }
    menu.append(list);
    b.onclick=()=>{
      if(b===current){collapse();return}
      closePanels();closeInspection();collapse();hideFloats();
      for(const el of menu.children)if(el!==head)el.hidden=el!==list;
      $('#sound-copy').textContent=$('#sound-btn').getAttribute('aria-label')||'环境音';
      head.firstChild.textContent=popupNames[id];
      b.setAttribute('aria-expanded','true');current=b;menu.hidden=false;menu.scrollTop=0;
    };
  }
  for(const id of ['undo','redo']){
    const b=$('#'+id+'-btn');b.innerHTML=line(id);b.setAttribute('aria-label',id==='undo'?'撤销':'重做');
  }
  function hideFloats(){
    body.classList.remove('show-map','show-pulse');
    for(const b of [map,pulse])b.setAttribute('aria-expanded','false');
  }
  for(const [b,key] of [[map,'show-map'],[pulse,'show-pulse']]){
    b.setAttribute('aria-expanded','false');
    b.onclick=()=>{
      const opening=!body.classList.contains(key);
      hideFloats();closePanels();closeInspection();collapse();
      if(opening){body.classList.add(key);b.setAttribute('aria-expanded','true')}
    };
  }
  function scenic(on){
    collapse();hideFloats();closePanels();closeInspection();clearTool();
    body.classList.toggle('scenic',on);$('#world').style.cursor=on?'grab':'default';
    if(on)exit.focus({preventScroll:true});else view.focus({preventScroll:true});
  }
  view.onclick=()=>scenic(true);exit.onclick=()=>scenic(false);
  document.addEventListener('pointerdown',e=>{
    if(!menu.contains(e.target)&&!bar.contains(e.target))collapse();
    if(!e.target.closest('.pulse,.minimap,.view-controls'))hideFloats();
  },true);
  menu.addEventListener('click',e=>{if(e.target.closest('button'))collapse()});
  catalog.addEventListener('click',()=>{collapse();hideFloats();closeInspection()},true);
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||!$('#modal').classList.contains('hidden')||body.classList.contains('street-view')||
       e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.key.toLowerCase(),clean=body.classList.contains('scenic');
    if(k==='c'||clean&&k==='escape'){
      if(!e.repeat)scenic(!clean);
    }else if(k==='escape'&&current)collapse(true);
    else if(k==='escape'&&body.matches('.show-map,.show-pulse'))hideFloats();
    else if(!clean||['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','q','e','h',' '].includes(k)){
      if(k!=='tab'&&k!=='enter'&&k!==' ')collapse();
      return;
    }
    e.stopImmediatePropagation();e.preventDefault();
  },true);
  document.querySelectorAll('.tool').forEach(b=>{
    b.querySelector('svg').outerHTML=sprite(b.dataset.tool);
    if(b.dataset.tool==='power')b.querySelector('span').textContent='电力';
    if(b.dataset.tool==='water')b.querySelector('span').textContent='供水';
    b.addEventListener('click',()=>{collapse();hideFloats();closePanels()});
  });
  const cancel=button('cancel-tool','结束建造','close');cancel.onclick=clearTool;$('.tool-detail').append(cancel);
  const status=document.createElement('footer');
  status.append($('#save-status'),$('#render-fps'));
  $('#list-more').append(status);
  const advisor=$('.advisor');
  $('.pulse').append(advisor);
  body.classList.add('hud-ready');
}

// Map north is fixed. Project all four corners of the orthographic frustum onto y=0.
export function mapWindow({x,z},yaw,tilt,halfW,halfH){
  const a=Math.cos(yaw),b=Math.sin(yaw),d=halfH/Math.sin(tilt);
  return [[-halfW,-d],[halfW,-d],[halfW,d],[-halfW,d]].map(([u,v])=>[(x+.5+u*a+v*b)*4,(z+.5-u*b+v*a)*4]);
}
export function locateCamera(target,yaw,tilt,w,h){
  const root=$('#map-view');if(!root)return;
  const points=mapWindow(target,yaw,tilt,w,h);
  root.firstChild.setAttribute('points',points.map(v=>v.join(',')).join(' '));
  root.lastChild.setAttribute('cx',(target.x+.5)*4);root.lastChild.setAttribute('cy',(target.z+.5)*4);
}

export function viewSpan(w,h){
  return Math.min(44,Math.max(29,29*Math.pow(h/w,.47)));
}
export function overviewZoom(w,h){
  const span=viewSpan(w,h),diagonal=32*Math.SQRT2;
  // Bound the map below the status strip and above the build palette.
  const gutter=w<=850?Math.min(w*.09,h<=740?88:56):0;
  const shelf=h<=640?114:w<=850?196:175;
  const safeH=Math.max(h*.56,h-2*shelf);
  return Math.min(1,.94*(w-2*gutter)/h*span/diagonal,
    safeH/h*span/(diagonal*Math.sin(.69)));
}
