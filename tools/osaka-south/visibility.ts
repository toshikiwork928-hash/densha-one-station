// Independent check of the submitted house matrices on both sides of the
// LOD boundary. No WebGL context or scene patches. The camera, callbacks
// and instance buffers are those used in the real Namba test assembly.
import { Frustum, Matrix4, OrthographicCamera, Sphere } from 'three';
import { createCabCamera } from '../../src/render/camera';
import { EventBus } from '../../src/core/events';
import plan from '../../src/world/field/osaka-south-lots.json';
import assert from 'node:assert/strict';

export function visibility(c,canonical) {
  const {scene,route,camera}=c;
  const low=!!process.env.LITE;
  const step=+(process.env.LOD_STEP??2.51);
  const tag=(a:Float32Array,i:number)=>a[i+12]+a[i+14]*524288;
  const sets=[],sites=[];
  const bounds=new Sphere(),frustum=new Frustum(),projection=new Matrix4();
  const previous=new Uint8Array(plan.sites.length),now=new Uint8Array(previous.length);
  const sun=new OrthographicCamera();
  for(const [id,name] of plan.names.entries()){
    const shell=scene.getObjectByName('osaka-Shell_OS_'+name);
    const detail=scene.getObjectByName('osaka-Detail_OS_'+name);
    assert(!!shell&&!!detail!==low,name);
    const keys=new Map();
    const rows=plan.sites.filter(r=>r[7]===id);
    assert.equal(shell.count,rows.length);
    const m=new Matrix4();
    for(const [i,site] of rows.entries()){
      shell.getMatrixAt(i,m);
      const [s,l,w,d,,,h]=site;
      const k=tag(shell.instanceMatrix.array,16*i);
      assert(!keys.has(k));
      keys.set(k,sites.length);
      const centre=canonical.track.at(s,l,0);
      centre.y=m.elements[13]+h*.5;
      sites.push({s,l,centre,h,radius:Math.hypot(w,d,h)*.5});
    }
    sets.push({shell,detail,keys});
  }
  const stops=route.stations.filter(t=>['新今宮','住ノ江'].includes(t.name));
  assert.equal(stops.length,2);
  const [start,end]=stops.map(t=>t.stopS);
  assert(end>start);
  let comparisons=0;
  function collect(mesh,keys,bit) {
    if(!mesh)return 0;
    assert.equal(mesh.visible,!!mesh.count);
    const data=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count;i++){
      const idx=keys.get(tag(data,i*16));
      assert(idx!==undefined&&!(now[idx]&bit));
      if(bit===2)assert.equal(now[idx],1);
      now[idx]|=bit;
    }
    return mesh.count;
  }
  const summary=[];
  const original=globalThis.matchMedia;
  function test(mode:number,width:number,height:number){
    const ctx={...c,events:new EventBus(),state:{...c.state,train:{...c.state.train}},
       cameraMode:mode?'outside':'cab'};
    globalThis.matchMedia=()=>({matches:width!==1100} as MediaQueryList);
    camera.aspect=width/height;camera.near=.1;camera.far=5000;
    camera.updateProjectionMatrix();
    const control=createCabCamera(ctx);
    ctx.events.emit('cameraMode',{mode:ctx.cameraMode,outsideVariant:mode-1});
    const row={mode,width,height,step,n:0,lots:0,peak:0,detail:0,close:0,visible:0,
      entries:0,exits:0,handoffs:0,releases:0,enteredAt:0,leftAt:Infinity,
      nearMin:Infinity,exitMin:Infinity,farNew:0,prePasses:0};
    let active=0;
    previous.fill(0);
    for(let index=0;index<=(end-start)/step;index++){
      const x=start+step*index;
      ctx.state.train.s=x;
      ctx.state.train.v=15;
      control.update(index*step/15);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(index%17===0){
        // The environment draws rain depth before the colour pass.
        scene.onBeforeRender(null,scene,sun);
        row.prePasses++;
      }
      scene.onBeforeRender(null,scene,camera);
      now.fill(0);
      let count=0,detail=0,visible=0;
      for(const set of sets){
        count+=collect(set.shell,set.keys,1);
        detail+=collect(set.detail,set.keys,2);
      }
      row.lots+=count;
      row.peak=Math.max(count,row.peak);
      row.detail+=detail;
      row.n++;
      for(let j=0;j<sites.length;j++){
        const site=sites[j];
        const d2=site.centre.distanceToSquared(camera.position);
        comparisons++;
        // Use a smaller envelope than the renderer and allow for its
        // 1.2 m update threshold. Check the entire interior of the loop.
        const r=site.radius;
        const d=Math.sqrt(d2)-r;
        const close=d2<110**2;
        if(close)row.close++;
        const range=(low?440:575)+Math.max(site.h-9,0)*6;
        if(d>range+14)continue;
        bounds.center.copy(site.centre);
        bounds.radius=r;
        const inView=frustum.intersectsSphere(bounds);
        if(close||(inView&&d<range-2)){
          if(!now[j])throw Error('Missing shell '+JSON.stringify([mode,width,index,x,site.s,site.l,d]));
          if(!low&&d<88&&!(now[j]&2))throw Error('Missing detail '+JSON.stringify([mode,width,index,x,site.s,site.l,d]));
        }
        if(!inView)continue;
        if(now[j]){
          row.visible++;visible++;
          if(index&&!previous[j]){
            row.entries++;
            row.nearMin=Math.min(row.nearMin,d);
            if(d>range-8)row.farNew++;
          }
        }
        if(index&&previous[j]&&!now[j]){
          row.exits++;
          row.exitMin=Math.min(row.exitMin,d);
        }
        if((now[j]&2)&&!(previous[j]&2)&&index&&previous[j]){
          row.handoffs++;
          row.enteredAt=Math.max(row.enteredAt,d);
        }
        if((previous[j]&2)&&!(now[j]&2)&&index&&now[j]){
          row.releases++;
          row.leftAt=Math.min(row.leftAt,d);
        }
      }
      previous.set(now);
      if(visible)active++;
    }
    assert(row.peak>50&&row.peak<plan.sites.length);
    assert(row.entries===row.farNew,JSON.stringify(row));
    // Mode 2 faces back over the moving train. Detail usually exits
    // that view. In the lateral formation view it can stay on throughout.
    assert(low?row.detail===0:row.detail>0);
    if(!low){
      if(mode===0)assert(row.handoffs>0,JSON.stringify(row));
      if(mode===2)assert(row.releases>0,JSON.stringify(row));
      assert(row.enteredAt<99.1&&row.leftAt>113.9,JSON.stringify(row));
    }
    for(const field of ['enteredAt','leftAt','nearMin','exitMin'])
      row[field]=Number.isFinite(row[field])&&row[field]!==0?+row[field].toFixed(2):null;
    summary.push({...row,active});
  }
  try{
    for(const [width,height] of [[1100,650],[393,798],[320,690],[844,390]])
      for(const mode of [0,2,3])test(mode,width,height);
  }finally{globalThis.matchMedia=original}
  return {low,comparisons,summary};
}
