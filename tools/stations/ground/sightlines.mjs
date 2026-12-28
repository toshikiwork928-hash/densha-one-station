// Sample the letter area, including both rows of the Kyoshi direction sign.
// Coordinates in the gallery use the same local X, Q, height convention.
// This checks obstruction by static station geometry, not passenger silhouettes.
import {readFileSync} from 'node:fs';
import {Box3, Ray, Vector3} from 'three';
import {triangles} from './shell.mjs';

const plans=JSON.parse(readFileSync('src/world/field/ground-stations.json'));
const views={
  忠岡:[
    ['platformRight',1,[15.7,109,1.79]],
    ['exit',1,[9.804,108.118,1.768],'W'],
    ['taNamba',-1,[-10.27,115.21,1.608]],
    ['mapTA',-1,[-13.01,113.81,1.632]],
    ['mapTA',-1,[-10.928,117.969,2.3]],
    ['toward2',-1,[-10.27,115.21,1.608],'S',111.73],
    ['ta',-1,[-10.27,115.21,1.608]],
  ],
  和泉大宮:[
    ['taxi',-1,[-18.21,124.152,2.213],'street'],
    ['taxi',-1,[-13.509,139.489,1.59],'street'],
    ['taxi',-1,[-15.453,115.182,2.29],'station'],
    ['exitRight',-1,[-10.482,97.398,2.554]],
    ['exitAhead',-1,[-6.781,61.43,3.056]],
    ['exitAhead',1,[6.781,61.43,3.056]],
  ],
  孝子:[
    ['kyGate',-1,[-15,-65.2,2.81]],
    ['kyGate',-1,[-15.4,-65.417,2.229]],
    ['kyGate',-1,[-13.162,-65.827,2.954]],
    ['kyGate',-1,[-12.615,-64.828,3.04]],
    ['kyGate',-1,[-12.615,-65.979,3.04]],
    ['exit',-1,[-5.133,-65.97,3.068]],
    ['exit',-1,[-7.2,-65.5,3.05]],
    ['certificate',-1,[-13.162,-65.827,2.954]],
    ['mapKY',-1,[-12.655,-65.827,3.015]],
  ],
};

let count=0,blocked=0;
const a=new Vector3(),b=new Vector3(),c=new Vector3(),point=new Vector3();
const bounds=new Box3();
for(const [station,tests] of Object.entries(views))for(const lite of [false,true]){
  const rays=[],results=[];
  for(const [label,side,eye,orientation,depth] of tests){
    const entries=plans[station].signs.filter(s=>s[0]===label&&Math.sign(s[1])===side
      &&(!orientation||(typeof s[6]==='number'?(Math.cos(s[6])>0?'street':'station'):s[6])===orientation)
      &&(depth===undefined||s[2]===depth));
    if(entries.length!==1)throw Error(station+' '+label+' is ambiguous');
    const [,x,q,h,w,d,face]=entries[0];
    const along=face==='E'||face==='W';
    const origin=new Vector3(...eye);
    const result={station,lite,label,eye,rays:0,occluded:0};
    results.push(result);
    for(const u of [-.43,-.29,-.145,0,.145,.29,.43])for(const v of [-.36,-.25,0,.25,.36]){
      const end=typeof face==='number'
        ? new Vector3(x+Math.cos(face)*w*u,q-Math.sin(face)*w*u,h+d*v)
        : new Vector3(x+(along?0:w*u),q+(along?w*u:0),h+d*v);
      const ray=new Ray(origin,end.clone().sub(origin).normalize());
      const path=new Box3().setFromPoints([origin,end]);
      rays.push({ray,path,u,v,result,distance:origin.distanceTo(end)});
      result.rays++;
    }
  }
  triangles(station,(points,mesh)=>{
    a.fromArray(points[0]);b.fromArray(points[1]);c.fromArray(points[2]);
    bounds.setFromPoints([a,b,c]);
    for(const probe of rays){
      if(!probe.path.intersectsBox(bounds))continue;
      if(!probe.ray.intersectTriangle(a,b,c,false,point))continue;
      const distance=point.distanceTo(probe.ray.origin);
      if(distance<probe.distance-.0005){
        probe.distance=distance;
        probe.hit={mesh,u:probe.u,v:probe.v,at:point.toArray().map(v=>+v.toFixed(4))};
      }
    }
  },lite);
  for(const {result,hit} of rays){
    count++;
    if(!hit)continue;
    result.occluded++;blocked++;
    result.firstHit??=hit;
  }
  for(const row of results)console.log(JSON.stringify(row));
}
console.log(JSON.stringify({count,blocked}));
if(blocked)process.exitCode=1;
