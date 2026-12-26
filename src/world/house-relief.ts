import * as THREE from 'three';
import { M, P, basePart, type GeoBatch } from './batch';

// Co-planar bands with a single continuous UV. The darkening models
// occlusion near the sill course and eaves, independent of sun direction.
function siding(bottom=.56,top=.45) {
  const geo=new THREE.PlaneGeometry(1,1,1,3);
  const h=[1,.918,.115,0];
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const v=h[i>>1];
    position.setY(i,v-.5);uv.setY(i,v);
  }
  const part=basePart(geo);
  part.occlusion=Float32Array.from({length:part.count},(_,i)=>{
    const v=part.uv[2*i+1];
    return v>.99 ? top : v<.01 ? bottom : 1;
  });
  geo.dispose();
  return part;
}
export const houseSiding=siding(), houseLower=siding(.54,.82), houseUpper=siding(.89,.42);

// A single batched, bevelled reveal. Unit +Z points out from the wall.
// Reuse exactly the existing frame plane's bounds. No new window openings.
function jamb() {
  const positions:number[]=[];
  for(let j=0;j<4;j++){
    const point=(k:number,inner:boolean)=>{
      const h=inner ? .455 : .5;
      return [k===0||k===3?-h:h,k<2?-h:h,inner ? .004 : .058];
    };
    const k=(j+1)%4;
    positions.push(...point(j,false),...point(k,false),...point(k,true),
                   ...point(j,false),...point(k,true),...point(j,true));
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const part=basePart(geo);geo.dispose();
  return part;
}
export const houseJamb=jamb();

// Material and height changes at the storey break. The front door and
// downstairs tall windows remain below the band; no new land is occupied.
export function houseTrim(b:GeoBatch,w:number,d:number,wall:number,split:boolean,rearBays=false) {
  const tone=new THREE.Color(wall).multiplyScalar(.56).getHex();
  if(split){
    for(const sign of [-1,1]){
      b.add('body',P.plane,M(0,2.96,sign*(d*.5+.008),sign<0?Math.PI:0,w,.089,1),tone);
      b.add('body',P.plane,M(sign*(w*.5+.008),2.96,0,sign*Math.PI/2,d,.089,1),tone);
    }
  }
  // Eave skirts and side downpipes remain within the existing roof overhang.
  const H=.35+(split?5.5:2.75);
  for(const sign of [-1,1]){
    b.add('body',P.box,M(sign*(w*.5+.115),H-.093,0,0,.32,.146,d+.28),0x504b46);
    const x=sign*(w*.5+.077),z=-d*.41;
    b.add('body',P.box,M(x,H*.5,z,0,.094,H-.19,.105),0x7a746a);
    // An unobtrusive lower rain cap and clamp, batched with the shell.
    b.add('body',P.plane,M(x+sign*.052,.42,z,sign*Math.PI/2,.15,.09,1),0x43423e);
  }
  // In Tadaoka the left window occupies x=-.27*w. Keep the utility
  // between the existing bays, leaving the unwindowed elevations alone.
  const z=d*.5, x=rearBays ? 0 : -.29*w;
  b.add('body',P.box,M(x,1.35,z+.071,0,.49,.78,.16),0xadb1af);
  b.add('body',P.plane,M(x,1.44,z+.153,0,.28,.15,1),0x475052);
  b.add('body',P.plane,M(x, .60,z+.013,0,.064,.76,1),0x6f716f);
}
