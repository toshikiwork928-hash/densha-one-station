import assert from 'node:assert/strict';
import { bandOutline7100, FRONT_ORANGE_7100, UPPER_ORANGE_7100, UPPER_BLUE_7100, LOWER_BLUE_7100, LOWER_ORANGE_7100, FRONT_BLUE_7100 } from '../src/world/trains/c7100-side';
import { add7100Cooler } from '../src/world/trains/c7100-roof';
import { GeoBatch } from '../src/world/batch';
import * as THREE from 'three';
const close=(a:number,b:number,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
for(const len of [19.5,20]) {
  const crew=-len/2+.046*len;
  const orange=bandOutline7100(len,crew,'orange'),blue=bandOutline7100(len,crew,'blue');
  close(LOWER_BLUE_7100[0],LOWER_ORANGE_7100[1]);
  close(FRONT_ORANGE_7100[1]-FRONT_ORANGE_7100[0],.09);
  close(UPPER_ORANGE_7100[1]-UPPER_ORANGE_7100[0],.09);
  close(FRONT_BLUE_7100[0]-FRONT_ORANGE_7100[1],.06);
  close(UPPER_BLUE_7100[0]-UPPER_ORANGE_7100[1],.06);
  const y=(pts:number[][], side:'upper'|'lower',z:number)=>{
    for(let j=1;j<pts.length;j++){
      const [a,b]=[pts[j-1],pts[j]];
      if(side==='lower'&&a[0]<b[0]&&z>=a[0]&&z<=b[0]||side==='upper'&&a[0]>b[0]&&z<=a[0]&&z>=b[0])
        return a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]);
    }
    throw Error('no edge');
  };
  const Z=(x:number)=>crew+(x-713.5)/(270/1.30);
  for(const px of [780,790,800,810]) {
    const z=Z(px);
    const orangeThickness=(y(orange,'upper',z)-y(orange,'lower',z))/Math.hypot(1,1.68);
    const blueThickness=(y(blue,'upper',z)-y(blue,'lower',z))/Math.hypot(1,1.68);
    close(orangeThickness,.09,.008);
    close(blueThickness,.39,.018);
  }
  assert(y(blue,'upper',Z(850))>3.39,'blue top already horizontal at traced location');
  assert(y(blue,'lower',Z(850))<3.02,'wide diagonal blue continues below top edge');
}
const b=new GeoBatch();add7100Cooler(b,0,3.84);const g=b.geometry('paint')!;
g.computeBoundingBox();const box=g.boundingBox!;
assert.ok(box.min.y<3.8 && box.max.y>4.16 && box.max.y<4.18);
assert.ok(box.max.z-box.min.z>=1.39 && box.max.z-box.min.z<1.42);
const p=g.getAttribute('position');assert.ok(p.count>100&&p.count<2000,'small geometry');
console.log('7100 traced stripe edges and trapezoid cooler check',p.count);
