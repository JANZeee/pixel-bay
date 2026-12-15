import {ROOMS,CAPS,copyPlan,copyFloor,drawCell,heightOf,planPreset,planStats} from './assembly.js?v=20261215-street3';
import {canAssemble,sanitizeDesign,getBuilding,BUILDINGS} from './catalog.js?v=20261215-street3';

const names={...ROOMS,erase:'擦除'};
const brushes=(list,prefix='')=>Object.entries(list).map(([key,label])=>
  `<button data-brush="${prefix+key}"><i class="tile-${prefix+key}"></i>${label}</button>`).join('');

export class AssemblyEditor {
  constructor(studio){
    this.studio=studio;
    this.dialog=studio.dialog;
    const controls=this.dialog.querySelector('.studio-controls');
    const kind=controls.firstElementChild;
    kind.classList.add('studio-kind');
    kind.insertAdjacentHTML('afterend',`
      <div class="assembly-switch" role="group" aria-label="设计模式">
        <button id="template-mode">整栋设计</button><button id="assembly-mode">自由拼装</button>
      </div>
      <section class="assembler" aria-label="逐层拼装">
        <div class="asm-row asm-presets"><span>起步方案</span><button data-plan="steps">阶梯花园</button><button data-plan="court">围合院落</button><button data-plan="sky">双塔</button></div>
        <div class="asm-row asm-tools">
          <button id="level-down" aria-label="下一层">−</button><strong id="level-name"></strong><button id="level-up" aria-label="上一层">＋</button>
          <button id="copy-floor">复制到上层</button>
          <button id="asm-back">撤销</button><button id="asm-redo">重做</button>
        </div>
        <div class="asm-work">
          <div><div id="asm-board" role="group" aria-label="九格楼层平面">${Array.from({length:9},(_,i)=>`<button data-bay="${i}"></button>`).join('')}</div>
          <div class="asm-front">正立面</div></div>
          <div class="asm-options">
            <div class="asm-modes"><button id="room-mode">楼层</button><button id="cap-mode">屋顶</button></div>
            <div class="asm-brushes" id="room-brushes">${brushes(names)}</div>
            <div class="asm-brushes" id="cap-brushes">${brushes(CAPS,'roof-')}</div>
            <label class="asm-cut"><input id="cutaway" type="checkbox">隐藏上层</label>
          </div>
        </div>
        <div id="asm-tip" role="status"></div>
        <div class="asm-row asm-stats"><span id="volume"></span><button id="asm-finishes" aria-expanded="false">外观与尺寸</button></div>
      </section>`);
    const el=id=>this.dialog.querySelector('#'+id);
    this.el=el;
    this.board=el('asm-board');
    this.keys=[...this.board.children];
    this.layer=1;this.brush='a';this.cap=false;
    this.reset();
    el('template-mode').onclick=()=>this.switchMode(false);
    el('assembly-mode').onclick=()=>this.switchMode(true);
    el('asm-finishes').onclick=()=>{
      const open=this.dialog.classList.toggle('show-finishes');
      el('asm-finishes').setAttribute('aria-expanded',String(open));
    };
    el('level-up').onclick=()=>this.changeLevel(1);
    el('level-down').onclick=()=>this.changeLevel(-1);
    el('cutaway').onchange=()=>this.update();
    el('room-mode').onclick=()=>this.mode(false);
    el('cap-mode').onclick=()=>this.mode(true);
    el('asm-back').onclick=()=>this.undo(false);
    el('asm-redo').onclick=()=>this.undo(true);
    el('copy-floor').onclick=()=>{
      const p=copyFloor(this.plan,this.layer);
      this.edit(p,this.layer+1);
    };
    controls.querySelectorAll('[data-brush]').forEach(b=>b.onclick=()=>{this.brush=b.dataset.brush;this.sync()});
    controls.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>this.edit(planPreset(b.dataset.plan),1));
    this.board.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      const b=e.target.closest('[data-bay]');
      if(!b)return;
      this.board.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,seen:new Set(),before:this.snapshot()};
      this.paint(b);
    };
    this.board.onpointermove=e=>{
      if(this.drag?.id!==e.pointerId)return;
      const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-bay]');
      if(this.board.contains(b))this.paint(b);
    };
    this.board.onlostpointercapture=()=>{this.drag=null};
    this.board.onclick=e=>{if(e.detail===0){const b=e.target.closest('[data-bay]');if(b)this.paint(b)}};
    this.dialog.addEventListener('keydown',e=>{
      if(!this.plan||e.target.matches('input,select')||!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='z')return;
      e.preventDefault();this.undo(e.shiftKey);
    });
  }
  get plan(){return this.studio.design.plan}
  reset(){
    this.history=[];this.future=[];this.stored=null;this.template=null;this.drag=null;
    this.layer=1;this.cap=false;this.brush='a';this.el('cutaway').checked=false;
    this.dialog.classList.remove('show-finishes');this.el('asm-finishes').setAttribute('aria-expanded','false');
  }
  switchMode(assemble){
    if(!!this.plan===assemble)return;
    const d=this.studio.design;
    if(assemble){
      this.template={floors:d.floors,roof:d.roof,components:{...d.components}};
      const plan=this.stored||planPreset('steps');
      this.studio.design=sanitizeDesign({...d,plan});
    }else{
      this.stored=copyPlan(d.plan);
      this.studio.design=sanitizeDesign({...d,plan:null,...(this.template||{})});
    }
    this.studio.syncFields();this.update();
  }
  mode(cap){if(this.cap===cap)return;this.cap=cap;this.brush=cap?'roof-g':'a';this.update()}
  changeLevel(n){this.layer=Math.max(1,Math.min(this.layer+n,12));this.update()}
  snapshot(){return {plan:copyPlan(this.plan),layer:this.layer}}
  undo(redo){
    const from=redo?this.future:this.history,to=redo?this.history:this.future;
    if(!from.length)return;
    to.push(this.snapshot());
    const {plan,layer}=from.pop();
    this.apply(plan,layer);
  }
  apply(plan,layer){
    this.layer=layer;
    this.studio.design=sanitizeDesign({...this.studio.design,plan});
    this.update();
  }
  edit(plan,layer){
    if(JSON.stringify(plan)!==JSON.stringify(this.plan)){
      if(!this.drag?.recorded){
        this.history.push(this.drag?.before||this.snapshot());
        if(this.history.length>60)this.history.shift();
        this.future=[];
        if(this.drag)this.drag.recorded=true;
      }
    }
    this.apply(plan,layer);
  }
  paint(b){
    const index=Number(b.dataset.bay);
    if(this.drag?.seen.has(index))return;
    this.drag?.seen.add(index);
    const p=drawCell(this.plan,index,this.layer,this.brush);
    if(p===this.plan){
      this.el('asm-tip').textContent=this.cap?'请先在这一格搭建房间。':'请至少保留一间房。';
      return;
    }
    this.edit(p,this.layer);
  }
  preview(d){
    if(!d.plan||this.cap||!this.el('cutaway').checked||this.layer>=d.floors)return d;
    const plan=copyPlan(d.plan);
    plan.stacks=plan.stacks.map(s=>s.slice(0,this.layer));
    plan.caps=[...plan.caps].map((k,i)=>d.plan.stacks[i].length>this.layer?'f':k).join('');
    return sanitizeDesign({...d,plan});
  }
  update(){this.studio.renderPreview()}
  sync(){
    const d=this.studio.design,p=d.plan,el=this.el;
    const press=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
    this.dialog.classList.toggle('assembling',!!p);
    el('assembly-mode').disabled=!canAssemble(d.catalogId);
    el('assembly-mode').title=canAssemble(d.catalogId)?'编辑楼层和屋顶':'住宅和商业建筑支持拼装';
    press('assembly-mode',!!p);press('template-mode',!p);
    if(!p)return;
    const cap=this.cap,n=this.layer;
    const meta=getBuilding({type:BUILDINGS[d.catalogId].baseType,design:d,level:1});
    press('room-mode',!cap);press('cap-mode',cap);
    el('room-brushes').hidden=cap;el('cap-brushes').hidden=!cap;
    el('level-name').textContent=cap?'屋顶':n+' F';
    el('level-up').disabled=cap||n===12;el('level-down').disabled=cap||n===1;
    el('copy-floor').disabled=cap||n===12||n>heightOf(p);
    el('cutaway').disabled=cap;
    el('asm-back').disabled=!this.history.length;el('asm-redo').disabled=!this.future.length;
    el('volume').textContent=`${planStats(p).volume} 模块 · ${meta.capacity?'可住 '+meta.capacity+' 人':'提供 '+meta.jobs+' 岗位'}`;
    el('asm-tip').textContent=cap?'点选各列的顶部，数字表示该列层高。':
      this.brush==='l'?'二层起，外围阳台向外挑出。首层和内侧使用落地窗。':
      this.brush==='erase'?'擦除当前房间及上方模块，可撤销。':
      '点按或拖涂格子，下方空层会自动补齐。数字为各列层高。';
    this.dialog.querySelectorAll('[data-brush]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.brush===this.brush)));
    this.keys.forEach((b,i)=>{
      const stack=p.stacks[i],room=stack[n-1],k=cap?stack?'roof-'+p.caps[i]:'':room;
      const name=cap?stack?CAPS[p.caps[i]]:'空地':ROOMS[room]||'空';
      b.className='tile-'+(k||'empty');
      b.innerHTML=`<span>${k?name:'＋'}</span><small>${stack.length||''}</small>`;
      b.setAttribute('aria-label',`第${Math.floor(i/3)+1}行第${i%3+1}格，${name}，${stack.length}层`);
    });
  }
}
