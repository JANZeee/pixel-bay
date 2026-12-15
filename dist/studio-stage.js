import * as THREE from './vendor/three.module.js';

// A separate WebGL context cannot sample the city's PMREM render targets.
// Use a studio key, a sky dome and a narrow back light. Only luminous panes
// and fixtures need private materials for a time of day independent of the city.
export class StudioStage {
  constructor(el){
    this.el=el;
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();
    this.camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,40);
    this.hemi=new THREE.HemisphereLight('#ecf4ff','#e6ceaa',1.55);
    this.key=new THREE.DirectionalLight('#ffebc7',3.5);
    this.key.position.set(-3,5,4);
    this.key.castShadow=true;
    this.key.shadow.mapSize.set(1024,1024);
    this.key.shadow.bias=-.00012;
    this.key.shadow.normalBias=.003;
    this.rim=new THREE.DirectionalLight('#ccecff',1.2);
    this.rim.position.set(2,3,-5);
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.ShadowMaterial({opacity:.16,color:'#253537'}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=-.002;
    shadow.receiveShadow=true;
    this.scene.add(this.hemi,this.key,this.rim,shadow);
    this.privateLights=new Map();
    this.yaw=.65;this.tilt=.49;
    el.append(this.renderer.domElement);
    el.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      el.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.yaw,tilt:this.tilt};
    };
    el.onpointermove=e=>{
      const p=this.drag;
      if(!p||p.id!==e.pointerId)return;
      this.yaw=p.yaw-(e.clientX-p.x)*.013;
      this.tilt=THREE.MathUtils.clamp(p.tilt+(e.clientY-p.y)*.009,.08,1.38);
      this.frame();
    };
    el.onlostpointercapture=()=>this.drag=null;
    el.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home'){this.yaw=.65;this.tilt=.49;}
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight')this.yaw+=e.key==='ArrowLeft'?-.25:.25;
      else this.tilt=THREE.MathUtils.clamp(this.tilt+(e.key==='ArrowUp'?.12:-.12),.08,1.38);
      this.frame();
    };
  }
  replace(model){
    if(this.model){
      this.scene.remove(this.model);
      this.model.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
      this.privateLights.forEach(m=>m.dispose());
      this.privateLights.clear();
    }
    this.model=model;
    model.traverse(o=>{
      const mat=o.material;
      if(!mat?.userData.nightEmissive)return;
      if(!this.privateLights.has(mat)){
        const own=mat.clone();
        own.onBeforeCompile=mat.onBeforeCompile;
        own.customProgramCacheKey=mat.customProgramCacheKey;
        this.privateLights.set(mat,own);
      }
      o.material=this.privateLights.get(mat);
    });
    this.scene.add(model);
    this.bounds=new THREE.Box3().setFromObject(model);
    this.center=this.bounds.getCenter(new THREE.Vector3());
    const r=this.bounds.getSize(new THREE.Vector3()).length()*.54;
    this.key.target.position.copy(this.center);
    this.scene.add(this.key.target);
    Object.assign(this.key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:18});
    this.key.shadow.camera.updateProjectionMatrix();
    this.light(this.night||false);
  }
  light(night){
    this.night=night;
    this.el.parentNode.classList.toggle('dusk',night);
    this.key.color.set(night?'#97bbff':'#ffe5c4');this.key.intensity=night?.95:3.6;
    this.hemi.color.set(night?'#87afff':'#e3f3ff');this.hemi.intensity=night?.65:1.45;
    this.hemi.groundColor.set(night?'#46558c':'#eedbc4');
    this.rim.intensity=night?.66:1.1;
    for(const m of this.privateLights.values())m.emissiveIntensity=m.userData.baseEmissive+(night?m.userData.nightEmissive:0);
    this.frame();
  }
  frame(){
    if(!this.model||!this.el.clientWidth||!this.el.clientHeight)return;
    const w=this.el.clientWidth,h=this.el.clientHeight,c=this.camera;
    if(w!==this.w||h!==this.h){this.renderer.setSize(w,h,false);this.w=w;this.h=h;}
    const y=this.yaw,t=this.tilt;
    c.position.set(Math.sin(y)*Math.cos(t),Math.sin(t),Math.cos(y)*Math.cos(t)).multiplyScalar(10).add(this.center);
    c.lookAt(this.center);c.updateMatrixWorld();
    const view=this.bounds.clone().applyMatrix4(c.matrixWorldInverse).getSize(new THREE.Vector3());
    const half=Math.max(view.y,view.x*h/w)*.546;
    c.top=half;c.bottom=-half;c.right=half*w/h;c.left=-c.right;c.updateProjectionMatrix();
    this.renderer.render(this.scene,c);
  }
}
