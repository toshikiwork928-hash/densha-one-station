import assert from 'node:assert/strict';
import {GeoBatch} from '../src/world/batch';
import {add7100Cooler} from '../src/world/trains/c7100-roof';
import {buildClassicBody} from '../src/world/trains/classic-body';
import {CROWN_TOP_7100} from '../src/world/trains/c7100-cab';
import {pantographPositions} from '../src/world/trains/pantograph-layout';
const L=19.5,zf=-L*.5,roof=CROWN_TOP_7100,eps=2e-5;
const b=new GeoBatch();
add7100Cooler(b,0,roof);
const ref=b.geometry('paint')!;
ref.computeBoundingBox();
assert(Math.abs(ref.boundingBox!.min.z+ref.boundingBox!.max.z)<eps);
assert(Math.abs(ref.boundingBox!.max.z-ref.boundingBox!.min.z-1.38*.91)<eps);
const template=ref.getAttribute('position');
function equalCoolerAt(g:ReturnType<typeof buildClassicBody>['paint'],z:number){
 const p=g.getAttribute('position'), n=g.getAttribute('normal'), c=g.getAttribute('color'),rn=ref.getAttribute('normal'),rc=ref.getAttribute('color');
 for(let i=0;i+template.count<=p.count;i++){
  if(Math.abs(template.getX(0)-p.getX(i))>eps||Math.abs(template.getY(0)-p.getY(i))>eps||Math.abs(template.getZ(0)+z-p.getZ(i))>eps)continue;
  let ok=true;
  for(let j=0;j<template.count;j++){
   const v=i+j;
   if(Math.abs(template.getX(j)-p.getX(v))>eps||Math.abs(template.getY(j)-p.getY(v))>eps||Math.abs(template.getZ(j)+z-p.getZ(v))>eps||
    Math.abs(rn.getX(j)-n.getX(v))>eps||Math.abs(rn.getY(j)-n.getY(v))>eps||Math.abs(rn.getZ(j)-n.getZ(v))>eps||
    rc.getX(j)!==c.getX(v)||rc.getY(j)!==c.getY(v)||rc.getZ(j)!==c.getZ(v)){ok=false;break;}
  }
  if(ok)return true;
 }
 return false;
}
const specs=[['7100','commuter-old',[2,4]],['7169F','commuter-7100-restored',[4]],['6300','commuter-6300',[2,4,6]]] as const;
let cars=0,coolers=0;
for(const [variant,kind,counts] of specs) for(const count of counts)for(const direction of [false,true])for(let index=0;index<count;index++){
 const head=index===0||index===count-1,pan=pantographPositions(kind,count,index,direction,L),car=buildClassicBody(variant,head?'head':pan.length?'pan':'mid',L,pan);
 const first6300=head&&variant==='6300';
 const centres=variant!=='6300'&&head?[zf+1.74,zf+5.28,-2.99,-.75,1.5,3.76,6.02,8.28]:[-8.4,-6,-3.6,-1.2,1.2,3.6,6,8.4];
 const expected=centres.filter(z=>!(first6300&&z< -8)&&!pan.some(p=>Math.abs(z-p)<1.6));
 if(first6300)expected.unshift(zf+1.25);
 for(const z of expected){assert(equalCoolerAt(car.paint,z),`${variant} ${count}car ${direction} ${index} at ${z}: not identical`);coolers++;}
 cars++;
}
console.log({cars,coolers,templateVertices:template.count,sharedWidth:ref.boundingBox!.max.z-ref.boundingBox!.min.z});
