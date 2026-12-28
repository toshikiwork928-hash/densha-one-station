// Independent landmarks for testing the *rendered* access routes. These probes
// never enter the game's navigation graph. Positions are in the station frame.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import plans from '../../src/world/field/station-pilot.json';

type Point = [number,number,number]; // X, Z, elevation above the street
type Probe = {label:string; body:THREE.Box3; sole:THREE.Ray; supported:boolean};

export function accessProbes(station:keyof typeof plans) {
  const points:Probe[]=[];
  const down=new THREE.Vector3(0,-1,0);
  function point(label:string, [x,z,h]:Point, dx=.236,dz=.236) {
    const y=h+plans[station].ground;
    const sole=new THREE.Ray(new THREE.Vector3(x,y+.065,z),down);
    const body=new THREE.Box3(new THREE.Vector3(x-dx,y+.08,z-dz),new THREE.Vector3(x+dx,y+2.05,z+dz));
    points.push({label:label+' '+[x,z,h].map(v=>v.toFixed(2)).join('/'),sole,body,supported:false});
  }
  function section(label:string, a:Point, b:Point, steps=0) {
    const count=steps||Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.31);
    for(let i=0;i<(steps?count:count+1);i++){
      const f=steps?(i+.5)/count:i/count;
      const x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;
      const h=a[2]+(b[2]-a[2])*(steps?(i+1)/count:f);
      // A step probe covers the tread centre transversely, not the next riser.
      point(label,[x,z,h],steps&&a[0]!==b[0] ? .072 : .236,steps&&a[1]!==b[1] ? .072 : .236);
    }
  }
  if(station==='七道'){
    // Readers face the approach from the west. Both stair landings lead to
    // the middle of the island, through independent slots in slab and soffit.
    for(const z of [.5585,1.6675,2.765,3.7295])section('gate',[-19.16,z,.14],[-12.35,z,.14]);
    section('lift',[-11.92,0,.14],[-1.282,0,.14]);
    for(const d of [-1,1]){
      section('west stairs',[-10.78,d*2.003,.14],[-2.47,d*2.003,5.55],31);
      // Turn once clear of the lower flight's end post, then sample three
      // transverse lanes spanning the clear opening alongside the shaft.
      section('turn',[-2.47,d*2.003,5.55],[-2.08,d*1.496,5.55]);
      for(const z of [1.235,1.496,1.73])
        section('landing',[-2.08,d*z,5.55],[0,d*z,5.55]);
    }
    section('stairs',[0,2.125,5.55],[0,9.38,10.51],28);
    section('escalator',[0,-2.02,5.55],[0,-9.1,10.51],27);
    for(const d of [-1,1])section('top landing',[-1.3,d*10,10.51],[1.3,d*10,10.51]);
  }else{
    for(const d of [-1,1]){
      section('stairs',[d*9.602,91.71,.15],[d*9.602,89.42,1.51],8);
      section('ramp',[d*11.579,76.4,1.51],[d*11.579,92.87,.15]);
      section('stair landing',[d*7.577,87.414,1.51],[d*9.602,87.414,1.51]);
      section('ramp landing',[d*7.577,74.811,1.51],[d*11.579,74.811,1.51]);
      section('lower landing',[d*9.635,92.136,.15],[d*9.635,98.57,.15]);
      section('lower turn',[d*9.64,93.52,.15],[d*11.574,93.52,.15]);
    }
    for(const x of [9.6115,10.648,-11.1085,-10.0245])section('gate',[x,98.83,.15],[x,103.46,.15]);
    section('east entrance',[11.17,103.397,.15],[11.17,105.88,.123]);
    section('west hall',[-10.0245,102.362,.15],[-18.456,102.362,.128]);
    section('west entrance',[-15,102.361,.15],[-15,105.45,.123]);
  }
  const hits=new Set<string>();
  const tmp=new THREE.Box3(),contact=new THREE.Vector3();
  // Keep the probe local. Most triangles belong to the long platform canopies.
  const target=new THREE.Box3();
  for(const p of points)target.union(p.body);
  target.min.y-=.21;
  function triangle(t:THREE.Triangle,mesh:string) {
    tmp.setFromPoints([t.a,t.b,t.c]);
    if(!target.intersectsBox(tmp))return;
    for(const p of points){
      if(p.body.intersectsBox(tmp)&&p.body.intersectsTriangle(t))hits.add(p.label+' obstructed by '+mesh);
      if(p.supported || p.sole.origin.y+.001<tmp.min.y || p.sole.origin.y-.118>tmp.max.y)continue;
      if(!p.sole.intersectTriangle(t.a,t.b,t.c,false,contact))continue;
      if(p.sole.origin.y-contact.y<.118)p.supported=true;
    }
  }
  function finish() {
    for(const p of points)if(!p.supported)hits.add(p.label+' unsupported');
    assert(!hits.size,station+' '+[...hits].slice(0,12).join(', '));
    return points.length;
  }
  return {triangle,finish};
}
