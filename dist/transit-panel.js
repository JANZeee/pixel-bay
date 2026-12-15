import {COLORS, HEADWAYS, WALK, MAX_STOPS, road, suggestStops, previewLine} from './transit.js?v=20261215-street3';

const N=32, step=20;
const xy=id=>[(id%N+.5)*step,(Math.floor(id/N)+.5)*step];
const coord=id=>[id%N+1,Math.floor(id/N)+1].join(' · ');
const money=n=>(n<0?'−':'')+'₵'+Math.abs(n).toLocaleString('zh-CN');
const status={paused:'已停运',running:'运营中',broken:'道路中断'};
const fills={residential:'#70b593',commercial:'#598cbd',industrial:'#cd9861',park:'#9ac75a',road:'#ffffff'};
const busIcon='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="2" width="16" height="18" rx="4"/><path d="M4 6h16M4 13h16M7 20v3m10-3v3M7 16h2m6 0h2"/></svg>';

function mapMarkup(city) {
  const squares=city.cells.map((c,id)=>{
    const [x,y]=xy(id);
    if (c.type==='road') return '<rect x="'+(x-10)+'" y="'+(y-10)+'" width="20" height="20" fill="'+(road(c)?'#fff':'#a4afb0')+'"/>';
    if (c.terrain==='water') return `<rect x="${x-10}" y="${y-10}" width="20" height="20" fill="#a0d4e3"/>`;
    return c.type?`<rect x="${x-8}" y="${y-8}" width="16" height="16" rx="3" fill="${fills[c.type]||'#9c8dbb'}"/>`:'';
  }).join('');
  return `<svg id="bus-map" viewBox="0 0 640 640" role="application" tabindex="0" aria-label="公交规划地图。点击白色道路设站，也可按方向键移动，回车选站。">
    <defs><pattern id="city-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#cbdacf" stroke-width="1" fill="none"/></pattern></defs>
    <rect width="640" height="640" fill="#e2ebdc"/><rect width="640" height="640" fill="url(#city-grid)"/>
    ${squares}<g id="bus-paths"></g><rect id="bus-cursor" width="19" height="19" fill="#ffe490" stroke="#8b5e1a" stroke-width="2" opacity="0" rx="3"/>
  </svg>`;
}

export function openTransit(city,{modal,close,refresh,toast}) {
  let slot=city.lines[0]?.slot??0, cursor=city.cells.findIndex(road), confirming=false;
  const saved=()=>city.lines.find(l=>l.slot===slot);
  const draft=()=>saved()?{...saved(),stops:[...saved().stops]}:{slot,stops:[],fare:2,minutes:20,enabled:true};
  let line=draft();
  const $=id=>document.getElementById(id);
  modal('公交线网',`<div class="bus-layout">
    <section class="bus-map-pane">
      <div class="bus-map-heading"><strong>方寸湾 · 线网图</strong><span>北 ↑</span></div>
      ${mapMarkup(city)}
      <div class="bus-legend">${Object.entries({住宅:fills.residential,商业:fills.commercial,工业:fills.industrial,公园:fills.park,公共设施:'#9c8dbb',道路:'#fff'}).map(([name,color])=>`<span><i style="background:${color}"></i>${name}</span>`).join('')}</div>
    </section>
    <section class="bus-control">
      <div id="bus-tabs"></div>
      <div class="bus-row"><strong id="bus-stop-count"></strong><button id="bus-suggest">推荐站点</button><button id="bus-back">退一站</button><button id="bus-clear">清空</button></div>
      <div id="bus-stops"></div>
      <div id="bus-tip" role="status"></div>
      <div class="bus-row"><span>发车间隔</span><div id="bus-times" class="bus-options"></div></div>
      <div class="bus-row"><span>单程票价</span><div id="bus-fares" class="bus-options"></div></div>
      <label class="bus-row"><span>启用线路</span><input id="bus-enabled" type="checkbox"></label>
      <div class="bus-results" id="bus-results" aria-live="polite"></div>
      <div class="bus-actions"><button id="bus-save"></button><button id="bus-delete">撤销线路</button></div>
      <div id="bus-confirm" hidden>撤销后建设费不退还。<button id="bus-remove">确认撤销</button><button id="bus-keep">保留</button></div>
      <details><summary>查看计费和客流规则</summary><p>每条新线 ₵300，每个新增站点 ₵80。点击站点可移除，切换线路或关闭窗口会丢弃未保存的修改。站点覆盖步行 3 格内的住宅，另一站附近的岗位、公园和设施吸引乘客。重叠线路的客流只分配一次。加密班次提高运力，也会增加成本。票价越高，乘车意愿越低。断路会改道，站点失联则自动停驶，恢复通路后复运。</p></details>
    </section></div>`);
  $('modal').querySelector('.modal').classList.add('bus-modal');
  const map=$('bus-map');
  function paint(note=''){
    const {setup,forecast,route:r}=previewLine(city,line);
    const color=COLORS[slot], valid=line.stops.length>=2&&r.path.length>0;
    const original=saved();
    $('bus-tabs').innerHTML=COLORS.map((c,i)=>{
      const live=city.transit.lines.find(l=>l.slot===i);
      return `<button data-slot="${i}" aria-pressed="${slot===i}" style="--line:${c}"><b>${busIcon}${i+1} 号线</b><small>${live?status[live.status]:'未开通'}</small></button>`;
    }).join('');
    $('bus-stop-count').textContent=`${line.stops.length} / ${MAX_STOPS} 站`;
    $('bus-paths').innerHTML=[...forecast.lines.filter(l=>l.slot!==slot),r].map(l=>{
      const selected=l.slot===slot,c=COLORS[l.slot];
      const dots=l.stops.map((id,i)=>{
        const [x,y]=xy(id),ink=road(city.cells[id])?c:'#a72723';
        return `<circle cx="${x}" cy="${y}" r="${selected?10:6}" stroke="${ink}" stroke-width="3" fill="white"/>`+
        (selected?`<text x="${x}" y="${y+5}" text-anchor="middle" font-size="15" font-weight="700" fill="${ink}">${i+1}</text>`:'');
      }).join('');
      return `<g opacity="${selected?1:.55}"><polyline fill="none" stroke="${c}" stroke-width="${selected?7:4}" stroke-linejoin="round" stroke-dasharray="${l.enabled?'none':'8 6'}" points="${l.path.map(id=>xy(id).join(',')).join(' ')}"/>${dots}</g>`;
    }).join('');
    $('bus-stops').innerHTML=line.stops.map((id,i)=>`<button data-stop="${id}" title="移除第 ${i+1} 站" style="--line:${color}">${i+1}站 (${coord(id)}) ×</button>`).join('');
    $('bus-tip').textContent=note||(!line.stops.length?'在白色道路上依次点选 2 至 8 站，或先试试推荐站点。':!r.path.length?'红色车站已失联，移除该站或修复道路。':!valid?'再选一站，连接住宅区与就业区。':!line.enabled?'暂停运营期间不收票款，也不产生开支。':!r.riders?'暂无客流。把住宅连到 3 格步行范围外的岗位或公园。':`单程 ${r.length} 格 · 步行 ${WALK} 格可达 · 覆盖 ${r.coverage} 位居民`);
    $('bus-back').disabled=$('bus-clear').disabled=!line.stops.length;
    $('bus-enabled').checked=line.enabled;
    for (const [key,values,unit,el] of [['minutes',HEADWAYS,' 分','bus-times'],['fare',[1,2,3,4],'','bus-fares']]) {
      $(el).innerHTML=values.map(n=>`<button data-${key}="${n}" aria-pressed="${line[key]===n}">${key==='fare'?'₵':''}${n}${unit}</button>`).join('');
    }
    $('bus-results').innerHTML=`<div class="bus-row"><strong>日客流 / 运力</strong><span>${r.riders} / ${r.capacity} 人次</span></div><div class="bus-row"><span>票款 ${money(r.revenue)} · 成本 ${money(r.cost)}</span><b class="${r.net<0?'deficit':''}">${r.net>0?'+':''}${money(r.net)}</b></div><div class="bus-network">全网日客流 ${forecast.riders} 人次 · 结余 ${money(forecast.net)}</div>`;
    $('bus-save').textContent=(original?'保存调整':'开通线路')+(setup?' · '+money(setup):'');
    $('bus-save').disabled=(!valid&&!(original&&String(original.stops)===String(line.stops)))||(!original&&!line.enabled);
    $('bus-delete').hidden=!original||confirming;
    $('bus-confirm').hidden=!confirming;
  }
  function select(id){
    confirming=false;
    if(line.stops.includes(id))line.stops=line.stops.filter(n=>n!==id);
    else if(!road(city.cells[id]))return paint('请选择白色道路，灰色道路尚未连通城市入口。');
    else if(line.stops.length>=MAX_STOPS)return paint('每条线最多 8 站。点击已有车站可以移除。');
    else line.stops.push(id);
    paint();
  }
  function point(e){
    const b=map.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*N/b.width),y=Math.floor((e.clientY-b.top)*N/b.height);
    return Math.max(0,Math.min(N-1,y))*N+Math.max(0,Math.min(N-1,x));
  }
  function highlight(id){
    cursor=id; const [x,y]=xy(id),rect=$('bus-cursor');
    rect.setAttribute('x',x-9.5);rect.setAttribute('y',y-9.5);rect.setAttribute('opacity',.62);
  }
  map.onpointermove=e=>highlight(point(e));
  map.onpointerleave=map.onblur=()=>$('bus-cursor').setAttribute('opacity',0);
  map.onfocus=()=>highlight(Math.max(cursor,0));
  map.onclick=e=>select(point(e));
  map.onkeydown=e=>{
    const move={ArrowUp:-N,ArrowDown:N,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(move){e.preventDefault();const n=cursor+move;if(city.cells[n]&&Math.abs(n%N-cursor%N)<=1)highlight(n);}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();select(cursor);}
  };
  const commit=input=>{
    const result=city.setBusLine(slot,input);
    if(!result.ok)return paint(result.message);
    refresh();close();toast(result.message);
  };
  $('bus-enabled').onchange=e=>{line.enabled=e.target.checked;confirming=false;paint();};
  $('bus-tabs').parentElement.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;confirming=false;
    if(d.slot!==undefined){if(+d.slot===slot)return;slot=+d.slot;line=draft();}
    if(d.stop!==undefined)return select(+d.stop);
    if(d.minutes)line.minutes=+d.minutes;
    if(d.fare)line.fare=+d.fare;
    switch(b.id){
      case 'bus-suggest':{
        const stops=suggestStops(city);
        if(!stops.length)return paint('需要有居民的住宅和较远的就业或休闲设施。');
        line.stops=stops;break;
      }
      case 'bus-back':line.stops.pop();break;
      case 'bus-clear':line.stops=[];break;
      case 'bus-delete':confirming=true;break;
      case 'bus-remove':return commit(null);
      case 'bus-save':return commit(line);
    }
    paint();
    if(d.minutes||d.fare||d.slot!==undefined)document.getElementById('modal-content').querySelector(
      d.minutes?`[data-minutes="${d.minutes}"]`:d.fare?`[data-fare="${d.fare}"]`:`[data-slot="${d.slot}"]`).focus({preventScroll:true});
  };
  paint();
}
