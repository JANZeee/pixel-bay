import {entrance} from './assembly.js?v=20261215-street3';
// The studio and the batched city use the same local (pre-rotation) model.
// Recesses are kept within a bay. Only outer walls may project into the yard.
export function buildAssembly(group,design,palette,variant,{box,tree,windowGlow}){
  const {stacks,caps}=design.plan,w=design.width,d=design.depth;
  const dx=w*.268,dz=d*.264,H=.229,base=.055;
  const trim=palette.trim,steel=palette.accent,rail='#394449',wood='#aa7447';
  const commercial=['shop','supermarket','office','mall','hotel','market'].includes(design.catalogId);
  const door=entrance(design.plan);
  const put=(...args)=>box(group,...args);
  const center=i=>[(i%3-1)*dx,(Math.floor(i/3)-1)*dz];
  const height=i=>stacks[i]?.length||0;
  const walls={a:[design.color,design.wall],l:[design.color,design.wall],v:[steel,'metal'],w:[wood,'wall-timber'],b:['#c58365','wall-brick']};
  const [gate]=center(door);
  // A clear path to the foremost occupied bay, even for a deep courtyard.
  for(let i=door+3;i<9;i+=3){
    const [,z]=center(i);
    put('#cfc7b4',gate,.052,z,dx*.68,.011,dz);
  }
  put('#bcb39c',gate,.053,d*.441,dx*.75,.014,d*.094);
  for(let i=0;i<9;i++){
    const [x,z]=center(i),col=i%3,row=Math.floor(i/3);
    const sides=[[col===2?-1:i+1,1,0],[col===0?-1:i-1,-1,0],[row===2?-1:i+3,0,1],[row===0?-1:i-3,0,-1]];
    if(!height(i)){
      if(i%3!==door%3||i<door){
        put('#758c52',x,.052,z,dx*.96,.011,dz*.96,'ground');
        if((i+variant)%2)tree(group,x,z,Math.min(dx,dz)*1.32,variant+i,.058);
        else{
          put('#586f42',x,.092,z,dx*.64,.08,dz*.55,'ground');
          for(let j=-1;j<=1;j++)put(j?'#f0b869':'#d57050',x+j*dx*.19,.145,z,.032,.03,.033,'ground');
        }
      }
      continue;
    }
    put('#726e65',x,.051,z,dx,.012,dz);
    for(let f=0;f<height(i);f++){
      const code=stacks[i][f],y=base+H*f;
      const [color,surface]=walls[code];
      const faces=sides.filter(([neighbor])=>height(neighbor)<=f);
      // Interior modules are fully enclosed by the remaining shell.
      if(!faces.length&&f+1<height(i))continue;
      put(color,x,y+H*.5,z,dx,H,dz,surface);
      for(const [neighbor,nx,nz] of faces){
        const span=nx?dz:dx,depth=nx?dx:dz;
        const face=(c,u,v,out,a,b,t,mat,glow)=>put(c,
          x+nx*(depth*.5+out)+nz*u,y+v,z+nz*(depth*.5+out)-nx*u,
          nx?t:a,b,nx?a:t,mat,glow);
        const lobby=i===door&&!f&&nz===1;
        const balcony=code==='l'&&f>0&&neighbor<0;
        const shop=commercial&&!f&&neighbor<0;
        const glazed=shop||code==='v'||code==='l'||design.windows==='wide';
        face(trim,0,.012,.005,span,.022,.012);
        const count=Math.max(1,Math.round(span/.295));
        for(let j=0;j<count;j++){
          const bay=span/count,u=bay*(j+.5)-span*.5;
          if(lobby&&Math.abs(u)<.13)continue;
          const windowW=bay*(glazed?.89:.69),windowH=glazed?.163:.128;
          const projection=design.windows==='bay'&&!glazed&&neighbor<0?.029:0;
          face(rail,u,.121,.004+projection/2,windowW+.015,windowH+.014,.01+projection,'metal');
          face(palette.glass,u,.121,.012+projection,windowW,windowH,.01,'glass',shop?.86:windowGlow(f+i,j+nx+nz*2,variant));
          face(code==='w'?wood:steel,u,.121,.019+projection,.009,windowH,.009,'wood');
          if(design.windows==='grid'||code==='w')face(steel,u,.143,.019+projection,windowW,.011,.009,'wood');
          if(!glazed)face(trim,u,.047,.012+projection*.5,windowW+.031,.015,.036+projection);
        }
        if(code==='w')for(const sign of [-1,1])
          face(wood,span*.445*sign,.119,.018,.022,H-.018,.033,'wood');
        if(balcony){
          face(trim,0,.011,.047,span*.95,.021,.092);
          face(rail,0,.088,.084,span*.92,.011,.013,'metal');
          for(const sign of [-1,1]){
            face(rail,sign*span*.448,.054,.084,.012,.07,.012,'metal');
            face(rail,sign*span*.448,.088,.044,.012,.011,.082,'metal');
          }
          face('#975432',span*.18,.038,.064,span*.32,.037,.033,'roof');
          face('#67964b',span*.18,.061,.065,span*.35,.031,.04,'ground');
        }
        if(shop&&!lobby){
          face(steel,0,.209,.044,span*.97,.028,.085,'paint');
          for(let k=-1;k<=1;k++)face('#f5dec2',span*k*.27,.211,.048,span*.12,.029,.088);
        }
        if(lobby){
          const size=Math.min(.24,span*.63);
          face(steel,0,.10,.026,size+.028,.198,.026,'metal');
          face('#425d69',0,.095,.042,size,.18,.011,'glass',.62);
          face(trim,0,.095,.052,.011,.18,.009);
          face(steel,0,.21,.047,span*.92,.027,.092,'metal');
          face('#ffcf89',0,.194,.077,span*.72,.009,.014,'lamp');
          face('#c6beac',0,.01,.063,span*.84,.021,.066);
        }
      }
    }
    const y=base+height(i)*H,cap=caps[i],unit=Math.min(dx,dz);
    put(palette.roof,x,y+.011,z,dx,.022,dz,'roof');
    if(cap==='p'){
      const rise=unit*.51;
      for(let k=0;k<5;k++)put(k%2?palette.roof:steel,x,y+.022+rise*(k+.5)/5,z,dx*.994,rise/5,dz*(1-k*.205),'roof');
      put(trim,x,y+.031+rise,z,dx*.995,.018,dz*.08);
      continue;
    }
    for(const [n,nx,nz] of sides)if(height(n)<height(i)){
      put(trim,x+nx*(dx*.5-.009),y+.045,z+nz*(dz*.5-.009),nx?.018:dx,.052,nz?.018:dz);
    }
    if(cap==='g'){
      put('#68844b',x,y+.035,z,dx*.84,.026,dz*.84,'ground');
      tree(group,x-dx*.115,z-dz*.084,unit*1.12,variant+i,y+.047);
      put('#678643',x+dx*.245,y+.073,z+dz*.255,dx*.24,.053,dz*.21,'ground');
    }else if(cap==='t'){
      put(wood,x,y+.031,z,dx*.85,.018,dz*.85,'wood');
      for(const u of [-1,1])for(const v of [-1,1])put(rail,x+dx*.32*u,y+.121,z+dz*.32*v,.016,.17,.016,'metal');
      for(const v of [-1,1])put(rail,x,y+.203,z+dz*.32*v,dx*.79,.015,.019,'metal');
      for(const u of [-1,1])put('#ffcf89',x+u*dx*.225,y+.187,z+dz*.32,.032,.023,.031,'lamp');
      for(let k=-2;k<=2;k++)put(wood,x+k*dx*.163,y+.217,z,dx*.096,.017,dz*.83,'wood');
    }else if(cap==='s'){
      for(const k of [-1,1]){
        put(steel,x+dx*.19*k,y+.049,z,dx*.12,.058,dz*.16,'metal');
        put('#214264',x+dx*.19*k,y+.077,z,dx*.35,.016,dz*.67,'glass');
        for(const v of [-1,0,1])put('#789cac',x+dx*.19*k,y+.087,z+dz*.19*v,dx*.35,.004,.007,'metal');
      }
    }else if(i%3===0){
      put('#959a96',x,y+.065,z,unit*.47,.085,unit*.405,'metal');
      for(let k=-1;k<=1;k++)put(rail,x+k*unit*.12,y+.111,z,unit*.065,.009,unit*.31,'metal');
    }
  }
}
