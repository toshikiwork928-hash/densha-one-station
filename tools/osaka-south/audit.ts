// Geometry from the actual full-route fixture, before the first LOD pass.
// Test in absolute scene coordinates. Do not rely on the generator's choice
// of angle, road or height. Test all new sites, not just those on screen.
import {Box3,Matrix4,Vector3,Triangle} from 'three';
import {trackSpan} from '../../src/route/service';
import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
type V=Vector3;
type Rect={x:number,z:number,a:number,b:number,c:number,s:number};
type Region=Rect&{min:number,max:number,index:number,name:string,site:number[],inv:Matrix4,box:Box3};
const intersects=(a:Rect,b:Rect)=>{
  const x=b.x-a.x,z=b.z-a.z;
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
  return Math.abs(x*a.c+z*a.s)<a.a+c*b.a+s*b.b &&
    Math.abs(z*a.c-x*a.s)<a.b+s*b.a+c*b.b &&
    Math.abs(x*b.c+z*b.s)<b.a+c*a.a+s*a.b &&
    Math.abs(z*b.c-x*b.s)<b.b+s*a.a+c*a.b;
};
const cell=(v:number)=>Math.floor(v/12);
const key=(i:number,j:number)=>i*65536+j;
const round=(x:number)=>+x.toFixed(4);
const half=(a:number,b:number)=>.5*(a+b);

export async function audit(c,canonical,frame,lines,paths,terrain){
  const {track}=canonical,{scene}=c;
  const sample=[];
  for(let s=2750;s<=8980;s+=64)sample.push([s,track.trackAt(s)]);
  function locate(x:number,z:number){
    let u=0,min=Infinity;
    for(let i=0;i<sample.length;i++){
      const [s,t]=sample[i],distance=(x-t.x)**2+(z-t.z)**2;
      if(distance<min){min=distance;u=s}
    }
    for(let k=0;k<5;k++){
      const t=track.trackAt(u);
      const correction=(x-t.x)*t.rz-(z-t.z)*t.rx;
      u+=correction;
      if(Math.abs(correction)<.0001)break;
    }
    const t=track.trackAt(u);
    return [u,(x-t.x)*t.rx+(z-t.z)*t.rz,t.y];
  }
  globalThis.osakaLocation=(p:V)=>locate(p.x,p.z).slice(0,2).map(round);
  const contacts=[],foundations=[],seen=new Set<string>(),lots=[];
  const record=(kind:string,index:number,item:string,detail:any)=>{
    const token=[kind,index,item].join('/');
    if(seen.has(token))return;
    seen.add(token);
    contacts.push({kind,index,site:lots[index]?.site?.slice(0,2),item,detail});
  };
  const grid=new Map<number,Region[]>(),indexFor=(x:number,z:number,a:number,b:number,k:(r:Region)=>void)=>{
    for(let i=cell(x-a);i<=cell(x+a);i++)for(let j=cell(z-b);j<=cell(z+b);j++){
      const bucket=grid.get(key(i,j));
      if(bucket)for(const item of bucket)k(item);
    }
  };
  const file='src/world/field/osaka-south-lots.json';
  const plan=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{names:[],sites:[]};
  const groups=plan.names.map((n,i)=>plan.sites.map((site,index)=>({index,site})).filter(r=>r.site[7]===i));
  const inv=new Matrix4(),world=new Matrix4(),pos=new Vector3(),scale=new Vector3(),tmp=new Vector3();
  function place(o,i){
    if(!o.isInstancedMesh)return world.copy(o.matrixWorld);
    o.getMatrixAt(i,inv);
    return world.multiplyMatrices(o.matrixWorld,inv);
  }
  let joints=0,tightJoints=0,pairs=0,support=0,lowest=Infinity,highest=-Infinity;
  const equipment:Record<string,number>={};
  let probes=0;
  for(const name of plan.names){
    const id=plan.names.indexOf(name);
    const rows=groups[id],o=scene.getObjectByName('osaka-Shell_OS_'+name);
    assert.equal(o?.count,rows.length,name);
    const [a,b,d,e,f,h]=plan.bounds[id];
    const detail=scene.getObjectByName('osaka-Detail_OS_'+name);
    assert.equal(detail?.count??0,process.env.LITE?0:rows.length);
    for(let i=0;i<rows.length;i++){
      const {index,site}=rows[i];
      place(o,i);
      if(detail){
        detail.getMatrixAt(i,inv);
        assert(inv.premultiply(detail.matrixWorld).equals(world));
      }
      scale.setFromMatrixScale(world);
      pos.set(half(a,e),0,half(d,h)).applyMatrix4(world);
      const [s,l,w,v,angle,turn,height]=site;
      const u=world.elements;
      const r:Region={index,site,name,x:pos.x,z:pos.z,c:u[0]/scale.x,s:u[2]/scale.x,
        a:(e-a)*scale.x/2,b:(h-d)*scale.z/2,min:pos.y+b*scale.y,max:pos.y+f*scale.y,
        box:new Box3(new Vector3(a,.109/scale.y,d),new Vector3(e,f,h)),inv:world.clone().invert()};
      assert(Math.hypot(r.x-track.at(s,l,0).x,r.z-track.at(s,l,0).z)<.004);
      assert(Math.abs(2*r.a+.085-(turn%2?v:w))<.0002&&Math.abs(2*r.b+.085-(turn%2?w:v))<.0002);
      assert(Math.abs(f*scale.y-height)<.0001);
      for(const x of [a,half(a,e),e])for(const z of [d,half(d,h),h]){
        tmp.set(x,0,z).applyMatrix4(world);
        const [u,v]=locate(tmp.x,tmp.z);
        const y=terrain.terrainY(frame.mapS(u),frame.mapL(v));
        const gap=y-r.min;
        lowest=Math.min(gap,lowest);highest=Math.max(gap,highest);support++;
        if(gap<-.001||y>pos.y+.076)foundations.push({index,site:[s,l],at:[u,v].map(round),gap:round(gap)});
      }
      lots[index]={site,center:pos.toArray().map(round),bottom:round(r.min),top:round(r.max)};
      const rad=r.a+r.b;
      indexFor(r.x,r.z,rad,rad,other=>{
        pairs++;
        if(intersects(r,other))record('new lot',index,String(other.index),other.site);
      });
      for(let i=cell(r.x-rad);i<=cell(r.x+rad);i++)for(let j=cell(r.z-rad);j<=cell(r.z+rad);j++){
        const k=key(i,j);
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k)!.push(r);
      }
    }
  }
  assert.equal(lots.filter(Boolean).length,plan.sites.length);
  // The contact sheets live in the existing town chunks, not the GLB.
  // Check both triangles at the actual location of each eligible house.
  // An accidentally retained temporary transform stacks the sheets at
  // the origin, where a survey of this corridor alone cannot find them.
  const required=new Set<number>(),received=new Set<number>();
  let alignment=0;
  for(const [i,{site:[s,l]}] of lots.entries()){
    const [lo,hi]=trackSpan(c.route,10*Math.round(frame.mapS(s)/10),30);
    const y=frame.mapL(l);
    if(Math.abs(l-5)<71&&y>lo-45&&y<hi+45)required.add(i);
  }
  const quad=Array.from({length:6},()=>new Vector3());
  if(required.size)scene.traverse(o=>{
    if(o.name!=='shadow'||o.material?.name!=='town-contact-shadow')return;
    const geo=o.geometry,point=geo.attributes.position;
    assert.equal(point.count%6,0);
    assert(!geo.index);
    for(let j=0;j<point.count;j+=6){
      const centre=new Vector3();
      for(let k=0;k<6;k++)centre.add(quad[k].fromBufferAttribute(point,j+k).applyMatrix4(o.matrixWorld));
      centre.multiplyScalar(1/6);
      indexFor(centre.x,centre.z,0,0,r=>{
        if(Math.hypot(r.x-centre.x,r.z-centre.z)>.006)return;
        assert(required.has(r.index)&&!received.has(r.index),'duplicate or unplanned shadow '+r.site);
        received.add(r.index);
        for(const p of quad){
          const x=p.x-r.x,z=p.z-r.z;
          alignment=Math.max(alignment,Math.abs(p.y-lots[r.index].center[1]-.025),
            Math.abs(Math.abs(x*r.c+z*r.s)-r.a-1.5425),
            Math.abs(Math.abs(z*r.c-x*r.s)-r.b-1.5425));
        }
      });
    }
  });
  const shadows={expected:required.size,found:received.size,error:round(alignment)};
  assert(required.size===received.size&&alignment<.006,JSON.stringify(shadows));
  let roads=0,meshTests=0,lineStep=0;
  function volume(kind:string,id:string,x:number,y:number,z:number,u:number,v:number,w:number,width:number,low:number,high:number){
    const len=Math.hypot(u-x,w-z);
    if(len<.00001)return;
    const bound={x:half(x,u),z:half(z,w),c:(u-x)/len,s:(w-z)/len,a:len/2,b:width/2};
    const dx=Math.abs(u-x)*.5+width*.5,dz=Math.abs(w-z)*.5+width*.5;
    indexFor(bound.x,bound.z,dx,dz,r=>{
      if(r.min>Math.max(y,v)+high||r.max<Math.min(y,v)+low||!intersects(bound,r))return;
      record(kind,r.index,id,[...locate(x,z).slice(0,2),...locate(u,w).slice(0,2),width].map(round));
    });
  }
  for(const {points,width} of paths){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      volume('pavement','road',a.x,a.y??0,a.z,b.x,b.y??0,b.z,width,-.08,3.5);roads++;
    }
  }
  const limits=[frame.mapS(3180),frame.mapS(8440)].sort((a,b)=>a-b);
  const railGrid=new Map<number,any[]>();
  for(const line of lines){
    const min=Math.max(line.from,limits[0]),max=Math.min(line.to,limits[1]);
    for(let s=min;s<max;s+=.7){
      const to=Math.min(max,s+.7),a=c.track.at(s,line.lat(s),0),b=c.track.at(to,line.lat(to),0);
      const length=Math.hypot(a.x-b.x,a.z-b.z);
      if(!length)continue;
      volume('train',line.id,a.x,a.y,a.z,b.x,b.y,b.z,3.80,.43,4.88);
      const segment={id:line.id,a,b,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length,length};
      for(let i=cell(Math.min(a.x,b.x)-2.4);i<=cell(Math.max(a.x,b.x)+2.4);i++)
        for(let j=cell(Math.min(a.z,b.z)-2.4);j<=cell(Math.max(a.z,b.z)+2.4);j++){
          const k=key(i,j);
          if(!railGrid.has(k))railGrid.set(k,[]);
          railGrid.get(k)!.push(segment);
        }
      lineStep++;
    }
  }
  const a=new Vector3(),b=new Vector3(),d=new Vector3(),tri=new Triangle();
  const copy=(p:V,q:V,t:V,r:Region)=>{
    tri.a.copy(p).applyMatrix4(r.inv);
    tri.b.copy(q).applyMatrix4(r.inv);
    tri.c.copy(t).applyMatrix4(r.inv);
    return r.box.intersectsTriangle(tri);
  };
  function triangle(x:V,y:V,z:V,kind:string){
    const x0=Math.min(x.x,y.x,z.x),x1=Math.max(x.x,y.x,z.x);
    const z0=Math.min(x.z,y.z,z.z),z1=Math.max(x.z,y.z,z.z);
    const y0=Math.min(x.y,y.y,z.y),y1=Math.max(x.y,y.y,z.y);
    if(y1<.095||y0>66||x1-x0+z1-z0>450)return;
    indexFor(half(x0,x1),half(z0,z1),(x1-x0)/2,(z1-z0)/2,r=>{
      const rad=r.a+r.b;
      if(r.min>y1||r.max<y0||x0>r.x+rad||x1<r.x-rad||z0>r.z+rad||z1<r.z-rad)return;
      meshTests++;
      if(copy(x,y,z,r))record('mesh',r.index,kind,[x,y,z].map(p=>p.toArray().map(round)));
    });
  }
  const count:Record<string,number>={};
  const increase=(type:string,n=1)=>{count[type]=(count[type]??0)+n};
  // A prism follows each actual track including the four through lines, the
  // switch leads, platforms, depot leads and the branching Koya alignment.
  function measureTrain(p:V,q:V,t:V,item:string,chain:number){
    probes++;
    const layer=item.startsWith('osaka-')?item.split('-')[1]:item.slice(item.lastIndexOf('_')+1);
    const x0=Math.min(p.x,q.x,t.x),x1=Math.max(p.x,q.x,t.x);
    const z0=Math.min(p.z,q.z,t.z),z1=Math.max(p.z,q.z,t.z);
    const y0=Math.min(p.y,q.y,t.y),y1=Math.max(p.y,q.y,t.y);
    for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){
      const batch=railGrid.get(key(i,j));
      if(!batch)continue;
      for(const seg of batch){
        const {a,b,length,dx,dz}=seg;
        // The number of intersections offered by a tight, world-aligned
        // box depends strongly on how the through route is rotated.
        // Use the full search radius of the grid, include the feet of the
        // pegs and still apply exactly the same three local clearances.
        const dx0=Math.max(x0-Math.max(a.x,b.x),Math.min(a.x,b.x)-x1);
        const dz0=Math.max(z0-Math.max(a.z,b.z),Math.min(a.z,b.z)-z1);
        const hi=y1-Math.min(a.y,b.y),lo=y0-Math.max(a.y,b.y);
        const tight=!(y1<Math.min(a.y,b.y)+.43||y0>Math.max(a.y,b.y)+4.88||
            x0>Math.max(a.x,b.x)+1.91||x1<Math.min(a.x,b.x)-1.91||
            z0>Math.max(a.z,b.z)+1.91||z1<Math.min(a.z,b.z)-1.91);
        if(hi<0||lo>5.08||dx0>2.4||dz0>2.4){
          assert(!tight);
          continue;
        }
        if(tight)tightJoints++;
        equipment[layer]=(equipment[layer]??0)+1;
        const put=(out:V,k:V)=>{
          const x=k.x-a.x,z=k.z-a.z,f=x*dx+z*dz;
          out.set(f,k.y-a.y-f*(b.y-a.y)/length,x*dz-z*dx);
        };
        put(tri.a,p);put(tri.b,q);put(tri.c,t);
        joints++;
        for(const [lo,hi,width] of [[.43,.78,1.25],[.78,1.53,1.55],[1.53,4.88,1.9]]){
          box.min.set(0,lo,-width);
          box.max.set(length,hi,width);
          if(box.intersectsTriangle(tri))
            record('equipment/train',-1,item+' '+seg.id+' '+Math.round(chain),[...locate(a.x,a.z),p.y].map(round));
        }
      }
    }
  }
  // Read the fitted mesh and both grades before any visibility cut, along
  // with any nominally disabled structure from the running game.
  const box=new Box3(),sphere=new Vector3();
  const profile:Record<string,number[]>={};
  const fixtures:number[][]=[];
  const mastOwners=new Set<number>();
  let strips=0,shells=0,details=0,minTurn=Infinity,degenerates=0,folds=0;
  const checkAxis=(s:number)=>{
    const sign=frame.rev?-1:1;
    const discrepancy=Math.abs(frame.mapS(s)-frame.mapS(3210)-sign*(s-3210));
    return discrepancy;
  };
  let axial=0;
  for(let s=3210;s<=8440;s++)axial=Math.max(axial,checkAxis(s));
  // The markers have to embed a small amount into the stone. A box
  // intersection against the whole viaduct would pass floating equipment.
  // Check their centre against the exact two rendered triangles at that
  // point. Also keep the marker/mast bounds for the station/sign tests.
  type Mount={base:V;min:number;max:number;where:number[];pad:number;name:string;box:Box3};
  const mounts:Mount[]=[],beds=new Map<number,Mount[]>();
  const base=new Vector3(),probe=new Triangle(),pLocal=new Vector3();
  const shapes=/^North_Shell_NM_(Mast|Witness|Peg)$/;
  scene.traverse((o:any)=>{
    if(!shapes.test(o.name))return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    for(let i=0;i<o.count;i++){
      place(o,i);
      base.setFromMatrixPosition(world);
      const [s,l]=locate(base.x,base.z);
      if(s<3210||s>8440)continue;
      const box=o.geometry.boundingBox.clone().applyMatrix4(world);
      const row:Mount={base:base.clone(),min:box.min.y,max:box.max.y,
        where:[round(s),round(l)],name:o.name,box,pad:-Infinity};
      mounts.push(row);
      for(let k=cell(box.min.x);k<=cell(box.max.x);k++)
        for(let j=cell(box.min.z);j<=cell(box.max.z);j++){
          const id=key(k,j);
          if(!beds.has(id))beds.set(id,[]);
          beds.get(id)!.push(row);
        }
    }
  });
  function testSupport(a:V,b:V,d:V,bank:boolean,kind:string) {
    const x0=Math.min(a.x,b.x,d.x),x1=Math.max(a.x,b.x,d.x);
    const z0=Math.min(a.z,b.z,d.z),z1=Math.max(a.z,b.z,d.z);
    if(x1-x0+z1-z0>350)return;
    const dx=b.x-a.x,dz=b.z-a.z,ux=d.x-a.x,uz=d.z-a.z;
    const area=dx*uz-dz*ux;
    if(bank&&Math.abs(area)<.0001)return;
    for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){
      const items=beds.get(key(i,j));
      if(!items)continue;
      for(const item of items){
        const p=item.base;
        if(bank){
          if(p.x<x0||p.x>x1||p.z<z0||p.z>z1)continue;
          const u=((p.x-a.x)*uz-(p.z-a.z)*ux)/area;
          const v=((p.z-a.z)*dx-(p.x-a.x)*dz)/area;
          if(u<0||v<0||u+v>1)continue;
          item.pad=Math.max(item.pad,a.y+u*(b.y-a.y)+v*(d.y-a.y));
        }else if(item.box.intersectsTriangle(probe.set(a,b,d))){
          record('equipment',-1,item.name+' '+item.where.join('/')+' '+kind,item.where);
        }
      }
    }
  }
  let park=0;
  scene.traverse((o:any)=>{
    const name=o.name??'';
    if(o.isLineSegments&&name==='catenary-wire'){
      const points=o.geometry.attributes.position;
      for(let j=0;j+1<points.count;j+=2){
        a.fromBufferAttribute(points,j).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(points,j+1).applyMatrix4(o.matrixWorld);
        volume('wire','catenary',a.x,a.y,a.z,b.x,b.y,b.z,.12,-.06,.06);
        increase('wires');
      }
      return;
    }
    if(!o.isMesh||o.isBatchedMesh)return;
    if(name.startsWith('osaka-Shell_')){shells+=o.count;return}
    if(name.startsWith('osaka-Detail_')){details+=o.count;return}
    const g=o.geometry,points=g?.attributes?.position;
    if(!points||!points.count)return;
    const indices=g.index,end=indices?.count??points.count;
    const role=o.userData.qaLayer??o.userData.qaPair??'generic';
    const real=/^North_(Shell|Detail)_NM_(Portal|Mast|Witness|Peg)$/.test(name);
    const bank=name.startsWith('osaka-shoulders'),lid=name.startsWith('osaka-channel');
    const strip=bank||lid,pocket=name.startsWith('osaka-park-');
    const take=(p:V,i:number)=>p.fromBufferAttribute(points,indices?indices.getX(i):i).applyMatrix4(world);
    if(!strip&&!real&&!pocket){
      if(/^(?:ground|backdrop|shadow|water|grass|sky|running-rails|nmb-chair|nmb-ballast|road$)/.test(name))return;
      if(role==='generic'&&!/^(?:North_|station|walk|canopy|platform|stair|mansion|house|body|tree|wall)/i.test(name))return;
    }
    if(!g.boundingSphere)g.computeBoundingSphere();
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      place(o,i);
      sphere.copy(g.boundingSphere.center).applyMatrix4(world);
      const rad=world.getMaxScaleOnAxis()*g.boundingSphere.radius;
      if(sphere.y+rad<.05||sphere.y-rad>75)continue;
      const [s,l,y]=locate(sphere.x,sphere.z);
      if(s-rad>8495||s+rad<3080||Math.abs(l)>165+rad)continue;
      if(pocket){
        park++;
        const corners=[[5217.7,23.9],[5221.9,47.2],[5209.8,52.3],[5204.9,25.3]];
        for(let j=0;j<points.count;j++){
          pLocal.fromBufferAttribute(points,j).applyMatrix4(world);
          const [u,v]=locate(pLocal.x,pLocal.z);
          for(let k=0;k<4;k++){
            const [x,y]=corners[k],[x1,y1]=corners[(k+1)%4];
            if((x1-x)*(v-y)-(y1-y)*(u-x)<.05*Math.hypot(x1-x,y1-y))
              record('park outside',-1,name,[round(u),round(v)]);
          }
          if(pLocal.y<-0.03)record('park base',-1,name,pLocal.toArray().map(round));
        }
      }
      if(strip){
        assert(!o.isInstancedMesh);
        assert(indices&&points.count===g.attributes.color.count);
        if(bank)assert(points.count===g.attributes.uv.count);
        strips++;
        let bottom=Infinity,top=-Infinity;
        for(let j=0;j<points.count;j++){
          tmp.fromBufferAttribute(points,j).applyMatrix4(world);
          const [u,v,w]=locate(tmp.x,tmp.z);
          top=Math.max(top,tmp.y-w);bottom=Math.min(bottom,tmp.y-w);
          if(tmp.y-w>.211||tmp.y-w<-.031||u<3210||u>8390.01)record('bed height',-1,name,[u,v,tmp.y-w].map(round));
        }
        profile[name]=[points.count,end/3,round(bottom),round(top)];
      }
      if(real){
        if(s>8500)continue;
        const base=tmp.setFromMatrixPosition(world);
        const [u,v,level]=locate(base.x,base.z);
        if(name.includes('Shell')){
          increase(name);
          const kind=['Mast','Portal','Witness','Peg'].findIndex(k=>name.endsWith(k));
          fixtures.push([kind,u,v,base.y-level].map(round));
          if(kind===0)mastOwners.add(Math.round(u));
        }
      }
      increase(strip?'slab+bed':role+'-triangles',end/3);
      for(let j=0;j+2<end;j+=3){
        take(a,j);take(b,j+1);take(d,j+2);
        if(real||strip||pocket)measureTrain(a,b,d,name,s);
        if(bank||lid||role==='stations'||role==='signals'||role==='signs')
          testSupport(a,b,d,bank,role+'/'+name);
        if(bank){
          const turn=(b.z-a.z)*(d.x-a.x)-(b.x-a.x)*(d.z-a.z);
          minTurn=Math.min(minTurn,turn);
          if(turn<-.00025)folds++;
          if(Math.abs(turn)<.00025)degenerates++;
        }
        if(!strip)triangle(a,b,d,role+'/'+name);
      }
    }
  });
  const embed=mounts.filter(r=>!r.name.endsWith('Mast'));
  const missed=embed.filter(m=>m.min>m.pad+.002||m.max<m.pad+.02);
  for(const m of missed)record('marker seat',-1,m.where.join('/'),[m.min,m.pad,m.max].map(round));
  const mounting={checked:embed.length,missed:missed.length,
    mast:mounts.length-embed.length,park};
  if(shells){
    assert.equal(shells,plan.sites.length);
    assert.equal(details,process.env.LITE?0:shells);
    assert(mastOwners.size>10&&strips>10&&embed.length>100);
    assert.equal(park,process.env.LITE?1:2);
  }
  const result={low:!!process.env.LITE,axial:round(axial),contacts,lots,foundations,
    pairs,meshTests,roads,support,shadows,lowest:round(lowest),highest:round(highest),lineStep,mounting,
    shells,details,strips,profile,fixtures,spans:mastOwners.size,count,joints,tightJoints,equipment,probes,
    minTurn:round(minTurn),degenerates,folds};
  return result;
}
