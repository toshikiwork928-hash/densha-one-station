import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { ROUTES } from '../src/route';
import { applyService } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { platformCameraFov, createCabCamera } from '../src/render/camera';
let mobile=true;
Object.assign(globalThis,{matchMedia:()=>({matches:mobile}),document:{
 createElement:()=>({setAttribute(){},hidden:false}),body:{appendChild(){},classList:{toggle(){}}}
}});
const dims=[[320,850],[360,800],[393,852],[844,390],[1160,720]];
for(const [w,h]of dims){
 const f=platformCameraFov(w/h,true),old=platformCameraFov(w/h,false);
 assert(old===53&&f>=53&&f<=72);
 if(w/h>=.9)assert.equal(f,53);
 console.log({w,h,fov:f,relativeSize:Math.tan(THREE.MathUtils.degToRad(53/2))/Math.tan(THREE.MathUtils.degToRad(f/2))});
}
for(const id of ['namba-up','namba-kishiwada-up','shiokaze','shiokaze-up','airport-up','airport-namba-up']){
 const route=structuredClone(ROUTES[id]),service=applyService(route,id.startsWith('airport')?'airport':'express'),track=buildTrack(route);
 for(const station of route.stations.filter(s=>['なんば','羽衣','堺','関西空港','泉大津'].includes(s.name)&&!s.pass)){
   const s=station.stopS;
   const state={train:{s,v:0}},events=new EventBus(),camera=new THREE.PerspectiveCamera(58,393/852,.1,5000);
   const ctx={route,track,service,state,events,camera,cameraMode:'outside'} as unknown as GameContext;
   const cam=createCabCamera(ctx); events.emit('cameraMode',{mode:'outside',outsideVariant:3});
   for(const [w,h]of dims){
    camera.aspect=w/h;camera.updateProjectionMatrix();
    // Four front corners, using the widest commuter body and a conservative projection.
    const projected=(mobileFlag:boolean)=>{
      mobile=mobileFlag;events.emit('cameraMode',{mode:'outside',outsideVariant:3});cam.update(5);camera.updateMatrixWorld();
      const corners=[-1.45,1.45].flatMap(x=>[1.43,4.22].map(y=>track.pathAt(s-.25,x,y).project(camera)));
      return [Math.min(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.x)),Math.min(...corners.map(p=>p.y)),Math.max(...corners.map(p=>p.y))].map(x=>Number(x.toFixed(3)));
    };
    const old=projected(false);const oldEye=camera.position.clone();const wide=projected(w<900);
    if (w/h >= .9) assert(camera.position.distanceTo(oldEye)<1e-6, 'desktop / landscape eye');
    const eye = camera.position.clone();
    state.train.s -= 3; cam.update(6); state.train.s = s;
    assert(camera.position.distanceTo(eye)<1e-6, 'platform eye must stay fixed as train moves');
    if(w/h<.9) assert(wide[0]>=-.95&&wide[1]<=.95, "front corners visible: "+[id,station.name,w,wide]);
    else assert.deepEqual(wide,old);
    console.log(id,station.name,w,h,{old,wide,eye:camera.position.toArray().map(x=>+x.toFixed(3))});
   }
 }
}
