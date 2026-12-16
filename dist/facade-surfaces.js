import * as THREE from './vendor/three.module.js';

// One seamless half-tile per texture. Mipmaps preserve the average pigment
// in the aerial view, nearest magnification retains the individual pixels.
const maps = new Map();
function tile(kind) {
  if (maps.has(kind)) return maps.get(kind);
  const n=128, data=new Uint8Array(n*n*4);
  const hash=(x,y)=>((Math.imul(x+3,374761393)^Math.imul(y+7,668265263))>>>8)%101/100;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const h=kind==='brick'?8:kind==='timber'?16:32;
    const w=kind==='brick'?32:kind==='timber'?128:64;
    const row=Math.floor(y/h), u=(x+(row%2)*w/2)%n, col=Math.floor(u/w);
    const seam=y%h===0||(kind!=='timber'&&u%w===0);
    const grain=hash(x>>1,y>>1), shade=hash(col,row);
    let v=.61+.34*shade+.05*grain;
    if(kind==='timber')v=.66+.22*shade+.12*hash(u>>4,y);
    if(kind==='plaster')v=.92+.08*grain;
    else if(seam)v=kind==='brick'?1:.32;
    else if(y%h===1)v*=.74;
    const tint=kind==='brick'?[1,.54+shade*.14,.39+shade*.14]:kind==='timber'?[1,.80,.59]:[1,1,1];
    const i=(y*n+x)*4;
    for(let c=0;c<3;c++)data[i+c]=Math.round(255*v*(seam&&kind==='brick'?1:tint[c]));
    data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,n,n);
  texture.name='cladding-'+kind;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.NearestFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  maps.set(kind,texture);
  return texture;
}

export function clad(material,kind){
  material.map=tile(kind);
  material.bumpMap=material.map;
  material.bumpScale=.002;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      mat4 block=modelMatrix;
      #ifdef USE_INSTANCING
        block=block*instanceMatrix;
      #endif
      vec3 extent=vec3(length(block[0].xyz),length(block[1].xyz),length(block[2].xyz));
      vec2 wallSize=abs(normal.x)>.5?extent.zy:abs(normal.y)>.5?extent.xz:extent.xy;
      vMapUv=uv*wallSize*2.0;
      vBumpMapUv=vMapUv;`);
  };
  material.customProgramCacheKey=()=>'voxel-cladding-v1';
}

// Stable per-pane shading. Fade mullions below a pixel instead of letting
// high frequency frames sparkle as the camera moves.
export function glaze(material){
  material.onBeforeCompile=shader=>{
    const pane='varying vec2 vPane; varying float vShade;\n';
    shader.vertexShader=pane+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vPane=uv;
      vec3 anchor=modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        anchor=(modelMatrix*instanceMatrix[3]).xyz;
      #endif
      vec3 seed=fract(anchor*vec3(3.731,5.019,7.127));
      vShade=fract(dot(seed,seed.yzx+vec3(2.3,4.1,6.7)));`);
    shader.fragmentShader=pane+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 edge=min(vPane,1.0-vPane);
      float detail=1.0-smoothstep(.06,.32,max(fwidth(vPane.x),fwidth(vPane.y)));
      float frame=mix(1.,smoothstep(.028,.066,min(edge.x,edge.y)),detail);
      float drop=.55+.44*vShade;
      float blind=1.-smoothstep(drop-.02,drop,vPane.y);
      float stripe=vPane.y-vPane.x*.23;
      float reflection=mix(.5,smoothstep(.31,.41,stripe),detail);
      vec3 tone=mix(vec3(.78,.91,1.04),vec3(1.12,1.02,.9),vShade);
      diffuseColor.rgb*=tone*(.88+.22*vShade);
      diffuseColor.rgb+=vec3(.022,.041,.06)*detail*frame*(1.-smoothstep(.01,.055,abs(stripe-.52)));
      diffuseColor.rgb*=mix(vec3(.16),mix(vec3(.28,.38,.45),vec3(.66,.89,1.04),reflection),frame);
      diffuseColor.rgb*=mix(1.,.62+.38*blind,detail);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance*=frame*(.72+.42*vShade)*mix(1.,(.28+.72*blind)*(.68+.32*vPane.y),detail);`);
  };
  material.customProgramCacheKey=()=>'voxel-glass-v2';
}
