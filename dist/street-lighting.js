import {entrance} from './assembly.js?v=20261215-street3';
import {facing} from './streets.js?v=20261215-street3';
import * as THREE from './vendor/three.module.js';

// Cache diffuse irradiance from the whole street network in a ground-plane
// texture. Pixel cost is one lookup, independent of the number of luminaires.
export function createStreetLighting(size){
  const scale=12,n=size*scale,bytes=new Uint8Array(n*n*4);
  const map=new THREE.DataTexture(bytes,n,n);
  map.magFilter=map.minFilter=THREE.LinearFilter;
  const night={value:0};
  function add(x,z,height,power){
    const radius=height*3;
    for(let j=Math.max(0,Math.floor((z+.5-radius)*scale));j<Math.min(n,(z+.5+radius)*scale);j++)
      for(let i=Math.max(0,Math.floor((x+.5-radius)*scale));i<Math.min(n,(x+.5+radius)*scale);i++){
        const r2=((i+.5)/scale-.5-x)**2+((j+.5)/scale-.5-z)**2;
        if(r2>=radius*radius)continue;
        const value=power*Math.pow(1+r2/(height*height),-1.5)*(1-r2/(radius*radius))**2;
        const p=(j*n+i)*4;
        bytes[p]=Math.min(255,bytes[p]+Math.round(value*255));
      }
  }
  return {
    map,night,size,
    rebuild(lamps,buildings,city){
      bytes.fill(0);
      for(const l of lamps)add(l.x,l.z,.59,.78);
      for(const c of buildings)if(c.connected&&(c.type==='commercial'||c.type==='residential')){
        const d=c.design,odd=d?.rotation%2,w=(odd?d.depth:d?.width)||1,h=(odd?d.width:d?.depth)||1;
        const commercial=c.type==='commercial';
        for(let i=0;i<w;i++)for(let j=0;j<h;j++)add(c.x+i,c.z+j,commercial?.64:.53,commercial?.46:.18);
        // Project a small pool onto the pavement in front of the actual
        // entrance. Rotate local +Z just like the model in the city batch.
        const turn=d?.rotation??(city?facing(city,c):0);
        const fx=[0,1,0,-1][turn],fz=[1,0,-1,0][turn];
        const offset=d?.plan?(entrance(d.plan)%3-1)*.268*d.width:0;
        const front=(d?.depth||1)/2+.04;
        add(c.x+(w-1)/2+fx*front+fz*offset,c.z+(h-1)/2+fz*front-fx*offset,.285,commercial?.58:.25);
      }
      map.needsUpdate=true;
    }
  };
}
