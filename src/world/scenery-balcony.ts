/** Existing gallery geometry, within the existing footprints. No new openings or
 * balconies are inferred from map labels. Existing wall, openings, balconies,
 * rail alignment, outer extent and floor height are passed by their owners. */
import { M, P, type GeoBatch } from './batch';
import { massTile } from '../render/suwa-materials';
export function balconyProfile(b:GeoBatch,zf:number,y0:number,w:number,units:number,panel:number,wall:number) {
  const box=(x:number,y:number,z:number,ww:number,h:number,d:number,color:number) =>
    b.add('body',P.box,M(x,y,z,0,ww,h,d),color);
  const bay=w/units;
  // Existing slab and parapet extents: -1.32<=z-zf<=0, 0<=y-y0<=1.08.
  box(0,y0+.065,zf-.65,w,.13,1.3,0xcdc9bf);
  // The underslung beam fills the floor edge under the parapet.
  box(0,y0+.095,zf-1.23,w,.17,.175,wall);
  box(0,y0+.385,zf-1.248,w,.52,.10,panel);
  box(0,y0+.993,zf-1.284,w,.061,.065,0x777b7a);
  for(let i=1;i<units;i++){
    const x=i*bay-w/2;
    box(x,y0+.795,zf-1.262,.045,.36,.075,0x838680);
  }
  for(const x of [-w/2+.083,w/2-.083])
    box(x,y0+.49,zf-.66,.165,.89,1.24,wall);
}
export function gallerySupports(b:GeoBatch,zf:number,y0:number,w:number,units:number,rail:number){
  for(let i=1;i<units;i++){
    const x=i*w/units-w/2;
    b.add('body',P.box,M(x,y0+.94,zf-1.29,0,.057,.63,.09),rail);
  }
}
export function railFacingWall(dx: number, dz: number, ry: number): number {
  const x=dx*Math.cos(ry)-dz*Math.sin(ry), z=dx*Math.sin(ry)+dz*Math.cos(ry);
  return Math.abs(x)>Math.abs(z) ? (x<0?1:3) : (z<0?0:2);
}

export function representativeBalcony(b: GeoBatch, face: number, w: number, d: number, H: number, floors: number, wall: number, variant: number) {
  const side=face%2===1, sign=face<2?-1:1, length=side?d:w, edge=side?w/2:d/2;
  const yaw=side?sign*Math.PI/2:sign<0?Math.PI:0;
  const tx=Math.cos(yaw), tz=-Math.sin(yaw), nx=Math.sin(yaw), nz=Math.cos(yaw);
  const fh=H/floors, recess=Math.min(.98,edge*.27), bays=Math.min(5,Math.max(2,Math.round(length/4.8)));
  const bw=length/bays, rail=variant%4===0?0x9da6aa:variant%4===1?0x96918a:variant%4===2?0xb0b0a2:0x858c8d;
  const plane=(u:number,y:number,fromEdge:number,a:number,h:number,col:number,tile?:number) => {
    b.add(tile===undefined?'body':'buildingMass',P.plane,
      M(tx*u+nx*(edge-fromEdge),y,tz*u+nz*(edge-fromEdge),yaw,a,h,1),col,
      tile===undefined?undefined:massTile(tile));
  };
  const box=(u:number,y:number,fromEdge:number,a:number,h:number,depth:number,col:number) =>
    b.add('body',P.box,M(tx*u+nx*(edge-fromEdge),y,tz*u+nz*(edge-fromEdge),yaw,a,h,depth),col);

  plane(0,fh/2,0,length,fh,0xd0c9b9,3); // 1階はバルコニーを作らず、基礎と入口の帯。
  if (face===0) {
    plane(0,1.25,-.005,Math.min(3.6,length*.25),2.32,0x48515a);
    box(0,2.48,.24,Math.min(4.5,length*.31),.15,.48,0x92948c);
  }
  const firstFullHeight=(variant%3===0);
  for(let f=1;f<floors;f++) {
    const y0=f*fh;
    // 通路床（中まで届く。正面の細い梁は窓を塞がない）
    box(0,y0+.09,recess/2,length,.18,recess,0xbebcb1);
    box(0,y0+fh-.09,recess/2,length,.18,recess,0xa3a098);
    plane(0,y0+fh*.5,recess,length,fh,0x98938a,2);
    for(let c=0;c<bays;c++) {
      const u=(c+.5-bays/2)*bw, interior=bw-Math.min(.46,bw*.20);
      const pale=(c+f+variant)%5===0, glass=pale?0x78858c:0x566066;
      // ガラスとカーテンはレールより一段奥。袖壁以下に収まる。
      plane(u,y0+1.15,recess-.013,interior*.79,1.73,0x3f443f);
      plane(u-.027,y0+1.15,recess-.024,interior*.70,1.58,glass);
      plane(u+interior*.135,y0+1.15,recess-.028,interior*.22,1.53,pale?0xaba79a:0x737570);
      plane(u,y0+1.15,recess-.035,.05,1.62,0xaead9d);
      const hRail=firstFullHeight?.72:.48;
      box(u,y0+.325+hRail*.5,.092,interior,hRail,.09,rail);
      if (!firstFullHeight) {
        box(u,y0+1.07,.09,interior,.075,.12,0x797c7a);
        box(u-interior*.22,y0+.92,.09,.038,.25,.071,0x797c7a);
        box(u+interior*.22,y0+.92,.09,.038,.25,.071,0x797c7a);
      }
      box(u-bw/2+.095,y0+fh/2,recess/2,.19,fh-.28,recess,wall);
      if((f*7+c*3+variant)%11===0)
        box(u+interior*.31,y0+.45,recess-.19,.31,.47,.27,0xbabab2);
    }
    box(length/2-.095,y0+fh/2,recess/2,.19,fh-.28,recess,wall);
  }
}

export function residentialCandidate(type:string,w:number,d:number,floors:number,railGap:number): boolean {
  const L=Math.max(w,d), S=Math.min(w,d);
  return type==='a' && floors>=4 && floors<=8 && S>=7.5 && L>=12 && L<=55
    && L/S<=3.45 && w*d>=148 && railGap>=14 && railGap<=95;
}
