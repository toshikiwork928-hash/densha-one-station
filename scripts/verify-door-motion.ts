import assert from 'node:assert/strict';
import * as T from 'three';
import { DOOR_CLOSE_TIME } from '../src/core/config';
import { aiClosingDoors, aiFinishingDoors, dwellingDoors, openingDoors, playerClosingDoors } from '../src/core/door-motion';
import { createStation } from '../src/audio/station';
import { animatePassengerDoors } from '../src/world/trains/door-motion';
import { paint8300Side } from '../src/world/trains/c8300-sheets';
import { paintClassicSide } from '../src/world/trains/classic-surface';
import { paintNewLiverySide } from '../src/world/trains/c1000';
import { paint9000Side } from '../src/world/trains/c9000';
import { paint8000Side } from '../src/world/trains/c8000';
import { paint2300Side } from '../src/world/trains/c2300';
import { paint30000Side } from '../src/world/trains/c30000';
import { paint12000Side } from '../src/world/trains/c12000';
import { paintSouthernSide } from '../src/world/trains/southern';
import { paintLimitedSide } from '../src/world/trains/limited';
import { paintRapitNambaSide } from '../src/world/trains/rapit-namba-side';
import { paint281Side } from '../src/world/trains/jr281-skin';
import type { SheetMaps } from '../src/world/trains/common';

const samples=[0,.25,.5,.75,1].map(p=>playerClosingDoors(2+p*1.1));
assert.deepEqual(samples.map(p=>Math.round(p*1000)),[1000,844,500,156,0]);
assert.equal(playerClosingDoors(1.9),1);
assert.equal(playerClosingDoors(DOOR_CLOSE_TIME),0);
assert.equal(openingDoors(.1),0);assert.equal(openingDoors(1.3),1);
assert.equal(aiFinishingDoors(0),1);assert.equal(aiFinishingDoors(1.2),0);
assert.equal(dwellingDoors(2,2),1);assert.equal(dwellingDoors(2,0),0);
assert(aiClosingDoors(.5) > 0 && aiClosingDoors(.5)<1);

const timings:[string,number][]=[];
const sink:any=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:
 k==='getImageData'||k==='createImageData'?(_x:number,y:number,w:number,h:number)=>({width:w||_x,height:h||y,data:new Uint8ClampedArray((w||_x)*(h||y)*4)}):sink,
 apply:()=>sink,set:()=>true});
const core:any={ac:{currentTime:50,createGain:()=>sink,createBiquadFilter:()=>sink,createDelay:()=>sink},sfx:sink,tone(){},
 noiseSrc(_:unknown,t?:number){if(t!=null)timings.push(['slide',t-50]);return sink;}, burst(_:unknown,p:any){timings.push(['contact',p.when-50]);}};
const station=createStation(core,{hiss(t:number){timings.push(['air',t-50]);}} as any);
station.door(false);
assert.deepEqual(timings.map(([s,t])=>[s,Math.round(t*1000)]),[['air',1900],['slide',2000],['contact',3100],['contact',3100]]);
timings.length=0;
station.door(true);
assert.deepEqual(timings.map(([s,t])=>[s,Math.round(t*1000)]),[['air',100],['slide',200],['contact',1300],['contact',1300]]);

Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>sink})}});
const { paint225Side } = await import('../src/world/trains/jr-225-5000');
const specs: [string,(head:boolean,open:boolean)=>SheetMaps,number][]=[
 ['8300',(h,o)=>paint8300Side(19.5,3.84,h,o),0],
 ['7100',(h,o)=>paintClassicSide('7100',19.5,h,o),0],
 ['7169F',(h,o)=>paintClassicSide('7169F',19.5,h,o),0],
 ['6300',(h,o)=>paintClassicSide('6300',19.5,h,o),0],
 ['1000',(h,o)=>paintNewLiverySide('1000',19.5,h,o),0],
 ['2000',(h,o)=>paintNewLiverySide('2000',17.5,h,o),0],
 ['2300',(h,o)=>paint2300Side(17.5,h,o),0],
 ['30000',(h,o)=>paint30000Side(17.5,h,o),3],
 ['9000',(h,o)=>paint9000Side(19.5,h,o),0],
 ['8000',(h,o)=>paint8000Side(19.5,h,o),0],
 ['10000',(h,o)=>paintSouthernSide(19.5,h,o),3],
 ['12000',(h,o)=>paint12000Side(19.5,h,o),1],
 ['50000',(h,o)=>paintLimitedSide(19.5,h,o),4],
 ['50000 (なんば方)',(_h,o)=>paintRapitNambaSide(19.5,o),4],
 ['281',(h,o)=>paint281Side(h?1:2,o),2],
 ['225',(h,o)=>paint225Side(h,h,o),0],
];
const mat=(m:SheetMaps)=> new T.MeshStandardMaterial({map:m.map,roughnessMap:m.rm,metalnessMap:m.rm,emissiveMap:m.emissive});
for(const [name,paint,style] of specs)for(const head of [false,true]){
 const base=paint(head,false),data=paint(head,true);
 assert(data.passengerDoors?.length,name);
 for(const door of data.passengerDoors!) {
  assert.equal(door.motion?.style,style,name);
  const [u0,u1,v0,v1]=door.motion!.bounds;
  assert(u0>=0 && u0<door.u && door.u<u1 && u1<=1 && v1>v0 && v1<=1,name);
 }
 const closed=mat(base),opened=mat(data);opened.userData={passengerDoors:data.passengerDoors,doorsOpen:true};
 for(const flipped of [true,false])for(const side of ['L','R'] as const) {
  const shell=new T.Mesh(new T.BoxGeometry(), [closed,closed]);
  let resource:T.Material|undefined;
  const set=animatePassengerDoors(shell,closed,()=>opened,flipped,m=>resource=m);
  const at=(side==='L')===flipped?0:1;
  set(true,side);assert.equal(shell.material[at],opened);
  set(false,side,.75);
  assert.equal(shell.material[1-at],closed);assert.equal(shell.material[at],resource);
  assert.equal(shell.material[at].userData.doorsOpen,false);
  const shader:any={uniforms:{}, fragmentShader:['map','roughnessmap','metalnessmap','emissivemap'].map(n=>'#include <'+n+'_fragment>').join('\\n')};
  resource!.onBeforeCompile(shader,null as any);
  assert.equal(shader.uniforms.doorOpenAmount.value,.75);
  assert.equal((shader.fragmentShader.match(/doorLeaf.y > 0.5 \?/g)??[]).length,4);
  set(false,side,.25);
  assert.equal(shader.uniforms.doorOpenAmount.value,.25);
  set(false);assert(shell.material.every(m=>m===closed));
  const missing = new T.MeshStandardMaterial();
  const fallback = animatePassengerDoors(shell, missing, () => opened, flipped);
  fallback(true,side,.75); assert.equal(shell.material[at],missing);
  fallback(true,side,1); assert.equal(shell.material[at],opened);
  fallback(false,side,.95); assert.equal(shell.material[at],missing);
 }
}
console.log({closeTimeline:samples, headAndMidVariants:specs.length*2, sideFacingTests:specs.length*8});
