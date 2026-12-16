import assert from 'node:assert/strict';
import {mapWindow,overviewZoom,viewSpan} from '../dist/hud.js';
import {buildingArt,cityArt,sprite} from '../dist/pixel-icons.js';
import {BUILDINGS} from '../dist/catalog.js';
import {banks} from '../dist/waterfront.js';
import {glaze} from '../dist/facade-surfaces.js';
import {readFileSync} from 'node:fs';
let count=0;
function test(name,check){check();console.log(++count,name)}
const close=(a,b)=>assert(Math.abs(a-b)<1e-7);
test('The overview contains all four corners on narrow phones through widescreen',()=>{
  for(const w of [320,360,390,568,670,768,850,1024,1061,1440,2560])for(const h of [320,568,640,740,844,960,1320]){
    const span=viewSpan(w,h)/overviewZoom(w,h);
    assert(span*w/h>=32*Math.SQRT2);
    assert(span>=32*Math.SQRT2*Math.sin(.69));
    assert(viewSpan(w,h)>=29&&viewSpan(w,h)<=44);
  }
});
test('Minimap viewport is centered under camera rotation and tilt',()=>{
  for(let i=0;i<40;i++){
    const pts=mapWindow({x:13.75,z:19},i*.19,.3+.02*i,9,4);
    for(let k=0;k<2;k++){
      close((pts[k][0]+pts[k+2][0])/2,57);
      close((pts[k][1]+pts[k+2][1])/2,78);
    }
    const length=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    close(length(pts[0],pts[1]),72);
    close(length(pts[1],pts[2]),32/Math.sin(.3+.02*i));
  }
});
test('Each tool and catalog model has a distinct pixel illustration',()=>{
  const icons=['inspect','road','residential','commercial','industrial','park','power','water','bulldoze','logo'].map(sprite);
  const cards=Object.values(BUILDINGS).map(b=>buildingArt(b.id,b.floors));
  for(const list of [icons,cards])assert.equal(new Set(list).size,list.length);
  for(const svg of [cityArt(),...icons,...cards]){
    assert(svg.includes('crispEdges'));assert(!/undefined|NaN|width="-|height="-|<script/.test(svg));
  }
});
function edge(type,terrain,dx,dz){
  const boxes=[];
  banks({cells:[{type,terrain,x:0,z:0}],cell:(x,z)=>({terrain:x===dx&&z===dz?'water':'land'})},null,(_,color,x,y,z,w,h,d)=>boxes.push({x,y,z,w,h,d}));
  return boxes;
}
test('Quay rotates with shore direction, leaving room on developed lots',()=>{
  for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const empty=edge(null,'land',x,z),occupied=edge('residential','land',x,z);
    assert.equal(empty.length,11);assert.deepEqual(empty.slice(0,6),occupied);
    assert(empty.every(b=>b.x*x+b.z*z>.45&&Math.max(Math.abs(b.x)+b.w/2,Math.abs(b.z)+b.d/2)<.51));
  }
});
test('No walls at bridge exits, inland lots or between water cells',()=>{
  assert.equal(edge('road','land',1,0).length,0);
  assert.equal(edge(null,'water',1,0).length,0);
  assert.equal(edge(null,'land',2,0).length,0);
});
test('Instanced and individual windows share pane coordinates and lighting detail',()=>{
  const m={},shader={vertexShader:'#include <uv_vertex>',fragmentShader:'#include <map_fragment>\n#include <emissivemap_fragment>'};
  glaze(m);m.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/USE_INSTANCING/);
  assert.match(shader.vertexShader,/modelMatrix\[3\]/);
  assert.match(shader.fragmentShader,/fwidth/);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance.*vShade/);
});
test('Responsive styles are present and linked in both viewport modes',()=>{
  const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
  const html=read('index.html');
  for(const file of ['style.css','hud.css']){
    assert(html.includes('./'+file+'?'));
    const css=read(file);
    assert(!/^(import|export) /m.test(css));
    assert.equal(css.split('{').length,css.split('}').length);
    for(const rule of ['@media','.topbar','.build-dock','.minimap'])assert(css.includes(rule),rule);
  }
});
console.log('Passed',count,'HUD and waterfront groups');
