// Cut a world triangle by the actual rectangular prism over EACH road
// segment. This also covers sides of narrow columns between sample points.
// The sash at the edges is audited separately using the full paved width.
import * as THREE from 'three';
type V=THREE.Vector3;
type XYZ={x:number;y:number;z:number};
type Segment={a:XYZ;b:XYZ;len:number;w:number;dx:number;dz:number;h:number;covered?:boolean};
function cut(poly:V[],distance:(p:V)=>number){
  const out:V[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const u=distance(a),v=distance(b);
    if(u>=0)out.push(a);
    if((u<0)!==(v<0))out.push(a.clone().lerp(b,u/(u-v)));
  }
  return out;
}
function roadTest(line:Segment,pts:V[],frac:number,low=.23,high=3.5){
  const {a,dx,dz,len,w,h}=line;
  const u=(p:V)=>(p.x-a.x)*dx+(p.z-a.z)*dz;
  const v=(p:V)=>(p.z-a.z)*dx-(p.x-a.x)*dz;
  const y=(p:V)=>p.y-a.y-h*u(p);
  let q=pts;
  for(const dist of [(p:V)=>u(p),(p:V)=>len-u(p),(p:V)=>w*frac-v(p),
                     (p:V)=>w*frac+v(p),(p:V)=>y(p)-low,(p:V)=>high-y(p)]){
    q=cut(q,dist);
    if(!q.length)return;
  }
  return q[0];
}
const round=(x:number)=>+x.toFixed(3);
export function coordinates(canonical){
  const {track}=canonical;
  const center=track.trackAt(9420);
  function loc({x,z}:XYZ){
    const a=x-center.x,b=z-center.z;
    const u=a*center.rx+b*center.rz,v=a*center.rz-b*center.rx;
    const angle=Math.min(.75,Math.max(0,Math.atan2(v,375+u)));
    let s=9420+375*angle+v*Math.cos(angle)-(375+u)*Math.sin(angle);
    for(let i=0;i<2;i++){
      const t=track.trackAt(s);
      s+=(x-t.x)*t.rz-(z-t.z)*t.rx;
    }
    const t=track.trackAt(s);
    return [round(s),round((x-t.x)*t.rx+(z-t.z)*t.rz)];
  }
  function region(p:XYZ){
    const [s,l]=loc(p);
    return s>=8350&&s<10460&&Math.abs(l)<(s<8610||s>10140?402:s>9530&&l<0?365:235);
  }
  return {loc,region};
}
// Derive crossing paths from the actual painted quads, after mapping
// a forward, reverse or joined route. Include the gap *between* the
// two carriageways. An ordinary road check cannot see that refuge.
export function walkers(c,canonical){
  const {loc,region}=coordinates(canonical);
  const arms:{points:V[];width:number}[]=[];
  c.scene.traverse((m:any)=>{
    if(!m.isMesh||m.material.name!=='north-lane-paint')return;
    const g=m.geometry,pos=g.attributes.position;
    const read=(i:number)=>new THREE.Vector3().fromBufferAttribute(pos,g.index?g.index.getX(i):i).applyMatrix4(m.matrixWorld);
    let last:V|undefined;
    for(let i=0;i<(g.index?.count??pos.count);i+=6){
      const a=read(i),b=read(i+1),d=read(i+2);
      if(Math.abs(a.distanceTo(b)-.426)>.012||Math.abs(b.distanceTo(d)-3.23)>.012)continue;
      const mid=a.clone().lerp(d,.5);
      if(!region(mid))continue;
      const u=b.clone().sub(a).multiplyScalar(.5);
      if(!last||Math.abs(last.distanceTo(mid)-.85)>.012)arms.push({points:[mid.clone().sub(u),mid.clone().add(u)],width:3.23});
      else arms.at(-1)!.points[1].copy(mid).add(u);
      last=mid;
    }
  });
  const rows=arms.map(({points})=>points.map(loc));
  const bridges=[];
  for(let i=0;i<arms.length;i++)for(let j=0;j<i;j++){
    const a=arms[i].points,b=arms[j].points;
    const [s,l]=rows[i][0];
    if(s<8440||s>8490||Math.abs(rows[i][1][0]-s)<7||Math.abs(rows[j][1][0]-rows[j][0][0])<7)continue;
    const [p,q]=a.flatMap(p=>b.map(q=>[p,q])).sort(([p,q],[x,y])=>p.distanceTo(q)-x.distanceTo(y))[0];
    if(p.distanceTo(q)>10||Math.abs(loc(p)[1]-loc(q)[1])>1.5)continue;
    bridges.push({points:[p,q],width:3.23});
  }
  const result=volumes(c,canonical,[...arms,...bridges],true);
  return {rows,bridges:bridges.map(v=>v.points.map(loc)),tests:result.tests,issues:result.issues,edges:result.edges};
}
export function volumes(c,canonical,paths,walking=false){
  const {loc,region}=coordinates(canonical);
  const tile=(n:number)=>Math.floor(n/16);
  const grid=new Map<number,Segment[]>(),streets=[];
  let passageSections=0;
  const cell=(x:number,z:number)=>x*65536+z;
  for(const {points,width} of paths){
    if(points.length<2)continue;
    // Audit the entire reserved width, including the wider west
    // approach. A car-height check alone would miss a low cross beam.
    const covered=!walking&&width>=11.59&&
      ((p:number[],q:number[])=>Math.hypot(p[0]-9883.9,p[1]+69.6)<.024&&
        Math.hypot(q[0]-9810.3,q[1]-82)<.024)(loc(points[0]),loc(points.at(-1)));
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(!region(a)&&!region(b))continue;
      const len=Math.hypot(a.x-b.x,a.z-b.z);
      if(len<.001||!Number.isFinite(a.y+b.y)||Math.max(a.y,b.y)>1)continue;
      const w=width/2;
      const line={a,b,w,len,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len,h:(b.y-a.y)/len,covered};
      if(covered)passageSections++;
      streets.push([...loc(a),...loc(b),width]);
      for(let x=tile(Math.min(a.x,b.x)-w);x<=tile(Math.max(a.x,b.x)+w);x++)
      for(let z=tile(Math.min(a.z,b.z)-w);z<=tile(Math.max(a.z,b.z)+w);z++){
        const k=cell(x,z);
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k)!.push(line);
      }
    }
  }
  const issues=[],edges=[],seen=new Set(),objects={},locations=[];
  const mat=new THREE.Matrix4(),instance=new THREE.Matrix4(),p=new THREE.Vector3(),q=p.clone(),r=p.clone();
  let triangles=0,tests=0;
  c.scene.traverse((mesh:any)=>{
    if(!mesh.isMesh||mesh.isBatchedMesh)return;
    const id=mesh.name||mesh.userData.qaLayer||'';
    const part=/^North_(Shell|Detail)_NM_/.test(id);
    if(!part&&!mesh.userData.qaLayer)return;
    const g=mesh.geometry,pos=g.attributes.position,index=g.index,num=index?.count??pos.count;
    const count=mesh.isInstancedMesh?mesh.count:1;
    objects[id]=(objects[id]??0)+count;
    const read=(v:V,i:number)=>v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(mat);
    for(let j=0;j<count;j++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(j,instance);mat.multiplyMatrices(mesh.matrixWorld,instance)}
      else mat.copy(mesh.matrixWorld);
      if(part)locations.push([id,...loc(p.setFromMatrixPosition(mat)),round(p.y)]);
      for(let i=0;i<num;i+=3){
        read(p,i);read(q,i+1);read(r,i+2);
        if(Math.min(p.y,q.y,r.y)>4.9||Math.max(p.y,q.y,r.y)<(walking?.13:.23))continue;
        triangles++;
        const x0=tile(Math.min(p.x,q.x,r.x)),x1=tile(Math.max(p.x,q.x,r.x));
        const z0=tile(Math.min(p.z,q.z,r.z)),z1=tile(Math.max(p.z,q.z,r.z));
        for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)for(const line of grid.get(cell(x,z))??[]){
          tests++;
          const top=line.covered?4.5:3.5;
          const hit=walking?roadTest(line,[p,q,r],1,.04,2.1):roadTest(line,[p,q,r],1,.23,top);
          if(!hit||!region(hit))continue;
          const inside=walking?roadTest(line,[p,q,r],.9,.04,2.1):roadTest(line,[p,q,r],.9,.23,top);
          const point=inside??hit;
          const [s,l]=loc(point), key=[id,!!inside,Math.floor(s/3),Math.floor(l/3)].join(':');
          if(seen.has(key))continue;
          seen.add(key);
          (inside?issues:edges).push({id,s,l,y:round(point.y),road:[...loc(line.a),...loc(line.b),line.w*2]});
        }
      }
    }
  });
  return {segments:streets.length,passageSections,triangles,tests,issues,edgeCount:edges.length,edges,objects,locations,streets};
}

// The course's normal .4 m checker is kept intact. This complementary
// check builds each rail in WORLD space, including the most distant
// side tracks of Namba. Reject triangles by AABB, then clip to the swept
// train profile. Check actual GPU lines as segments against the shelters.
type Test=Segment&{id:string;kind:'rail'|'jr'|'wire'|'express';lo:number;hi:number};
export function clearance(c,canonical,frame,running,paths){
  const {loc,region}=coordinates(canonical);
  const grid=new Map<number,Test[]>(),cell=(n:number)=>Math.floor(n/5),key=(i:number,j:number)=>i*65536+j;
  const count={rail:0,jr:0,wire:0,express:0};
  const insert=(a:V,b:V,w:number,id:string,kind:Test['kind'],lo:number,hi:number)=>{
    const len=Math.hypot(a.x-b.x,a.z-b.z);
    if(len<1e-5&&kind!=='wire')return;
    const item={a,b,len,w,id,kind,lo,hi,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len,h:(b.y-a.y)/len};
    count[kind]++;
    for(let i=cell(Math.min(a.x,b.x)-w);i<=cell(Math.max(a.x,b.x)+w);i++)
    for(let j=cell(Math.min(a.z,b.z)-w);j<=cell(Math.max(a.z,b.z)+w);j++){
      const k=key(i,j);
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k)!.push(item);
    }
  };
  const ends=[frame.mapS(8380),frame.mapS(10034)].sort((a,b)=>a-b);
  for(const line of running){
    const lo=Math.max(line.from,ends[0]),hi=Math.min(line.to,ends[1]);
    for(let s=lo;s<hi;s+=1.5){
      const t=Math.min(s+1.5,hi);
      const a=c.track.at(s,line.lat(s),0),b=c.track.at(t,line.lat(t),0);
      insert(a,b,1.9,line.id,'rail',.43,4.88);
    }
  }
  const tr=canonical.track,origin=tr.trackAt(8530);
  const angle=-3*Math.PI/180-origin.phi,ax=Math.cos(angle),az=-Math.sin(angle);
  const point=(t:number,k:number,h:number)=>{
    const u=THREE.MathUtils.smoothstep(t,-40,47)*(1-THREE.MathUtils.smoothstep(t,224,310));
    const w=[-7.5-3.7*u,-2.5,2.5,7.5+3.7*u][k];
    return new THREE.Vector3(origin.x+ax*t-az*w,h,origin.z+az*t+ax*w);
  };
  // Match the chords of the rendered rails, not their smooth idealisation.
  if(c.scene.getObjectByName('North_Shell_NM_Concourse'))for(let t=-400;t<400;){
    const next=t+((t>=-40&&t<50||t>=220&&t<310)?5:10);
    for(let j=0;j<4;j++){
      insert(point(t,j,7.07),point(next,j,7.07),1.66,'jr'+j,'jr',.05,4.45);
      insert(point(t,j,12.2175),point(next,j,12.2175),.05,'contact'+j,'wire',-.03,.03);
    }
    t=next;
  }
  for(const {points,width} of paths){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if((region(a)||region(b))&&Math.max(a.y,b.y)>2.0)
        insert(a,b,width/2,'road','express',-2.34,3.55);
    }
  }
  c.scene.traverse((mesh:any)=>{
    if(mesh.name!=='catenary-wire'||!mesh.isLineSegments)return;
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i+=2){
      const a=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      if(!region(a))continue;
      const b=new THREE.Vector3().fromBufferAttribute(pos,i+1).applyMatrix4(mesh.matrixWorld);
      insert(a,b,.07,'wire','wire',-.07,.07);
    }
  });
  const issues=[],seen=new Set<string>();
  let envelope=0,facets=0,wireTests=0,deckTests=0,headroom=99;
  const mat=new THREE.Matrix4(),instance=new THREE.Matrix4(),p=new THREE.Vector3(),q=p.clone(),r=p.clone();
  const ray=new THREE.Ray(),hit=new THREE.Vector3();
  const inspect=(id:string,vertices:V[],tag:string,component:boolean)=>{
    const edge=vertices.length===2;
    const [a,b,u=b]=vertices;
    const x0=Math.min(a.x,b.x,u.x),x1=Math.max(a.x,b.x,u.x);
    const y0=Math.min(a.y,b.y,u.y),y1=Math.max(a.y,b.y,u.y);
    const z0=Math.min(a.z,b.z,u.z),z1=Math.max(a.z,b.z,u.z);
    if(y1<1.9||y0>32)return;
    const record=(kind:string,line:Test,p:V)=>{
      const [s,l]=loc(p);
      const k=[kind,line.id,tag,id,Math.floor(s/5),Math.floor(l/5)].join(':');
      if(seen.has(k))return;
      seen.add(k);
      issues.push({kind,id,tag,line:line.id,s,l,y:round(p.y),at:loc(line.a)});
    };
    facets++;
    for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){
      const entries=grid.get(key(i,j));
      if(!entries)continue;
      for(const o of entries){
        const {a,b,w,kind}=o;
        if(y1<Math.min(a.y,b.y)+o.lo-(kind==='express'?1.5:0)||y0>Math.max(a.y,b.y)+o.hi
          ||x1<Math.min(a.x,b.x)-w||x0>Math.max(a.x,b.x)+w||z1<Math.min(a.z,b.z)-w||z0>Math.max(a.z,b.z)+w)continue;
        if(kind==='wire'){
          if(edge||tag==='wiring'||(o.id!=='wire'&&tag==='crossing'))continue;
          wireTests++;
          ray.origin.copy(a);
          ray.direction.subVectors(b,a).normalize();
          if(ray.intersectTriangle(p,q,r,false,hit)&&hit.distanceToSquared(a)<=ray.origin.distanceToSquared(b))
            record('line-through-face',o,hit);
          continue;
        }
        if(kind==='express'){
          if(id.endsWith('_Web')||id.endsWith('_Rivet'))continue;
          if(!component&&tag!=='wiring'&&tag!=='piers'&&tag!=='koya'&&tag!=='terminal')continue;
          deckTests++;
          if(tag==='wiring'&&Math.min(a.y,b.y)>24){
            const t=roadTest(o,vertices,1,-3.84,3.55);
            if(t)headroom=Math.min(headroom,a.y+o.h*((t.x-a.x)*o.dx+(t.z-a.z)*o.dz)-2.34-t.y);
          }
          const t=roadTest(o,vertices,.98,-2.34,3.55);
          if(t)record('above-road',o,t);
          continue;
        }
        if(edge)continue;
        envelope++;
        // A door sill is 1.45 m from the centre at most. Reserve 1.46 m
        // there. Below the bogies and above the sill retain the game's
        // own limits. A separate report lists the 1.55 m design contacts.
        for(const [floor,roof,width] of kind==='jr'?
          [[.05,.94,1.46],[.94,4.45,1.66]]:
          [[.43,.78,1.25],[.78,1.529,1.46],[1.531,4.88,1.9]]){
          if(y1<Math.min(a.y,b.y)+floor||y0>Math.max(a.y,b.y)+roof)continue;
          const t=roadTest(o,vertices,width/w,floor,roof);
          if(t){record('swept-'+kind,o,t);break}
        }
      }
    }
  };
  c.scene.traverse((mesh:any)=>{
    const tag=mesh.userData.qaLayer||'',id=mesh.name||tag;
    const component=/^North_(Shell|Detail)_NM_/.test(id);
    if(!component&&!tag)return;
    const edge=mesh.isLineSegments&&id==='catenary-wire';
    if(!(edge||mesh.isMesh)||mesh.isBatchedMesh)return;
    const g=mesh.geometry,pos=g.attributes.position,index=g.index,num=index?.count??pos.count;
    const read=(v:V,i:number)=>v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(mat);
    for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(j,instance);mat.multiplyMatrices(mesh.matrixWorld,instance)}
      else mat.copy(mesh.matrixWorld);
      for(let i=0;i<num;i+=edge?2:3){
        read(p,i);read(q,i+1);
        if(edge)inspect(id,[p,q],tag,component);
        else {read(r,i+2);inspect(id,[p,q,r],tag,component)}
      }
    }
  });
  return {count,facets,envelope,wireTests,deckTests,headroom:round(headroom),issues};
}
