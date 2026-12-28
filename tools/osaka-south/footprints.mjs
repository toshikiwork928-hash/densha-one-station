// Test the horizontal projection of the *emitted* street, drainage,
// markings and land-use triangles, after every clipping and bend. Do not
// use the original parcel selection predicate for this second opinion.
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const plan=JSON.parse(readFileSync(new URL('../../src/world/field/osaka-south-lots.json',import.meta.url)));
const index=new Map(plan.names.map((key,i)=>[key,i]));
const cell=x=>Math.floor(x/16),key=(i,j)=>i*1000000+j;

export function footprints(objects,patches){
  const bins=new Map(),lots=[];
  const sites=plan.names.map((name,index)=>plan.sites.filter(p=>p[7]===index));
  const order=plan.names.map(()=>0);
  for(const entry of objects){
    if(!entry.name.startsWith('osaka-Shell_OS_'))continue;
    const kind=entry.name.substring('osaka-Shell_OS_'.length);
    const [a,b,c,d,e,f]=plan.bounds[index.get(kind)];
    const box=new Box3(new Vector3(a,b,c),new Vector3(d,e,f));
    const forward=new Matrix4().fromArray(entry.matrix);
    const {min,max}=box.clone().applyMatrix4(forward);
    const k=index.get(kind);
    const site=sites[k][order[k]++];
    const [,,w,depth,,turn]=site;
    const extent=box.getSize(new Vector3()),scale=new Vector3().setFromMatrixScale(forward);
    assert(Math.abs((turn%2?depth:w)-extent.x*scale.x-.085)<.001);
    assert(Math.abs((turn%2?w:depth)-extent.z*scale.z-.085)<.001);
    const lot={site,kind,box,inv:forward.invert(),min,max,seen:-1};
    lots.push(lot);
    for(let i=cell(min.x);i<=cell(max.x);i++)for(let j=cell(min.z);j<=cell(max.z);j++){
      if(!bins.has(key(i,j)))bins.set(key(i,j),[]);
      bins.get(key(i,j)).push(lot);
    }
  }
  assert.equal(lots.length,plan.sites.length);
  const tri=new Triangle();
  function meets(lot,pts,k){
    tri.a.fromArray(pts,k).applyMatrix4(lot.inv);
    tri.b.fromArray(pts,k+3).applyMatrix4(lot.inv);
    tri.c.fromArray(pts,k+6).applyMatrix4(lot.inv);
    // Project onto the xz footprint. Count even those under eaves, above
    // a roof or lying below the ground. They are not free building plots.
    tri.a.y=tri.b.y=tri.c.y=0;
    return lot.box.intersectsTriangle(tri);
  }
  // A small triangle wholly inside, an outside triangle, and a narrow
  // strip crossing a plot without any of its own vertices inside.
  const fixture={box:new Box3(new Vector3(-2,-.1,-1),new Vector3(2,9,1)),inv:new Matrix4()};
  assert(meets(fixture,[0,1,.1,1,1,0,1,0,.5],0));
  assert(!meets(fixture,[3,1,0,3,1,.1,5,0,1],0));
  assert(meets(fixture,[0,-1,4,.1,-2,-4,0,-2,-4],0));
  const counts={},examples=[];
  let sequence=0;
  for(const [name,points] of patches){
    assert.equal(points.length%9,0);
    const count=counts[name]??={triangles:0,tests:0,contacts:0};
    for(let k=0;k<points.length;k+=9){
      count.triangles++;
      sequence++;
      const x0=Math.min(points[k],points[k+3],points[k+6]),x1=Math.max(points[k],points[k+3],points[k+6]);
      const z0=Math.min(points[k+2],points[k+5],points[k+8]),z1=Math.max(points[k+2],points[k+5],points[k+8]);
      for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){
        const bin=bins.get(key(i,j));
        if(!bin)continue;
        for(const lot of bin){
          if(lot.seen===sequence)continue;
          lot.seen=sequence;
          if(lot.min.x>x1||lot.max.x<x0||lot.min.z>z1||lot.max.z<z0)continue;
          count.tests++;
          if(!meets(lot,points,k))continue;
          count.contacts++;
          examples.push({name,kind:lot.kind,site:lot.site,at:lot.min,vertices:Array.from(points.slice(k,k+9))});
        }
      }
    }
  }
  assert(counts.park.tests>0&&counts.pavement.tests>0);
  return {lots:lots.length,counts,examples};
}
