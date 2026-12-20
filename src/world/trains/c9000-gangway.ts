import * as T from 'three';
import { basePart, GeoBatch, M, P } from '../batch';

function rounded(p: T.Path, w: number, h: number, r: number) {
  const a = w / 2, b = h / 2;
  p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a,-b,a,-b+r);
  p.lineTo(a,b-r); p.quadraticCurveTo(a,b,a-r,b); p.lineTo(-a+r,b);
  p.quadraticCurveTo(-a,b,-a,b-r); p.lineTo(-a,-b+r); p.quadraticCurveTo(-a,-b,-a+r,-b);
}
function ring(w: number, h: number, r: number, thickness: number, depth: number) {
  const frame = new T.Shape(), hole = new T.Path();
  rounded(frame,w,h,r); rounded(hole,w-2*thickness,h-2*thickness,r-thickness);
  frame.holes.push(hole);
  return basePart(new T.ExtrudeGeometry(frame,{depth,bevelEnabled:false,curveSegments:7}));
}

const cache = new Map<boolean,T.BufferGeometry>();
/** 9501 and 9505 photos show bellows on the Namba cab; 9502 and 9506
 * show a shallow stainless door frame on the other end. Geometry only. */
export function gangway9000(folded: boolean) {
  let geo=cache.get(folded); if(geo)return geo;
  const b=new GeoBatch(), y=2.240;
  if(folded){
    b.add('gangway',ring(.936,2.12,.145,.048,.026),M(0,y,-.035),0x747471);
    b.add('gangway',ring(.943,2.13,.150,.038,.120),M(0,y,-.149),0x383936);
    for(let j=0;j<4;j++){
      const t=j/3;
      b.add('gangway',ring(.943+.023*t,2.13+.014*t,.153,.014,.013),M(0,y,-.056-.029*j),j%2===0?0x55524c:0x484944);
    }
    b.add('gangway',ring(.970,2.154,.165,.044,.015),M(0,y,-.168),0x292b2a);
    b.add('gangway',ring(.981,2.164,.170,.008,.010),M(0,y,-.164),0x696760);
    // The visible lifting clips are part of this bellows, not above the flush end.
    for(const x of [-.252,.252]){
      b.add('gangway',P.box,M(x,3.324,-.058,0,.074,.045,.055),0x70695b);
      b.add('gangway',P.box,M(x,3.333,-.091,0,.039,.013,.012),0x4c4940);
    }
  }else{
    b.add('gangway',ring(.886,2.098,.100,.037,.027),M(0,y,-.033),0xafb0aa);
    b.add('gangway',ring(.823,2.038,.076,.012,.013),M(0,y,-.034),0x535952);
  }
  geo=b.geometry('gangway')!;cache.set(folded,geo);return geo;
}
