import * as THREE from 'three';
import { basePart, M, P, type GeoBatch } from '../batch';
import type { Route } from '../../route/types';

// Match physical station pairs, not line IDs. A through train may enter
// Senshu from either end. Keep the boundary stations' other sides untouched.
const corridor='堺 湊 石津川 諏訪ノ森 浜寺公園 羽衣 高石 北助松 松ノ浜 泉大津 忠岡 春木 和泉大宮 岸和田 蛸地蔵 貝塚 二色浜 鶴原 井原里 泉佐野'.split(' ');
export function senshuRange(route:Route) {
  const spans:[number,number][]=[];
  for(let i=1;i<route.stations.length;i++) {
    const a=route.stations[i-1], b=route.stations[i];
    const x=corridor.indexOf(a.name), y=corridor.indexOf(b.name);
    if (x<0 || y<0 || Math.abs(x-y)!==1) continue;
    const start=(a.platform.from+a.platform.to)/2, end=(b.platform.from+b.platform.to)/2;
    const last=spans.at(-1);
    if (last && last[1]===start) last[1]=end;
    else spans.push([start,end]);
  }
  return (s:number)=>spans.some(([a,b])=>s>=a&&s<b);
}

// A short ridge and four planar falls. Keep the tiles aligned to the eaves
// rather than wrapping a conical UV round the apex. Unit axis X = ridge.
function hipped(half:number) {
  const pos:number[]=[],uv:number[]=[];
  type Pt=[number,number,number];
  const a:Pt=[-.5,0,-.5],b:Pt=[.5,0,-.5],c:Pt=[.5,0,.5],d:Pt=[-.5,0,.5];
  const l:Pt=[-half,1,0],r:Pt=[half,1,0];
  const tri=(u:Pt,v:Pt,w:Pt,end=false)=>{
    for(const p of [u,v,w]) {
      pos.push(...p);uv.push((end?p[2]:p[0])+.5,p[1]);
    }
  };
  tri(a,l,r);tri(a,r,b);tri(d,c,r);tri(d,r,l);
  tri(a,d,l,true);tri(b,r,c,true);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const part=basePart(g);g.dispose();
  part.occlusion=Float32Array.from({length:part.count},(_,i)=>part.uv[i*2+1]>.5?1:.77);
  return part;
}
export const hipSections=[.12,.21,.29].map(half=>({part:hipped(half),half}));

// Geometry within the original overhang. Use the same material batch on
// mobile. A single silhouette for the cap and dark edge survives minification.
export function ridgeDetail(batch:GeoBatch,w:number,d:number,h:number,rise:number,ridgeX:boolean,hip:boolean,tone:number,full:boolean) {
  const len=(ridgeX?w:d)+.9, span=(ridgeX?d:w)+.9;
  const section=hipSections[len/span<1.16?0:len/span<1.53?1:2];
  const ry=ridgeX?0:Math.PI/2;
  const dark=new THREE.Color(tone).multiplyScalar(.45).getHex();
  const cap=new THREE.Color(tone).multiplyScalar(1.31).getHex();
  const length=hip?section.half*2*len:len;
  batch.add('body',P.box,M(0,h+rise+.053,0,ry,length,.154,.24),cap);
  if(hip) {
    // Conceal the open underside. All four lips use a reusable skirt, with
    // a closed soffit underneath. No frozen sun shadows.
    batch.add('body',P.box,M(0,h-.056,0,ry,len,.108,span),dark);
  } else {
    const a=Math.atan2(rise,span/2),sl=Math.hypot(rise,span/2);
    for(const sg of [-1,1])for(const fg of [-1,1]) {
      const x=fg*(len/2-.03),z=sg*span/4;
      batch.add('body',P.plane,M(ridgeX?x:z,h+rise/2-.033,ridgeX?z:x,
        ridgeX?fg*Math.PI/2:fg===1?0:Math.PI,sl-.22*Math.tan(a),.22,1,0,(ridgeX?1:-1)*sg*fg*a),dark);
    }
  }
  if(full) {
    for(const sign of [-1,1]) {
      const p=sign*(span/2-.058);
      batch.add('body',P.plane,M(ridgeX?0:p,h-.103,ridgeX?p:0,
        ridgeX?(sign>0?0:Math.PI):sign*Math.PI/2,len-.02,.14,1),dark);
    }
  }
  return section;
}

// Sill, skirting and gable ventilation fit in the eave projection. These
// components do not add a door, driveway, lot wall or a new window opening.
export function houseFinish(b:GeoBatch,w:number,d:number,h:number,rise:number,axis:boolean,gable:boolean,full:boolean) {
  for(const sign of [-1,1]) {
    const rx=sign*Math.PI/2, rz=sign===1?0:Math.PI;
    const x=(w/2+.054)*sign, z=(d/2+.054)*sign;
    b.add('body',P.plane,M(x,.09,0,rx,d+.10,.174,1),0x645f58);
    b.add('body',P.plane,M(0,.09,z,rz,w+.1,.174,1),0x645f58);
    if(gable && rise>.86) {
      const lon=(axis?w:d)/2-.018;
      const cap=(offset:number,y:number,length:number,height:number,col:number)=>
        b.add('body',P.plane,M(axis?sign*(lon+offset):0,h+y,axis?0:sign*(lon+offset),axis?rx:rz,length,height,1),col);
      cap(.004,rise*.36,.8,.265,0x625d57);
      cap(.012,rise*.36,.71,.195,0x31363a);
      if(full) cap(.022,rise*.36,.72,.039,0x807c73);
    }
    if(full) {
      for (const end of [-1,1]) {
        b.add('body',P.plane,M(sign*(w/2+.012),h/2,end*(d/2-.067),rx,.116,h-.2,1),0x89857f);
        b.add('body',P.plane,M(sign*(w/2-.067),h/2,end*(d/2+.012),end===1?0:Math.PI,.116,h-.2,1),0x89857f);
      }
    }
  }
}

// Sky and street bounce after sunset. A mixed batch can also contain station
// shops, glass and homes outside the corridor. Only marked opaque surfaces
// participate. Reuse the draw and the existing material's diffuse map and AO.
export function addSenshuBounce(group:THREE.Group) {
  const gain={value:0};
  const variants=new Map<THREE.Material,THREE.Material>();
  group.traverse(mesh=>{
    if(!(mesh instanceof THREE.Mesh) || (mesh.name!=='photoFacade' && mesh.name!=='photoRoof'))return;
    const g:THREE.BufferGeometry=mesh.geometry;
    const ranges:{tag:string;first:number;count:number}[]|undefined=g.userData.partRanges;
    if(!ranges?.some(r=>r.tag==='senshu-shell'))return;
    const mask=new Uint8Array(g.attributes.position.count);
    for(const r of ranges) if(r.tag==='senshu-shell')mask.fill(255,r.first,r.first+r.count);
    g.setAttribute('skyBounce',new THREE.BufferAttribute(mask,1,true));
    const others=ranges.filter(r=>r.tag!=='senshu-shell');
    if(others.length)g.userData.partRanges=others;
    else delete g.userData.partRanges;
    const base:THREE.Material=mesh.material;
    let mat=variants.get(base);
    if(!mat) {
      mat=base.clone();
      variants.set(base,mat);
      const prior=base.onBeforeCompile, key=base.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+'|senshu-sky-1';
      mat.onBeforeCompile=(shader,renderer)=>{
        prior.call(base,shader,renderer);
        shader.uniforms.senshuNight=gain;
        shader.vertexShader='attribute float skyBounce; varying float vBounce;\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBounce = skyBounce * (0.85 + 0.15 * normal.y);');
        shader.fragmentShader='varying float vBounce; uniform float senshuNight;\n'+
          shader.fragmentShader.replace('#include <lights_fragment_end>',`
            #include <lights_fragment_end>
            reflectedLight.indirectDiffuse += senshuNight * vBounce * diffuseColor.rgb
              * vec3(0.044, 0.057, 0.079);
          `);
      };
    }
    mesh.material=mat;
  });
  return (night:number,tunnel:number)=>{
    const dusk=THREE.MathUtils.smoothstep(night,.54,1);
    gain.value=dusk*(1-THREE.MathUtils.clamp(tunnel,0,1));
  };
}
