import * as THREE from './vendor/three.module.js';
import {COLORS} from './transit.js?v=20261215-street3';

// Rebuild only when a route changes. Markers are map symbols, outside the picking layer.
export class TransitView {
  constructor(scene) {
    this.group=new THREE.Group();
    scene.add(this.group);
    this.materials=COLORS.map(color=>new THREE.MeshBasicMaterial({color}));
    this.white=new THREE.MeshBasicMaterial({color:0xfffdf4});
    this.disk=new THREE.CylinderGeometry(.135,.135,.02,16);
    this.bar=new THREE.BoxGeometry(1,1,1);
  }
  update(city) {
    const lines=city.transit.lines.filter(l=>l.status==='running');
    const key=JSON.stringify(lines.map(l=>[l.slot,l.path,l.stops,l.path.map(id=>city.cells[id].terrain)]));
    if (key===this.key) return;
    this.key=key;
    this.group.children.forEach(mesh=>mesh.dispose());
    this.group.clear();
    for (const l of lines) {
      const mat=this.materials[l.slot];
      const height=c=>(c.terrain==='water'?.13:.09)+.004*l.slot;
      const strips=new THREE.InstancedMesh(this.bar,mat,l.path.length-1);
      const disks=new THREE.InstancedMesh(this.disk,mat,l.stops.length);
      const centers=new THREE.InstancedMesh(this.disk,this.white,l.stops.length);
      this.group.add(strips,disks,centers);
      const strip=new THREE.Object3D(), stop=new THREE.Object3D(), center=new THREE.Object3D();
      for (let i=1;i<l.path.length;i++) {
        const a=city.cells[l.path[i-1]],b=city.cells[l.path[i]];
        strip.position.set((a.x+b.x)/2,Math.max(height(a),height(b)),(a.z+b.z)/2);
        strip.scale.set(a.x===b.x?.064:1.055,.008,a.z===b.z?.064:1.055);
        strip.updateMatrix(); strips.setMatrixAt(i-1,strip.matrix);
      }
      for (const [i,id] of l.stops.entries()) {
        const c=city.cells[id];
        stop.position.set(c.x,height(c)+.012,c.z);
        center.position.copy(stop.position);center.position.y+=.012;center.scale.set(.6,.55,.6);
        stop.updateMatrix(); center.updateMatrix();
        disks.setMatrixAt(i,stop.matrix); centers.setMatrixAt(i,center.matrix);
      }
    }
  }
}
