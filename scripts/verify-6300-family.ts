import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildClassicBody} from '../src/world/trains/classic-body';
import {classicDoorStations,CLASSIC_WINDSCREENS,classicSideWindows} from '../src/world/trains/classic-windows';
import {BODY_WIDTH_FACTOR_7100, CROWN_TOP_7100, FOLD_7100, fold7100Corner, CORNER_7100_R} from '../src/world/trains/c7100-cab';
import {COOLER_7100_HEIGHT} from '../src/world/trains/c7100-roof';
const L=19.5,zf=-L/2;
const equal=(x:number,y:number,e=2e-5)=>assert.ok(Math.abs(x-y)<e,`${x} != ${y}`);
const pos=(g:THREE.BufferGeometry)=>g.getAttribute('position');
const old=buildClassicBody('7100','head',L,[zf+3.5]);
const steel=buildClassicBody('6300','head',L,[zf+3]);
for(const k of ['head','mid','pan'] as const) {
  const a=buildClassicBody('6300',k,L,k==='pan'?[0]:[]);
  a.shell.computeBoundingBox();
  equal(a.shell.boundingBox!.min.x,-1.37);equal(a.shell.boundingBox!.max.x,1.37);
  equal(a.shell.boundingBox!.max.y,CROWN_TOP_7100);
  if (k==='pan') {a.paint.computeBoundingBox();equal(a.paint.boundingBox!.max.y,5.226);}
}
assert.deepEqual(classicDoorStations(L,true,true),classicDoorStations(L,true,false));
// Different rear-equipment bay on the stainless car, same aperture outlines.
const windowDimensions=(stainless:boolean)=>classicSideWindows(L,true,true,stainless).map(({centre,...window})=>window);
assert.deepEqual(windowDimensions(true),windowDimensions(false));
assert.deepEqual(classicSideWindows(L,true,true,true).filter(w=>w.centre<0),classicSideWindows(L,true,true,false).filter(w=>w.centre<0));
for(const pane of CLASSIC_WINDSCREENS.filter(w=>w.kind==='windscreen')){
  equal(pane.top-pane.bottom,.70);equal(pane.half*2*BODY_WIDTH_FACTOR_7100,.66137931);
  assert((pane.half*2*BODY_WIDTH_FACTOR_7100)/(pane.top-pane.bottom)>.94);
}
for(const [family,car,y] of [['7100',old,3.10],['6300',steel,3.112]] as const){
  car.led!.computeBoundingBox();
  equal(car.led!.boundingBox!.min.y,y-.09);
  const jambGap=y-.112-(2.88+.042);
  assert(jambGap>.055 && jambGap<.085,`${family} window-to-roller housing gap`);
  const paneZ=(1.205-.505)*FOLD_7100;
  assert(paneZ>.24 && paneZ<.27);
  const f=pos(car.face!), n=car.face!.getAttribute('normal');
  for(const sign of [-1,1]){
    const exact :number[]=[];
    for(let i=0;i<f.count;i++){
      if(Math.abs(f.getX(i)-sign*.46*BODY_WIDTH_FACTOR_7100)<2e-5 && Math.abs(f.getY(i)-2.36)<2e-5)exact.push(n.getX(i));
    }
    if(family==="7100")assert(exact.some(x=>Math.abs(x)<.04));
    else assert(exact.length>=2); // Real inset jamb changes the central edge normal.
    assert(exact.some(x=>Math.abs(x)>.30));
  }
}
const p=pos(steel.paint), rgb=steel.paint.getAttribute('color');
const has=(y:number,zz:number,n=.015)=>{
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<.001&&Math.abs(p.getZ(i)-zz)<n)return true;
  return false;
};
assert(has(CROWN_TOP_7100+COOLER_7100_HEIGHT,zf+1.25-.645*.91));
assert(has(CROWN_TOP_7100+COOLER_7100_HEIGHT,zf+1.25+.645*.91));
assert(has(CROWN_TOP_7100-.076,zf+1.25-.69*.91));
assert(steel.paint.index===null && rgb.count===p.count);
assert(fold7100Corner(1.45,CORNER_7100_R).endZ>.59);
console.log('6300 shared exterior dimensions/door apertures, lamp/sign mounts, roof cooling and stainless parts verified');
