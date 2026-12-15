import { getBuilding } from './catalog.js?v=life28';

export const COLORS = ['#007c73','#c44d2e','#7051b1'];
export const HEADWAYS = [10, 20, 30];
export const MAX_STOPS = 8;
export const WALK = 3;
const fields = ['slot','stops','fare','minutes','enabled'];
export function validLines(lines, size) {
  return Array.isArray(lines) && lines.length <= COLORS.length &&
    lines.every(line => line && Object.keys(line).length === fields.length &&
      fields.every(k => Object.hasOwn(line,k)) && Number.isInteger(line.slot) &&
      line.slot >= 0 && line.slot < COLORS.length && typeof line.enabled === 'boolean' &&
      [1,2,3,4].includes(line.fare) && HEADWAYS.includes(line.minutes) &&
      Array.isArray(line.stops) && line.stops.length >= 2 && line.stops.length <= MAX_STOPS &&
      new Set(line.stops).size === line.stops.length &&
      line.stops.every(id => Number.isInteger(id) && id >= 0 && id < size*size)) &&
    new Set(lines.map(l => l.slot)).size === lines.length;
}

export const road = c => c?.type === 'road' && c.connected;
export function traceRoute(cells, stops) {
  if (!stops.length || stops.some(id => !road(cells[id]))) return [];
  const size = Math.sqrt(cells.length), path = [stops[0]];
  for (const goal of stops.slice(1)) {
    const start = path.at(-1), queue = [start], prev = new Map([[start,null]]);
    for (let i=0; i<queue.length && !prev.has(goal); i++) {
      const id=queue[i], here=cells[id];
      for (const n of [id-1,id+1,id-size,id+size]) {
        const next=cells[n];
        if (!prev.has(n) && road(next) && Math.abs(next.x-here.x)+Math.abs(next.z-here.z)===1) {
          prev.set(n,id); queue.push(n);
        }
      }
    }
    if (!prev.has(goal)) return [];
    const section=[];
    for (let p=goal; p!==start; p=prev.get(p)) section.push(p);
    path.push(...section.reverse());
  }
  return path;
}

// Use the nearest edge of a rotated, multi-tile building, counting each building once.
function walk(c, stop) {
  const d=c.design, turn=d?.rotation%2;
  const w=d?(turn?d.depth:d.width):1, h=d?(turn?d.width:d.depth):1;
  return Math.max(0,c.x-stop.x,stop.x-c.x-w+1)+Math.max(0,c.z-stop.z,stop.z-c.z-h+1);
}
function attraction(c,metaFor=getBuilding) {
  if (c.type==='park') return 12*c.level;
  return Math.round(metaFor(c).jobs*c.activity) + (c.serviceLoad||0)*0.2;
}
function catchment(city) {
  return city.cells.filter(c=>c.connected && c.type && c.type!=='road' && !c.anchor);
}
export function suggestStops(city) {
  const buildings=catchment(city), scores=[];
  city.cells.forEach((c,id)=>{
    if (!road(c)) return;
    let homes=0,jobs=0;
    for (const b of buildings) if (walk(b,c)<=WALK) {
      homes+=b.population||0; jobs+=attraction(b);
    }
    scores.push({id,homes,jobs});
  });
  const first=scores.sort((a,b)=>b.homes-a.homes)[0];
  if (!first?.homes) return [];
  const end=scores.filter(s=>walk(city.cells[s.id],city.cells[first.id])>WALK)
    .sort((a,b)=>b.jobs-a.jobs)[0];
  if (!end?.jobs) return [];
  const path=traceRoute(city.cells,[first.id,end.id]);
  const mid=path.slice(3,-3).map(id=>scores.find(s=>s.id===id))
    .sort((a,b)=>b.homes-a.homes)[0];
  return mid?.homes?[first.id,mid.id,end.id]:[first.id,end.id];
}
export function network(city, lines, metaFor=getBuilding) {
  const buildings=lines.length?catchment(city):[];
  const result=lines.map(line=>{
    const path=traceRoute(city.cells,line.stops);
    const status=!line.enabled?'paused':path.length<2?'broken':'running';
    const length=Math.max(0,path.length-1), runs=60/line.minutes;
    const destinations=line.stops.map(id=>buildings.reduce((n,b)=>
      n+(walk(b,city.cells[id])<=WALK?attraction(b,metaFor):0),0));
    return {...line,path,status,length,destinations,capacity:runs*18,
      demand:0,coverage:0,riders:0,revenue:0,cost:status==='running'?Math.ceil(9+runs*(3+length*0.55)+line.stops.length*2):0};
  });
  let coverage=0, riders=0, revenue=0, cost=0;
  for (const home of buildings) {
    if (!home.population) continue;
    let best=0, chosen=null, covered=false;
    for (const line of result) {
      if (line.status!=='running') continue;
      const dist=line.stops.map(id=>walk(home,city.cells[id]));
      const near=Math.min(...dist);
      if (near>WALK) continue;
      covered=true; line.coverage+=home.population;
      // A useful trip needs a destination outside the home's walking catchment.
      const draw=Math.max(0,...line.destinations.filter((_,i)=>dist[i]>WALK));
      const rate=Math.min(1,draw/40)*(1-.12*(near-1))*(.95-line.minutes*.015)*[0,.68,.56,.39,.22][line.fare];
      if (rate>best) {best=rate;chosen=line;}
    }
    if (covered) coverage+=home.population;
    if (chosen) chosen.demand+=home.population*best;
  }
  for (const line of result) {
    line.riders=Math.min(line.capacity,Math.floor(line.demand));
    line.revenue=line.riders*line.fare;line.net=line.revenue-line.cost;
    riders+=line.riders;revenue+=line.revenue;cost+=line.cost;
  }
  return {lines:result,coverage,riders,revenue,cost,net:revenue-cost,
    share:city.population?Math.min(.45,riders/city.population):0};
}
export function previewLine(city,line) {
  const original=city.lines.find(l=>l.slot===line.slot);
  const setup=(original?0:300)+line.stops.filter(id=>!original?.stops.includes(id)).length*80;
  const lines=[...city.lines.filter(l=>l.slot!==line.slot),line].sort((a,b)=>a.slot-b.slot);
  const forecast=network(city,lines);
  return {setup,lines,forecast,route:forecast.lines.find(l=>l.slot===line.slot)};
}
