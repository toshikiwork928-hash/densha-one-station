// Shared between the pilot and ground stations. Test the rendered train and actors.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../../src/core/context';
import { carLenOf } from '../../src/route/service';
import { lineHits } from '../../src/world/platform-clearance';
import { pilotBoarding, paintedDoorSill } from '../../src/world/scenery-pilot-boarding';
import type { pilotActors } from '../../src/world/scenery-pilot-actors';
import { buildCommuterCar, paintCommuterSide } from '../../src/world/trains/commuter';
import { placeCar } from '../../src/world/emu';

export const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>
  new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x,y,z),new THREE.Vector3(w,h,d));
export const horizontal=(bounds:THREE.Box3)=>({
  x0:bounds.min.x,x1:bounds.max.x,z0:bounds.min.z,z1:bounds.max.z,
});
const tri = new THREE.Triangle();
const matrix = new THREE.Matrix4();
export function triangles(mesh:THREE.Mesh,inv:THREE.Matrix4,fn:(t:THREE.Triangle)=>void){
  const {index,attributes:{position:p}} = mesh.geometry;
  const base = new THREE.Matrix4().multiplyMatrices(inv,mesh.matrixWorld);
  const count=mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
  for(let i=0;i<count;i++){
    if(mesh instanceof THREE.InstancedMesh){mesh.getMatrixAt(i,matrix);matrix.premultiply(base);}
    else matrix.copy(base);
    const vertex=(k:number,to:THREE.Vector3)=>to.fromBufferAttribute(p,index?index.getX(k):k).applyMatrix4(matrix);
    for(let k=0;k<(index?.count??p.count);k+=3){
      vertex(k,tri.a);vertex(k+1,tri.b);vertex(k+2,tri.c);
      fn(tri);
    }
  }
}

// Exercise actual drawn body positions and the game's painted commuter thresholds.
// Keep the train test separate from the normal-menu drives and from timetable QA.
export interface RecordedStop {
  error:number; duration:number;
  sill:(v:THREE.Vector3,opening:[THREE.Vector3,THREE.Vector3,THREE.Vector3,THREE.Vector3])=>void;
  planned:()=>void;
  finished:()=>void;
}
export function checkBoarding<Name extends string>(ctx:GameContext, names:Name[],
  plans:Record<Name,{obstacles:(number|string)[][]}>,stopBand=0,recorded?:(name:Name)=>RecordedStop) {
  const train=new THREE.Group();train.name='playerTrain';ctx.scene.add(train);
  const shut=new THREE.MeshStandardMaterial();
  const length=carLenOf('commuter-new'), count=4;
  const cars=Array.from({length:count},(_,i)=>{
    const head=i===0||i===count-1;
    const geo=buildCommuterCar('new',head?'head':'mid',length-.5,false,[],false).shell;
    const sheet=paintCommuterSide('new',length-.5,head,true,false);
    const open=new THREE.MeshStandardMaterial();
    open.userData.doorsOpen=true;open.userData.passengerDoors=sheet.passengerDoors;
    const car=new THREE.Group(),body=new THREE.Mesh(geo,[shut,shut]);
    body.name='train-shell';if(i===count-1)body.rotation.y=Math.PI;
    car.add(body);train.add(car);return {body,car,open};
  });
  const draw=pilotBoarding(ctx);
  const result=[];
  for(const name of names){
    const index=ctx.route.stations.findIndex(s=>s.name===name);
    const st=ctx.route.stations[index];
    const replay=recorded?.(name),stop=st.stopS+(replay?.error??0);
    const group=ctx.scene.getObjectByName('StationPilot_'+name)!;
    const inv=group.matrixWorld.clone().invert();
    const obs=plans[name].obstacles.map(row=>{
      const [x,z,w,d]=row.slice(1).map(Number);
      return horizontal(box(x,0,z,w,2,d));
    });
    let doors=0,samples=0,moving=0;
    cars.forEach(({body,car,open},i)=>{
      const at=stop-length*(i+.5);
      const side=(st.platform.side==='R')!==(i===count-1);
      body.material=side?[open,shut]:[shut,open];
      // Where requested, place the real car at both ends of the stopping band
      // as well. Finish at the exact marker for the subsequent boarding run.
      for(const offset of stopBand ? [-stopBand,stopBand,0] : [0]){
        const centre=at+offset;
        placeCar(car,ctx.track.pathAt(centre+length*.36,0,.38),ctx.track.pathAt(centre-length*.36,0,.38));
        body.updateWorldMatrix(true,false);
        for(const door of open.userData.passengerDoors){
          const sill=paintedDoorSill(body.geometry,side?0:1,door);
          assert(sill);sill.applyMatrix4(body.matrixWorld).applyMatrix4(inv);
          assert(Math.abs(sill.z)<(st.platform.to-st.platform.from)/2);
          assert(!obs.some(o=>lineHits(sill,sill,o,.72)),name+' door threshold obstructed at '+offset);
          if(offset)continue;
          doors++;
          if(replay){
            // Re-project the four UV corners of the opening on the actual
            // shell. They are distinct from the reported centre of its sill.
            assert(door.motion);
            const [l,r,b,t]=door.motion.bounds;
            const corner=(u:number,v:number)=>{
              const p=paintedDoorSill(body.geometry,side?0:1,{u,v});
              assert(p);return p.applyMatrix4(body.matrixWorld).applyMatrix4(inv);
            };
            replay.sill(sill,[corner(l,b),corner(r,b),corner(l,t),corner(r,t)]);
          }
        }
      }
    });
    ctx.camera.position.copy(ctx.track.pathAt(stop-36,6,2));
    const state=ctx.state;
    Object.assign(state,{target:index,t:0,state:'dwell',doors:'open',dwellT:replay?.duration??24});
    state.train.s=stop;state.train.v=0;
    ctx.events.emit('reset',undefined as never);
    ctx.events.emit('doorOpen',{index,station:st});
    let p:THREE.Vector3;
    // A boarding pass only places and walks passengers. Fail if it starts
    // depending on any other operation that this position probe cannot model.
    const unexpected=():never=>assert.fail('unexpected actor operation during boarding');
    const actors:ReturnType<typeof pilotActors>={
      group:new THREE.Group(),begin:unexpected,end:unexpected,car:unexpected,
      place(v:THREE.Vector3){p=v.clone().applyMatrix4(inv);},
      walk(_coat:number,_stride:number,swing:number){
        samples++;
        if(swing>0)moving++;
        for(const o of obs)assert(!lineHits(p,p,o,.34),name+' body '+JSON.stringify([p.toArray(),o]));
      },
    };
    const frames=Math.floor((replay?.duration??12)*10);
    for(let i=0;i<=frames;i++){
      state.t=i/10;
      if(replay)state.dwellT=replay.duration-state.t;
      draw(actors,state.t);
      if(!i)replay?.planned();
    }
    replay?.finished();
    assert(samples>0&&doors===16);
    result.push({name,doors,samples,moving});
  }
  train.removeFromParent();
  return result;
}
