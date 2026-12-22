import assert from 'node:assert/strict';
import * as T from 'three';
import {roundedSideDisplay,sideCornerRadius,sideSignLayout} from '../src/world/trains/side-displays';
import type {TrainKind} from '../src/route/types';
const keys=Object.keys(sideCornerRadius) as TrainKind[];
assert.equal(keys.length,6);
const ray=new T.Raycaster();
let tested=0;
for(const kind of keys)for(const head of [false,true]) for(const sign of sideSignLayout(kind,head,19.5)){
 const r=sideCornerRadius[kind]!;
 const {frame,panel}=roundedSideDisplay(sign.w,sign.h,r);
 assert.equal(roundedSideDisplay(sign.w,sign.h,r).panel,panel);
 for(const [w,h,radius,geo] of [[sign.w,sign.h,r,frame],[sign.w-.028,sign.h-.024,Math.max(.004,r-.012),panel]] as const){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox!;
  assert(Math.abs(max.x-min.x-w)<1e-6 && Math.abs(max.y-min.y-h)<1e-6,'dimensions changed');
  for(const side of [-1,1])for(const vertical of [-1,1]){
   const hit=(x:number,y:number)=>{ray.set(new T.Vector3(side*x,vertical*y,1),new T.Vector3(0,0,-1));return ray.intersectObject(m).length;};
   assert.equal(hit(w/2-radius*.10,h/2-radius*.10),0,'all four corners rounded');
   assert(hit(w/2-radius*.70,h/2-radius*.70),'rounded edge clipped too far');
   assert(hit(0,h/2-.001),'center edge retained');
   tested++;
  }
 }
 const position=panel.attributes.position,uv=panel.attributes.uv;
 for(let i=0;i<position.count;i++){
  assert(Math.abs(uv.getX(i) - (.5+position.getX(i)/(sign.w-.028))) <1e-6);
  assert(Math.abs(uv.getY(i) - (.5+position.getY(i)/(sign.h-.024))) <1e-6);
 }
}
console.log({variants:keys.length,checks:tested,centerTextUV:'unchanged'});
