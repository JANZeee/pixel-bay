// Small original sprites drawn on an integer grid. No remote assets or fonts.
const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`;
const wrap=(s,w=32,h=w)=>`<svg aria-hidden="true" class="sprite" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="stroke:none">${s}</svg>`;
const dark='#182e49',white='#fff6de',mint='#80e5ba',green='#249981',gold='#ffc364',blue='#66c4f2';
const row=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function tower(x,y,w,h,face,shade,glass,lit=false){
  const edge=Math.ceil(w/3);
  return rect(x,y,w,h,face)+rect(x+w-edge,y,edge,h,shade)+rect(x-1,y,w+2,2,white)+
    row(Math.floor((h-2)/4),i=>rect(x+1,y+3+i*4,w-edge-2,2,lit&&i%3===1?gold:glass)+rect(x+w-edge+1,y+3+i*4,Math.max(1,edge-2),2,dark));
}
function tree(x,y,crown,side){
  return rect(x-1,y-6,3,7,'#a46742')+path(`M${x-5} ${y-5}h-1v-7h2v-4h2v-2h5v2h2v4h2v7h-2v2h-8z`,side)+
    path(`M${x-5} ${y-7}v-5h1v-4h2v-2h5v6h-2v4h-3v1z`,crown);
}
const ground=rect(3,27,26,2,'#315471')+rect(5,29,22,1,dark);
const sprites={
  inspect:path('M6 2v24h4v-3h3v-2h2v4h2v4h2v2h5v-2h2v-3h-2v-4h-2v-2h6v-4h-3v-3h-4v-2h-3V9h-3V7h-3V5H9V2z',dark)+path('M8 5v18l7-6 6 12 3-2-6-10h8z','#b5dfee')+path('M8 5v16l6-5h9z',white),
  road:path('M10 5h12l9 22v2H1v-2z','#acc4d3')+path('M12 5h8l8 21H4z','#415775')+
    path('M15 6h2v3h-2zM15 12h2v4h-2zM14 20h4v5h-4z',gold)+rect(1,27,30,2,'#51718c')+rect(4,11,2,6,white)+rect(4,11,2,2,'#ff805e')+rect(26,14,2,6,white)+rect(26,14,2,2,'#ff805e'),
  residential:ground+rect(4,13,24,14,white)+rect(19,14,9,13,'#d79b68')+rect(23,5,3,8,'#d27c57')+
    path('M1 15v-3h3V9h3V7h3V4h12v2h2v3h3v3h3v4H1z',green)+path('M2 14v-2h3V9h3V7h3V4h3v3h3v2h3v3h3v2z',mint)+path('M6 15l6-7 7 7z',white)+rect(10,18,5,9,'#b06b4b')+rect(5,18,3,4,'#5d94b9')+rect(21,18,5,5,dark)+rect(21,18,4,3,blue)+rect(2,24,6,3,'#7bb655')+rect(9,26,7,2,'#e2d8c6'),
  commercial:ground+rect(20,1,2,5,white)+rect(18,3,6,2,'#4da3cb')+tower(12,5,15,22,blue,'#3b83ca','#285584')+tower(4,14,12,13,'#d0ebfc','#648eca','#418bc8')+rect(3,22,13,2,gold),
  industrial:ground+rect(22,3,5,21,'#be6151')+rect(22,6,5,3,'#fae7cc')+rect(22,12,5,3,'#fae7cc')+rect(21,2,7,2,'#ffb283')+path('M3 27V16l8-6v6l9-6v6h9v11z',gold)+path('M20 16h9v11h-9z','#d97d35')+row(3,i=>rect(5+i*5,18,3,3,'#78493d'))+rect(7,23,9,4,'#714c44')+rect(22,19,5,2,white),
  park:ground+rect(3,25,26,3,'#7aaa4a')+tree(11,26,'#b2db63','#4c9c50')+tree(21,28,mint,'#25896d')+tree(16,21,'#7ed75d','#3a995a')+rect(4,26,5,2,'#c8ee78'),
  power:path('M17 1h8L18 12h10L9 31h-3l5-12H4z','#ed883a')+path('M15 1h8l-8 11h10L6 30l7-14H4z','#ffda55')+path('M15 1h4L9 14H6z','#fff5b0'),
  water:path('M14 2h4v3h2v3h2v3h2v3h2v4h1v6h-2v3h-3v2H10v-2H7v-3H5v-9h2v-3h2V9h2V6h3z','#3c86e2')+path('M14 2h4v4h2v6h2v9h-2v3h-3v2h-7v-2H7v-3H5v-6h2v-3h2V9h2V6h3z','#58cef8')+path('M10 14h2v-3h2v4h-2v6h-2v-2H9v-4h1z','#ddfcff'),
  bulldoze:rect(4,21,21,8,dark)+row(3,i=>rect(6+i*6,23,4,4,'#94adc4'))+rect(7,6,12,14,'#fc9c3e')+rect(9,8,7,7,'#7bddf0')+rect(6,5,14,3,gold)+rect(3,16,21,6,gold)+rect(2,17,6,4,'#e9763b')+rect(21,10,2,6,dark)+path('M25 15h3v9h3v4h-8v-8z','#ff8663')+rect(24,26,7,2,'#ffd08d'),
  logo:path('M19 3h7v2h2v2h2v7h-2v2h-2v2H16V5h3z','#ffc265')+tower(4,12,8,15,'#8bd7eb','#458db9','#194664')+tower(12,5,9,22,'#77e3bf','#209c94','#145466')+tower(21,15,8,12,'#e7eee7','#90b5bb','#3183a2')+rect(2,26,28,2,'#61d6d8')+rect(8,30,17,1,'#84bef6')
};
export const sprite=name=>wrap(sprites[name]);
export function cityArt(){
  let s=path('M83 7h12v2h3v3h2v11h-2v3h-3v2H83v-2h-3v-3h-2V12h2V9h3z','#ffbd66');
  s+=path('M5 24h8v-3h6v-4h9v4h8v3H5zM94 15h8v-3h8v3h6v2H94z','#aacacc');
  s+=path('M0 58L19 42l13 6 12-13 16 11 23-15 13 8 20-14v46H0z','#306679');
  s+=tower(26,32,11,28,'#688fa9','#335470','#426683')+tower(41,20,14,40,'#96ccc8','#477790','#235b6e',true)+rect(68,4,2,8,white)+tower(59,11,17,49,'#86badd','#39789e','#25496b',true)+tower(77,31,16,29,'#dba378','#9e6350','#6c4844')+tower(91,40,17,20,'#77c7be','#478686','#346379');
  for(const x of [18,26,36,79,104,111])s+=tree(x,62,'#4eb18e','#246466');
  return wrap(s+rect(0,60,116,10,'#408aa4')+rect(22,61,26,2,'#7cdfcc')+rect(60,62,20,1,gold)+rect(74,66,17,1,white)+rect(33,67,29,1,'#7ecbc4'),116,70);
}

// Architectural silhouettes for the catalog. Never interpolate saved strings into SVG.
export function buildingArt(id,floors){
  const level=Math.min(10,Math.max(1,Math.round(Number(floors)||1)));
  const accent=({school:'#ffbd65',hospital:'#69dcca',fire:'#ef785c',police:'#78acff',library:'#cf96d0',hotel:'#dcc38b',tower:'#8be0d6',office:'#96cbff',apartment:'#ffbc88'})[id]||mint;
  const block=(x,w,h,color=accent)=>tower(x,27-h,w,h,color,'#54748c','#265579',true);
  const shrub=x=>tree(x,27,'#b2db63','#4c9c50');
  const shop=(x,y,w)=>rect(x,y,w,27-y,white)+rect(x+2,y+3,w-4,23-y,'#45749a')+row(Math.floor(w/3),j=>rect(x+j*3,y,3,4,j%2?white:'#ef775d'));
  let art=ground;
  switch(id){
    case 'villa':return sprite('residential');
    case 'townhouse':art+=row(3,i=>block(3+i*9,8,13+i%2*3,[gold,white,mint][i]));break;
    case 'manor':art+=block(3,25,8,white)+block(10,11,15,gold)+shrub(25);break;
    case 'shop':art+=shop(3,14,24)+rect(5,9,14,5,gold);break;
    case 'supermarket':art+=block(3,26,16,blue)+shop(4,16,24);break;
    case 'mall':art+=block(9,17,20,gold)+block(2,27,13,white)+shop(6,19,18);break;
    case 'market':art+=shop(1,16,12)+shop(15,13,15);break;
    case 'communityPark':return sprite('park');
    case 'centralPark':art+=shrub(7)+shrub(24)+rect(5,24,22,4,blue)+rect(15,14,2,11,white)+rect(11,15,10,2,blue);break;
    case 'botanical':art+=shrub(8)+path('M9 27V16h3v-5h4V8h8v3h3v5h3v11z','#72e3ce')+row(3,i=>rect(14+i*5,13,1,14,white))+rect(10,18,19,1,white);break;
    case 'stadium':art+=rect(3,10,25,15,white)+rect(6,13,19,10,green)+rect(15,13,1,10,white)+rect(2,22,27,5,blue)+rect(4,6,1,8,white)+rect(2,5,6,3,gold);break;
    case 'hospital':art+=block(3,25,12)+block(10,13,22,white)+rect(12,7,8,8,white)+rect(15,7,2,8,green)+rect(12,10,8,2,green);break;
    case 'fire':art+=block(3,9,22)+block(11,18,14)+rect(14,19,12,8,dark)+rect(16,21,8,5,'#ef785c');break;
    case 'school':art+=block(3,25,14)+block(12,9,20,white)+rect(14,9,5,5,dark)+rect(16,9,1,3,gold);break;
    case 'library':art+=rect(4,25,24,2,white)+row(4,i=>rect(5+i*6,14,4,11,accent))+path('M2 14V11h5V8h5V5h8v3h5v3h5v3z',white);break;
    default:art+=block(4,13,10,white)+block(13,14,Math.min(24,7+level*2))+shrub(7);
  }
  return wrap(art);
}
