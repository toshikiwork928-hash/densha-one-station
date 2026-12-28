// These station-space survey probes are independent of the placement manifest.
// Each represents a 472 mm wide body plus a downward sole ray. Use the tread
// centre lengthwise as in the pilot. Keep the same 2.05 m height envelope.
import assert from 'node:assert/strict';
import * as THREE from 'three';
type Point=[number,number,number]; // X, Z, height
type Probe={label:string;body:THREE.Box3;sole:THREE.Ray;supported:boolean};
type Trace=(id:string,path:Point[],steps:number)=>void;
export function accessProbes(station:string,trace?:Trace) {
  const probes:Probe[]=[],segments=new Set<string>(),down=new THREE.Vector3(0,-1,0);
  function point(id:string,x:number,z:number,h:number,dx=.236,dz=.236) {
    segments.add(id);
    const label=id+' '+[x,z,h].map(a=>a.toFixed(3)).join('/');
    const body=new THREE.Box3(new THREE.Vector3(x-dx,h+.08,z-dz),new THREE.Vector3(x+dx,h+2.05,z+dz));
    probes.push({label,body,sole:new THREE.Ray(new THREE.Vector3(x,h+.065,z),down),supported:false});
  }
  function walk(id:string,...path:Point[]) {
    trace?.(id,path,0);
    for(let i=1;i<path.length;i++){
      const [x,z,h]=path[i-1],[u,v,y]=path[i];
      const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.19));
      for(let k=i===1?0:1;k<=n;k++)point(id,x+(u-x)*k/n,z+(v-z)*k/n,h+(y-h)*k/n);
    }
  }
  // Keep clearance tests on each tread's centre. Check the faces beside every
  // joint separately. An unsupported edge or a gap across a riser can hide
  // between two body samples. Rays originate 20 mm outside the intended face.
  type Edge={label:string;ray:THREE.Ray;error:number};
  const joints:Edge[]=[],byZ=new Map<number,Edge[]>();
  let steps=0;
  function edge(label:string,x:number,z:number,h:number,dx=0,dy=-1,dz=0) {
    const dir=new THREE.Vector3(dx,dy,dz);
    const ray=new THREE.Ray(new THREE.Vector3(x,h,z).addScaledVector(dir,-.02),dir);
    const probe={label:label+' '+[x,z,h].map(a=>a.toFixed(4)).join('/'),ray,error:Infinity};
    joints.push(probe);
    // Index the target, not the origin. Each triangle is visited once per bin.
    const key=Math.floor(z);
    if(!byZ.has(key))byZ.set(key,[]);
    byZ.get(key)!.push(probe);
  }
  function flight(id:string,[x,z,h]:Point,[u,v,y]:Point,n:number) {
    trace?.(id,[[x,z,h],[u,v,y]],n);
    steps+=n;
    const dx=Math.sign(u-x),dz=Math.sign(v-z),rise=(y-h)/n;
    for(const off of [-.174,0,.174]){
      const X=x+off*dz,Z=z-off*dx;
      edge(id+' lower',X-dx*.004,Z-dz*.004,h);
      edge(id+' upper',u+off*dz+dx*.004,v-off*dx+dz*.004,y);
      for(let j=0;j<n;j++){
        const a=X+j*(u-x)/n,b=Z+j*(v-z)/n;
        edge(id+' riser',a,b,h+rise*(j+.5),dx,0,dz);
        edge(id+' toe',a+.004*dx,b+.004*dz,h+rise*(j+1));
        edge(id+' heel',a+(u-x)/n-.004*dx,b+(v-z)/n-.004*dz,h+rise*(j+1));
      }
    }
    for(let i=0;i<n;i++){
      const f=(i+.5)/n;
      point(id,x+(u-x)*f,z+(v-z)*f,h+(y-h)*(i+1)/n,x===u?.236:.072,z===v?.236:.072);
    }
  }
  // A clear gate centreline cannot detect a ticket machine obstructing a turn.
  // Walk across the entire row on both sides, then through each opening.
  function gates(track:number,turned:boolean,start:number,end:number,h:number,centres:number[]) {
    const at=(q:number,t:number):Point=>turned?[t,q,h]:[q,t,h];
    for(const t of [start,end])
      walk((t===start?'inside ':'outside ')+track,...centres.map(q=>at(q,t)));
    for(const q of centres)walk('gate '+track,at(q,start),at(q,end));
  }
  const p=1.51;
  if(station==='忠岡'){
    const h=.243;
    for(const s of [-1,1]){
      for(const dx of [-.226,.226]){
        const x=s*11.79+dx;
        walk('ramp '+s,[s*6.76,73.419,p],[x,73.419,p],[x,75.12,p],[x,83.955,.8765],
          [x,85.715,.8765],[x,94.55,h],[x,96.16,h],[s*10.459,96.16,h]);
      }
      walk('stair entry '+s,[s*6.676,90.32,p],[s*9.64,90.32,p],[s*9.64,91.876,p]);
      flight('stairs '+s,[s*9.64,94.55,h],[s*9.64,92.1,p],7);
      walk('bottom '+s,[s*9.64,94.851,h],[s*9.64,96.16,h],[s*10.459,96.16,h]);
      const z=s>0?-6:10;
      walk('waiting '+s,[s*6.765,z,p],[s*10.45,z,p]);
    }
    walk('hall 1',[10.459,96.16,h],[10.459,108.28,h],[11.575,108.416,h]);
    gates(1,true,11.575,13.953,h,[107.351,108.416,109.425]);
    walk('street 1',[13.789,108.416,h],[16.167,108.416,h],[18.742,108.416,.083],[19.835,108.416,.083],[19.835,118.31,.083],[10.45,118.31,.083],[10.45,135.873,.079]);
    walk('hall 2',[-10.459,96.16,h],[-10.459,108.789,h]);
    walk('display',[-10.459,102.449,h],[-9.816,102.449,h]);
    walk('wc',[-10.459,97.948,h],[-12.989,97.948,h]);
    gates(2,false,108.789,111.183,h,[-11.532,-10.512,-9.584]);
    walk('street 2',[-10.512,111.183,h],[-9.932,111.382,h],[-9.932,111.65,h],
      [-9.932,114.698,.062],[-9.932,117.105,.062],[-9.932,135.894,.08]);
    flight('front step 2',[-11.49,112.127,.062],[-11.49,111.65,h],1);
    walk('step to gate 2',[-10.512,111.183,h],[-11.49,111.183,h],[-11.49,111.57,h]);
    walk('ticket 2',[-11.49,111.475,h],[-14.031,111.475,h]);
    walk('step to street 2',[-11.49,112.406,.062],[-11.49,115.273,.062],[-9.932,115.273,.062]);
  }else if(station==='和泉大宮'){
    const a=.81,b=1.01;
    for(const x of [10.445,10.905])walk('ramp 1',[6.886,85.601,p],[x,85.601,p],
      [x,87.13,p],[x,99.13,a],[x,106.689,a]);
    gates(1,false,106.689,109.433,a,[10.046,11.058,12.189]);
    walk('street 1',[12.189,109.293,a],[12.189,112.459,a],[12.189,117.551,.51],[12.189,125.773,.085],[12.189,131.114,.083]);
    for(const x of [-10.516,-10.101])walk('ramp 2',[-6.686,79.038,p],[x,79.038,p],
      [x,81.11,p],[x,85.884,1.26],[x,87.72,1.26],[x,92.494,b],[x,94.141,b],[-10.842,94.14,b]);
    walk('stair entry 2',[-6.753,97.45,p],[-8.421,97.45,p]);
    flight('stairs 2',[-9.635,97.45,b],[-8.6,97.45,p],3);
    walk('landing 2',[-9.951,97.45,b],[-10.842,97.45,b]);
    walk('hall 2',[-10.842,94.14,b],[-10.842,102.43,b],[-15.425,102.43,b],[-15.425,107.201,b]);
    walk('wc 2',[-15.425,102.43,b],[-17.09,102.43,b]);
    gates(2,false,107.201,109.713,b,[-16.382,-15.453,-14.329]);
    walk('court 2',[-15.453,109.713,b],[-15.453,113.394,b],[-10.548,113.394,b]);
    walk('street 2',[-10.548,113.394,b],[-10.548,114.16,b],[-10.548,119.09,.71],
      [-10.548,119.247,.71],[-10.548,125.67,.095]);
    flight('outer stair 2',[-15.453,114.903,.71],[-15.453,114.16,b],2);
    walk('step to court 2',[-15.453,113.394,b],[-15.453,114.085,b]);
    walk('taxi',[-15.453,115.182,.71],[-15.453,115.27,.71],[-17.986,115.27,.71],[-17.986,119.202,.71]);
  }else{
    walk('north street',[-22.41,-88.058,.087],[-18.954,-77.236,.061],[-18.954,-77.044,.061],[-15.88,-77.044,.066],[-15.88,-76.09,.09],[-15.88,-67.615,.659],[-15.88,-65.417,.659]);
    walk('south street',[-28.3,-59.862,.088],[-21.622,-59.392,.064],[-21.622,-53.379,.061],[-18.95,-53.379,.061],[-15.88,-53.379,.066],[-15.88,-54.349,.088],[-15.88,-63.072,.659],[-15.88,-65.417,.659]);
    walk('south tie',[-29.174,-29.388,.088],[-23.61,-38.393,.077],[-20.568,-43.848,.066],
      [-19.134,-48.215,.062],[-18.95,-52.88,.061],[-18.95,-53.379,.061]);
    walk('porch',[-15.88,-65.417,.659],[-15.209,-65.417,.659]);
    flight('entrance',[-14.942,-65.417,.659],[-13.292,-65.417,p],5);
    gates(2,true,-7.37,-13.206,p,[-65.979,-64.828]);
    walk('platform 2',[-7.37,-65.979,p],[-7.37,-72.31,p]);
    const road=(x:number)=>.085+.275*(8.5-x)/3.9;
    for(const s of [-1,1]){
      const x=s*7.379;
      flight('crossing stairs '+s,[x,-75.104,.17],[x,-72.5,p],8);
      walk('lower landing '+s,[x,-75.402,.17],[x,-77,road(7.379)],[x,-78.506,road(7.379)]);
      walk('crossing approach '+s,[x,-78.506,road(7.379)],[s*4.6,-78.506,.36]);
    }
    walk('track crossing',[-4.6,-78.506,.36],[4.6,-78.506,.36]);
    walk('wc',[-7.379,-78.506,road(7.379)],[-8.5,-78.506,.085],[-10.85,-78.506,.085],[-10.85,-75.26,.085]);
    walk('platform 1',[7.379,-72.27,p],[7.379,-70.267,p],[5.719,-70.267,p],
      [5.719,-63.66,p],[7.259,-63.66,p]);
  }
  const hits=new Set<string>(), cell=new Map<number,Probe[]>();
  const sample=new THREE.Box3(),contact=new THREE.Vector3(),region=new THREE.Box3();
  for(const probe of probes) {
    region.union(probe.body);
    for(let i=Math.floor(probe.body.min.z);i<=Math.floor(probe.body.max.z);i++) {
      if(!cell.has(i))cell.set(i,[]);
      cell.get(i)!.push(probe);
    }
  }
  region.min.y-=.215;
  function triangle(t:THREE.Triangle,mesh:string) {
    sample.setFromPoints([t.a,t.b,t.c]);
    if(!region.intersectsBox(sample))return;
    for(let i=Math.floor(sample.min.z-.0005);i<=Math.floor(sample.max.z+.0005);i++)for(const joint of byZ.get(i)??[]){
      if(!joint.ray.intersectsBox(sample)||!joint.ray.intersectTriangle(t.a,t.b,t.c,false,contact))continue;
      joint.error=Math.min(joint.error,Math.abs(joint.ray.origin.distanceTo(contact)-.02));
    }
    for(let i=Math.floor(sample.min.z);i<=Math.floor(sample.max.z);i++)for(const probe of cell.get(i)??[]){
      const {label,body,sole}=probe;
      if(body.intersectsBox(sample)&&body.intersectsTriangle(t))hits.add(label+' blocked by '+mesh);
      if(probe.supported||sole.origin.y+.001<sample.min.y||sole.origin.y-.118>sample.max.y)continue;
      if(sole.intersectTriangle(t.a,t.b,t.c,false,contact)&&sole.origin.y-contact.y<.118)probe.supported=true;
    }
  }
  function finish() {
    for(const p of probes)if(!p.supported)hits.add(p.label+' unsupported');
    for(const p of joints)if(p.error>.0005)hits.add(p.label+' surface delta mm '+1000*p.error);
    assert(!hits.size,station+' '+hits.size+' '+[...hits].slice(0,20).join(', '));
    return {segments:segments.size,samples:probes.length,steps,edgeRays:joints.length,
      worstEdgeMM:+(Math.max(...joints.map(p=>p.error))*1000).toFixed(3)};
  }
  return {triangle,finish};
}
