import {ROAD_SIDES,bridgeRails,roadSurface} from './scene-geometry.js?v=20261215-street3';

const curb='#ccc5b3',paint='#e6e0c8',iron='#465653',wood='#aa7348',amber='#dbaa51';
export function stopsFor(city){
  const stops=new Map();
  for(const line of city.lines)for(const id of line.stops){
    if(!stops.has(id))stops.set(id,[]);
    stops.get(id).push(line.slot);
  }
  return stops;
}

export function facing(city,c){
  const axes=[[0,1],[1,0],[0,-1],[-1,0]];
  const road=axes.findIndex(([x,z])=>city.cell(c.x+x,c.z+z)?.type==='road');
  return road<0?c.variant%4:road;
}

// Road and sidewalk are built in road-local coordinates. The inner furnishing
// strip stays separate from the unobstructed 0.455 walking line.
export function streetTile(city,c,put,lamps,stops){
  const bridge=c.terrain==='water',surface=roadSurface(c);
  const open=([x,z])=>city.cell(c.x+x,c.z+z)?.type==='road';
  const links=ROAD_SIDES.filter(open),closed=ROAD_SIDES.filter(a=>!open(a));
  const horizontal=links.length===2&&links.every(([dx])=>dx);
  const vertical=links.length===2&&links.every(([,dz])=>dz);
  const straight=horizontal||vertical;
  const junction=links.length>=3;
  const sidewalk=surface+.018,half=bridge?.415:.325;
  const local=(color,x,y,z,w,h,d)=>put(color,c.x+x,y,c.z+z,w,h,d);
  local(bridge?'#8e9b91':'#85867d',0,surface-.058,0,1,.066,1);
  if(straight)local('#76878a',0,surface-.0125,0,horizontal?1:half*2,.025,vertical?1:half*2);
  else{
    local('#76878a',0,surface-.0125,0,half*2,.025,half*2);
    for(const [x,z] of links){
      const len=.5-half;
      local('#76878a',x*(.5-len/2),surface-.0125,z*(.5-len/2),x?len:half*2,.025,z?len:half*2);
    }
  }
  for(const [x,z] of links){
    if(junction){
      for(let j=-3;j<=3;j++)local(paint,x*.403+z*j*.082,surface+.002,z*.403+x*j*.082,x?.115:.043,.004,z?.115:.043);
    }else local('#d8d7b5',x*.278,surface+.002,z*.278,x?.17:.021,.004,z?.17:.021);
  }
  if(bridge){
    for(const rail of bridgeRails(links)){
      local('#d2d3bc',rail.x,surface+.11,rail.z,rail.width,.05,rail.depth);
      for(const u of [-.39,0,.39])local(iron,rail.x+(rail.x?0:u),surface+.05,rail.z+(rail.z?0:u),.034,.114,.034);
    }
    if((horizontal?c.x:c.z)%2===0)local('#a5b4ac',0,-.09,0,vertical?.64:.16,.36,vertical?.16:.64);
    if(stops){
      local(iron,-.455,surface+.138,-.455,.018,.276,.018);
      for(const [i,slot] of stops.entries())local(['#007c73','#c44d2e','#7051b1'][slot],-.455,surface+.293-i*.056,-.455,.082,.051,.034);
    }
    return;
  }
  // Close isolated corners without placing a full slab across an open exit.
  if(!straight)for(const x of [-1,1])for(const z of [-1,1]){
    local(curb,x*.4125,sidewalk-.022,z*.4125,.175,.044,.175);
    if(junction){
      local(amber,x*.364,sidewalk+.002,z*.413,.038,.005,.116);
      local(amber,x*.438,sidewalk+.002,z*.364,.084,.005,.038);
    }
  }
  const seed=c.x*31+c.z*19;
  for(const [side,[nx,nz]] of closed.entries()){
    function part(color,u,y,r,w,h,d){
      local(color,nx*r+nz*u,sidewalk+y,nz*r+nx*u,nx?d:w,h,nz?d:w);
    }
    const len=straight?1:.65;
    part('#908f82',0,-.024,.4125,len,.036,.175);
    for(let k=0;k<4;k++){
      const u=(k-1.5)*len/4;
      part((k+seed)%3?'#b9b5a5':'#adaea3',u,-.005,.428,len/4-.004,.01,.144);
      part(curb,u,-.013,.34,len/4-.003,.027,.03);
    }
    if(!straight)continue;
    part('#d8d7b5',0,-.016,.294,.99,.003,.009);
    if((seed+side)%3===1){
      part(iron,-.344,-.015,.314,.109,.006,.021);
      for(let k=-2;k<=2;k++)part('#899184',-.344+.019*k,-.011,.314,.006,.003,.019);
    }
    if(!c.connected)continue;
    if(stops&&side===0){
      for(const u of [-.238,.238])part(iron,u,.126,.356,.022,.252,.024);
      part('#62848a',0,.145,.341,.45,.16,.012);
      part('#26685d',0,.266,.389,.54,.035,.143);
      part('#f7dfab',0,.246,.417,.419,.009,.018);
      part(wood,0,.066,.38,.29,.018,.059);
      for(const u of [-.11,.11])part(iron,u,.032,.38,.02,.064,.04);
      part(iron,.337,.157,.366,.016,.314,.016);
      for(const [i,slot] of stops.entries())part(['#007c73','#c44d2e','#7051b1'][slot],.337,.303-i*.057,.365,.089,.052,.026);
      continue;
    }
    const kind=(seed+side*3)%7;
    if(kind<3){
      part(curb,.172,.035,.373,.28,.07,.086);
      part('#426148',.172,.09,.373,.256,.06,.081);
      for(let k=-2;k<=2;k++)part(k%2?'#699343':'#78994e',.172+k*.048,.127+.012*(k%2),.373,.049,.043,.077);
      if(kind===0){
        part('#7a553b',.18,.2,.37,.032,.4,.032);
        part('#396346',.18,.379,.37,.206,.144,.192);
        part('#59824d',.15,.471,.373,.17,.104,.158);
        part('#75974f',.196,.532,.37,.12,.056,.113);
      }else for(let k=-1;k<=1;k++)part(k?'#f4c560':'#ce6946',.161+k*.074,.154,.37,.033,.024,.037);
    }else if(kind<5){
      for(const u of [.101,.327])part(iron,u,.038,.363,.018,.076,.063);
      for(let k=-1;k<=1;k++)part(wood,.214,.081,.369+k*.024,.31,.014,.019);
      for(const u of [.101,.327])part(iron,u,.094,.396,.012,.101,.012);
      for(const y of [.112,.142])part(wood,.214,y,.387,.3,.023,.011);
      part(iron,-.211,.059,.372,.064,.118,.069);
      part('#77857a',-.211,.12,.372,.069,.014,.075);
    }else{
      part(iron,.17,.144,.364,.027,.288,.022);
      part(iron,.17,.226,.368,.147,.19,.025);
      for(const r of [.353,.383]){
        part(kind===5?'#ba5636':'#367e82',.17,.226,r,.129,.168,.008);
        part('#f4dfb4',.17,.255,r+(r>.37?.006:-.006),.099,.049,.005);
        part('#f7dfab',.17,.175,r+(r>.37?.006:-.006),.078,.009,.005);
      }
    }
  }
  if(stops&&!straight){
    local(iron,-.451,sidewalk+.138,-.451,.018,.276,.018);
    for(const [i,slot] of stops.entries())local(['#007c73','#c44d2e','#7051b1'][slot],-.451,sidewalk+.293-i*.056,-.451,.084,.051,.034);
  }
  if(!c.connected||(!junction&&!(horizontal&&c.x%4===1||vertical&&c.z%4===1)))return;
  // Locate posts away from signal corners, stops and the furniture modules.
  const x=horizontal?-.364:vertical?-.366:.445,z=horizontal?-.366:vertical?-.364:.445;
  const lx=x+(horizontal?0:vertical?.117:-.095),lz=z+(vertical?0:horizontal?.117:-.095);
  local(iron,x,sidewalk+.277,z,.022,.554,.022);
  local('#667b6e',x,sidewalk+.076,z,.044,.152,.044);
  local(iron,(x+lx)/2,sidewalk+.558,(z+lz)/2,horizontal?.036:.151,.024,vertical?.036:.151);
  local('#667b6e',lx,sidewalk+.541,lz,.091,.025,.091);
  local('#f7dfab',lx,sidewalk+.518,lz,.08,.025,.08);
  lamps.push({x:c.x+lx,z:c.z+lz});
}
