// Geometric camera sweep, independent of moving photographs. Use the real
// camera and route, never feed these positions back into a live game.
import {Matrix4, Ray, Vector3, Triangle, Sphere} from 'three';
import {createCabCamera} from '../../src/render/camera';
import {EventBus} from '../../src/core/events';
import {coordinates} from './volumes';

export function sweep(c,canonical,frame){
  const {loc}=coordinates(canonical);
  const {route,scene}=c;
  const grid=new Map(),groups={},hits=[];
  const cell=(p:number)=>Math.floor(p/4);
  const key=(x:number,y:number,z:number)=>(x*4096+z)*512+y;
  const target=route.stations.filter(t=>['なんば','新今宮'].includes(t.name));
  if(target.length!==2||target[0].stopS>=target[1].stopS||!c.service)throw Error('missing station or service on sweep');
  const first=target[0].stopS,last=target[1].stopS;
  let samples=0,checks=0,facets=0;
  const origin=canonical.track.trackAt(9170);
  const step=+(process.env.SWEEP_STEP??.37);
  const cases:Record<string,number>={};
  const test=(mode:number,width:number,height:number,mobile:boolean)=>{
    const ctx={...c,camera:c.camera.clone(),events:new EventBus(),
       state:{...c.state,train:{...c.state.train}},cameraMode:mode===5?'replay':mode?'outside':'cab'};
    ctx.camera.aspect=width/height;
    globalThis.matchMedia=()=>({matches:mobile} as MediaQueryList);
    const control=createCabCamera(ctx);
    ctx.events.emit('cameraMode',{mode:ctx.cameraMode,outsideVariant:mode-1});
    const tag=width+'x'+height+'-'+(mode===5?'replay':mode);
    cases[tag]=0;
    let prev:Vector3|null=null;
    for(let stepId=0;stepId<=(last-first)/step;stepId++){
      const s=first+stepId*step;
      ctx.state.train.s=s;ctx.state.train.v=15;
      control.update(stepId*step/15);
      const p=ctx.camera.position.clone(),d=ctx.camera.getWorldDirection(new Vector3());
      const k=key(cell(p.x),cell(p.y),cell(p.z));
      const track=prev&&p.distanceTo(prev)<step*2?prev:p;
      const it={p,d,prev:track,s,tag,seen:new Set()};
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(it);
      samples++;cases[tag]++;
      if(prev&&prev.distanceToSquared(p)<1e-8&&(mode===4||mode===5)){
        // A static shot is repeated until the train passes the station.
        // Remove coincident samples here, not from the filmed journeys.
        grid.get(k).pop();
      }
      prev=p;
    }
  };
  const original=globalThis.matchMedia;
  try{
    const modes=[0,1,2,3,4];
    if(process.env.REPLAY)modes.push(5);
    for(const view of modes)test(view,1100,650,false);
    if(process.env.DEVICES){
      for(const [w,h] of [[320,690],[393,798],[844,390]])
        for(const view of modes)test(view,w,h,true);
    }else for(const view of [3,4])test(view,393,798,true);
  }finally{globalThis.matchMedia=original}
  const v=new Vector3(),w=new Vector3(),u=new Vector3(),lo=new Vector3(),hi=new Vector3();
  const ball=new Sphere(),inst=new Matrix4(),world=new Matrix4();
  const ray=new Ray(),hit=new Vector3(),tri=new Triangle(v,w,u),near=new Vector3();
  const pad=step*2+.119;
  scene.traverse(o=>{
    if(!o.isMesh||o.isBatchedMesh)return;
    const meshId=o.name||'',id=meshId.replace(/^North_(Shell|Detail)_NM_/,'');
    const label=meshId===id?(o.userData.qaLayer||'')+'/'+id:id;
    if(!label||/^(shadow|sky|road|grass|water|tree|stone)$/.test(id))return;
    const g=o.geometry;
    if(!g||!g.attributes?.position)return;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const pos=g.attributes.position,idx=g.index,end=idx?.count??pos.count;
    const read=(p:Vector3,i:number)=>p.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(world);
    for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
      if(o.isInstancedMesh){o.getMatrixAt(j,inst);world.multiplyMatrices(o.matrixWorld,inst)}
      else world.copy(o.matrixWorld);
      ball.copy(g.boundingSphere).applyMatrix4(world);
      if(Math.hypot(ball.center.x-origin.x,ball.center.z-origin.z)>1120+ball.radius)continue;
      const [s,l]=loc(ball.center);
      if(s+ball.radius<8170||s-ball.radius>10301||Math.abs(l)>ball.radius+140)continue;
      for(let k=0;k+2<end;k+=3){
        read(v,k);read(w,k+1);read(u,k+2);
        lo.copy(v).min(w).min(u);hi.copy(v).max(w).max(u);
        if(hi.y<12||lo.y>295||Math.hypot(hi.x-lo.x,hi.z-lo.z)>410)continue;
        lo.addScalar(-pad);hi.addScalar(pad);facets++;
        for(let x=cell(lo.x);x<=cell(hi.x);x++)for(let z=cell(lo.z);z<=cell(hi.z);z++)for(let y=cell(lo.y);y<=cell(hi.y);y++){
          const batch=grid.get(key(x,y,z));
          if(!batch)continue;
          for(const it of batch){
            const {p,d,prev,s,tag,seen}=it;
            if(p.x<lo.x||p.y<lo.y||p.z<lo.z||p.x>hi.x||p.y>hi.y||p.z>hi.z)continue;
            checks++;
            ray.origin.copy(p);ray.direction.copy(d);
            let cut=ray.intersectTriangle(v,w,u,false,hit)&&p.distanceToSquared(hit)<.29**2?'forward':'';
            if(!cut&&p!==prev){
              const len2=p.distanceToSquared(prev);
              ray.direction.subVectors(prev,p).normalize();
              if(ray.intersectTriangle(v,w,u,false,hit)&&p.distanceToSquared(hit)<len2)cut='crossing';
            }
            if(!cut){
              tri.closestPointToPoint(p,near);
              if(p.distanceToSquared(near)<.052**2)cut='near';
            }
            if(!cut||seen.has(label))continue;
            seen.add(label);
            const [a,b]=loc(p),train=frame.rev?frame.mapS(0)-s:s-frame.mapS(0);
            const row={tag,label,cut,station:+train.toFixed(2),eye:[a,b,+p.y.toFixed(3)]};
            hits.push(row);
            groups[tag+' '+label]=(groups[tag+' '+label]??0)+1;
          }
        }
      }
    }
  });
  return {service:c.service.id,cars:c.service.cars,length:route.trainLength,samples,cases,checks,facets,step,hits,groups};
}
