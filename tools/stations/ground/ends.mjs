// Independent samples of all twelve platform ends in both delivered GLBs.
// The platform-side return at Kyoshi has to leave the crossing stairs open.
// The full rolling-stock and boarding envelopes are checked by ground/check.mjs.
import assert from 'node:assert/strict';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {triangles} from './shell.mjs';

const platform=1.51;
let checked=0,blocked=0,open=0;
const result=[];
for(const [station,distance] of [['忠岡',109.86],['和泉大宮',109.868],['孝子',72.367]])for(const low of [false,true]){
  const ends=[];
  for(const side of [1,-1])for(const dir of [-1,1]){
    const stair=station==='孝子'&&dir===-1;
    const q=stair?-72.366:dir*distance;
    const targets=[];
    function test(kind,x,height,required){
      const from=new Vector3(side*x,q-dir*.19,platform+height);
      targets.push({kind,x,height,required,ray:new Ray(from,new Vector3(0,dir,0)),hit:Infinity});
    }
    for(const h of [.218,.618,1.187]){
      const railing=stair?[5.864,6.002,6.176,8.503]:[5.863,6.254,6.939,7.422,7.94,8.383];
      for(const x of railing)test('rail',x,h,true);
      for(const x of [4.11,4.83,5.473])test('boarding side',x,h,false);
    }
    if(stair)for(const h of [.107,.618,1.187,1.793,2.032])
      for(const x of [6.628,7.005,7.379,7.753,8.130])test('stair',x,h,false);
    ends.push({q,side,dir,targets});
  }
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3();
  triangles(station,points=>{
    a.fromArray(points[0]);b.fromArray(points[1]);c.fromArray(points[2]);
    const lo=Math.min(a.y,b.y,c.y),hi=Math.max(a.y,b.y,c.y);
    if(hi<distance-.24&&lo> -distance+.24)return;
    for(const {q,targets} of ends){
      if(hi<q-.19||lo>q+.19)continue;
      for(const test of targets)if(test.ray.intersectTriangle(a,b,c,false,hit))
        test.hit=Math.min(test.hit,hit.distanceTo(test.ray.origin));
    }
  },low);
  for(const {side,dir,targets} of ends){
    let rails=0,clear=0;
    for(const {kind,x,height,required,hit} of targets){
      const ok=required?hit>=.112&&hit<=.215:hit>.38;
      assert(ok,[station,low,side,dir,kind,x,height,hit].join(' '));
      if(required)rails++;else clear++;
    }
    result.push({station,low,track:side>0?1:2,dir,rails,clear});
    checked++;blocked+=rails;open+=clear;
  }
}
// Follow three lines along each branch of the tactile paving, including
// both junctions. The shared platform strip is at X=-4.30, width .30 m.
// At either end we stop just inside the station-specific geometry.
function checkGuide(low){
  const probes=[];
  for(const offset of [-.13,0,.13]){
    function branch(start,end){
      const steps=Math.ceil(start.distanceTo(end)/.025);
      for(let i=0;i<=steps;i++){
        const origin=start.clone().lerp(end,i/steps);
        probes.push({ray:new Ray(origin,new Vector3(0,0,-1)),hit:Infinity});
      }
    }
    branch(new Vector3(-13.259,-65.966+offset,1.54),new Vector3(-4.4505,-65.966+offset,1.54));
    branch(new Vector3(-6.712+offset,-65.966,1.54),new Vector3(-6.712+offset,-71.812,1.54));
  }
  // A shelf ends next to the cabinet. A separate blue box is fixed to
  // the wall in the detailed model. Probe both sides of the two gaps.
  const seams=[];
  function seam(origin,axis){
    const pair=[-1,1].map(d=>({ray:new Ray(origin,axis.clone().multiplyScalar(d)),hit:Infinity}));
    seams.push(...pair);
    return ()=>Math.round((pair[0].hit+pair[1].hit)*1e3);
  }
  const shelf=seam(new Vector3(-9.126,-64.051,2.554),new Vector3(1,0,0));
  const cabinet=seam(new Vector3(-8.865,-63.8525,2.819),new Vector3(0,1,0));
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),point=new Vector3();
  triangles('孝子',(points,name)=>{
    a.fromArray(points[0]);b.fromArray(points[1]);c.fromArray(points[2]);
    if(name.endsWith('_KyoshiHouse'))for(const test of seams)
      if(test.ray.intersectTriangle(a,b,c,false,point))
        test.hit=Math.min(test.hit,test.ray.origin.distanceTo(point));
    if(Math.max(a.z,b.z,c.z)<1.5215||Math.min(a.z,b.z,c.z)>1.54)return;
    const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x);
    const near=Math.min(a.y,b.y,c.y),far=Math.max(a.y,b.y,c.y);
    if(left> -4.45||right< -13.26||near> -65.8||far< -71.82)return;
    for(const probe of probes){
      const {x,y}=probe.ray.origin;
      if(x<left||x>right||y<near||y>far)continue;
      if(probe.ray.intersectTriangle(a,b,c,false,point))
        probe.hit=Math.min(probe.hit,probe.ray.origin.z-point.z);
    }
  },low);
  for(const {ray,hit} of probes)
    assert(Math.abs(hit-.018)<=.0005,`孝子 tactile low=${low} XYZ=${ray.origin.toArray()} hit=${hit}`);
  assert.equal(shelf(),64);
  assert.equal(cabinet(),low?170:37);
  return {low,guide:probes.length,shelfGapMM:shelf(),cabinetGapMM:cabinet()};
}
const hall=[checkGuide(false),checkGuide(true)];
const guideSamples=hall[0].guide+hall[1].guide;
// Horizontal clearance for the street approach to the first arch in
// front of Izumi-omiya 2. Include the feet in the detailed model.
const taxi=[];
for(const lite of [false,true]){
  const lane=-17.986;
  let left=-Infinity,right=Infinity;
  const body=new Box3(new Vector3(lane-.75,.79,117.865),new Vector3(lane+.75,2.76,118.49));
  const span=new Box3(),tri=new Triangle();
  triangles('和泉大宮',(points,name)=>{
    if(!name.endsWith('_OmiyaSquare'))return;
    const vertex=points.map(([x,q,h])=>new Vector3(x,h,q));
    tri.set(...vertex);
    span.setFromPoints(vertex);
    if(!span.intersectsBox(body)||!body.intersectsTriangle(tri))return;
    if(span.max.x<lane)left=Math.max(left,span.max.x);
    else if(span.min.x>lane)right=Math.min(right,span.min.x);
    else throw Error('Approach to taxi sign interrupted');
  },lite);
  const mm=x=>Math.round(x*1e6)/1e3;
  const centredMM=mm(2*Math.min(lane-left,right-lane));
  assert(Number.isFinite(centredMM)&&centredMM>=472,'taxi approach clearance');
  taxi.push({lite,gapMM:mm(right-left),centredMM});
}
console.log(JSON.stringify({checked,railSamples:blocked,openSamples:open,guideSamples,hall,taxi,result}));
