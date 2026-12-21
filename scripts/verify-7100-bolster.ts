import assert from 'node:assert/strict';
import * as T from 'three';
import {buildClassicBody} from '../src/world/trains/classic-body';
import {build8300} from '../src/world/trains/c8300';
import {buildNewLiveryCar} from '../src/world/trains/c1000';
import {build9000Car} from '../src/world/trains/c9000';
import {build8000Car} from '../src/world/trains/c8000';
import {build12000Car} from '../src/world/trains/c12000';
import {build2300Car} from '../src/world/trains/c2300';
import {build30000Car} from '../src/world/trains/c30000';
import {buildLimitedCar} from '../src/world/trains/limited';
import {buildSouthernCar} from '../src/world/trains/southern';
import {hardware281} from '../src/world/trains/jr281-shape';
import {addUnderfloor} from '../src/world/trains/common';
import {GeoBatch} from '../src/world/batch';
import type {CarKind} from '../src/world/trains/common';

const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster();
function gap(mesh:T.Mesh,x:number,z:number) {
  ray.set(new T.Vector3(x,0,z),new T.Vector3(0,1,0));
  const hits=ray.intersectObject(mesh,false).map(h=>Math.round(h.point.y*10000)/10000);
  return [...new Set(hits)].filter(y=>y>=.45&&y<=1.07);
}
const near=(a:number,b:number)=>Math.abs(a-b)<.0002;
const models:[string,number,(k:CarKind)=>T.BufferGeometry][]=[
  ['7100',19.5,k=>buildClassicBody('7100',k,19.5,[]).paint],
  ['7169F',19.5,k=>buildClassicBody('7169F',k,19.5,[]).paint],
  ['6300',19.5,k=>buildClassicBody('6300',k,19.5,[]).paint],
  ['8300',19.5,k=>build8300(k,19.5,[]).paint],
  ['1000',19.5,k=>buildNewLiveryCar('1000',k,19.5,[]).paint],
  ['2000',17.5,k=>buildNewLiveryCar('2000',k,17.5,[]).paint],
  ['9000',19.5,k=>build9000Car(k,19.5,[]).paint],
  ['8000',19.5,k=>build8000Car(k,19.5,[]).paint],
  ['12000',19.5,k=>build12000Car(k,19.5,[]).paint],
  ['2300',17.5,k=>build2300Car(k,17.5,[]).paint],
  ['30000',17.5,k=>build30000Car(k,17.5,[]).paint],
  ['50000',19.5,k=>buildLimitedCar(k,19.5,[]).paint],
  ['10000',19.5,k=>buildSouthernCar(k,19.5,[]).paint],
  ['281',20.3,k=>((hardware281(k==='head',k==='pan',k==='head'?'head':'mid').getObjectByName('paint') as T.Mesh).geometry)],
  // The 225 constructor calls this exact shared geometry, with no further
  // truck additions in its roof/cab functions. The rest is unrelated shell.
  ['225',20.3,k=>{const b=new GeoBatch();addUnderfloor(b,20.3,k,{frame:0x414644,equip:0x626765,bogie:0x444845,frontCut:1.45,equipmentDetail:true});return b.geometry('paint')!;}],
];
for (const [name,len,geo] of models)for (const k of ['head','mid'] as const) {
 const g=geo(k),mesh=new T.Mesh(g,mat),z0=len*.5-2.6;
 for(const z of [-z0,z0]){
   const c=gap(mesh,0,z);
   const side=gap(mesh,.95,z+.32);
   const corrected=name==='7100'||name==='7169F';
   if(corrected){
      assert(c.some(y=>near(y,.771))&&c.some(y=>near(y,.961)),name+' centre pivot');
      assert(c.some(y=>near(y,.94))&&c.some(y=>near(y,1.06)),name+' underframe');
      assert(side.some(y=>near(y,.995)),name+' side bracket connects at floor');
   }
   console.log(name,k,z.toFixed(2),JSON.stringify(c),JSON.stringify(side));
 }
}
