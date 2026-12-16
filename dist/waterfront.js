// Place revetments on the dry side of the river only. Keep bridge entrances open.
export function banks(city,group,box){
  for(const c of city.cells){
    if(c.terrain!=='land'||c.type==='road')continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(city.cell(c.x+dx,c.z+dz)?.terrain!=='water')continue;
      const put=(color,u,y,v,w,h,d)=>box(group,color,c.x+dx*v+dz*u,y,c.z+dz*v-dx*u,dx?d:w,h,dx?w:d);
      put('#69777b',0,-.077,.495,.998,.148,.024);
      for(let i=0;i<5;i++)put((i+c.x+c.z)%3?'#c0bbaa':'#a8aa9e',(i-2)*.2,.003,.482,.197,.032,.05);
      if(!c.type){
        for(const u of [-.36,.36]){
          put('#566267',u,.043,.476,.036,.086,.04);
          put('#daa878',u,.089,.476,.044,.015,.044);
        }
        put('#82664b',0,.071,.476,.72,.016,.016);
      }
    }
  }
}
