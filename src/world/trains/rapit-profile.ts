// Local coordinates in metres. +Z runs from the tip back towards the gangway.
// Cross sections measured by eye from the front, flank and three-quarter references.
// Keep the original game's width, roof height and assembly station at 4.55 m.
import { MathUtils, Vector3 } from 'three';
import type { V2 } from './common';
export const RAPIT_NOSE_LENGTH = 4.55;
export const RAPIT_BLUE = 0x183889;
export const RAPIT_TOP = 3.86;
export const RAPIT_WIDTH = 1.42;
const { lerp, clamp, smoothstep } = MathUtils;

// height | half breadth | centre setback | width of half spine | inner edge of lamp
// rail (x,z) | slope of the face | curvature | setback at the side tangent.
// The waist of the two cheek bowls is swept back, while the stem stays nearly vertical.
const rows = [
  [.260,1.245,-.084,.187,1.145,1.862,.71,.24,2.49],
  [.500,1.265,-.069,.183,1.160,1.851,.71,.24,2.46],
  [.900,1.294,-.006,.176,1.170,1.849,.72,.24,2.43],
  [1.05,1.305, .029,.174,1.176,1.850,.72,.24,2.41],
  [1.22,1.327, .063,.166,1.184,1.865,.74,.24,2.39],
  [1.39,1.349, .108,.155,1.184,1.891,.76,.26,2.37],
  [1.51,1.363, .139,.146,1.130,1.917,.80,.29,2.35],
  [1.64,1.377, .171,.136,1.082,1.969,.84,.32,2.34],
  [1.79,1.395, .196,.123,1.114,2.039,.73,.42,2.38],
  [2.04,1.414, .255,.101,1.187,2.153,.38,.69,2.47],
  [2.29,1.420, .332,.075,1.232,2.260,.09,.95,2.59],
  [2.49,1.420, .408,.048,1.249,2.344,.02,1.04,2.68],
  [2.57,1.420, .447,.040,1.251,2.375,.02,1.05,2.72],
  [2.85,1.413, .585,.037,1.245,2.486,.02,1.06,2.83],
  [3.10,1.389, .758,.036,1.218,2.570,.02,1.06,2.92],
  [3.32,1.354, .962,.034,1.184,2.647,.02,1.05,3.00],
  [3.39,1.328,1.054,.034,1.168,2.671,.02,1.04,3.03],
  [3.48,1.283,1.186,.033,1.141,2.702,.02,1.02,3.07],
  [3.59,1.197,1.396,.031,1.066,2.755,.02, .98,3.12],
  [3.69,1.042,1.664,.027, .909,2.824,.03, .94,3.18],
  [3.77, .824,1.988,.022, .709,2.910,.04, .91,3.25],
  [3.82, .571,2.299,.016, .492,3.001,.05, .89,3.31],
  [3.85, .313,2.642,.009, .266,3.113,.05, .87,3.38],
  [3.86, .000,3.175,.000, .000,3.211,.05,.65,3.45],
];
export const rapitSections = rows.slice(3).map(([y,x]):V2=>[x,y]);
export const rapitRows = rows.flatMap(([y],i)=>{
  if (!i) return [y];
  const start=rows[i-1][0], count=Math.ceil((y-start)/.092);
  return Array.from({length:count},(_,j)=>lerp(start,y,(j+1)/count));
});

// Shape-preserving cubic slopes avoid a step at the collar or a ripple along the glazing.
const slopes=rows.map((r,i)=>r.map((v,k)=>{
  const a=rows[i-1], b=rows[i+1];
  const l=a?(v-a[k])/(r[0]-a[0]):0, h=b?(b[k]-v)/(b[0]-r[0]):0;
  return !a?h:!b?l:l*h<=0?0:2*l*h/(l+h);
}));
function section(y:number) {
  const i = Math.max(1,rows.findIndex(r=>r[0]>=clamp(y,.26,RAPIT_TOP)));
  const a=rows[i-1],b=rows[i],dy=b[0]-a[0],t=clamp((y-a[0])/dy,0,1);
  const v=a.map((p,k)=>lerp(p,b[k],t*t*(3-2*t))+dy*t*(1-t)*((1-t)*slopes[i-1][k]-t*slopes[i][k]));
  const [,w,d,stem,edge,lip,linear,curve,tangent]=v;
  return {w,d,stem,edge,lip,linear,curve,tangent};
}
export const sideWidth=(y:number)=>section(y).w;
// Signed cross-section stations on either side of the centre strip:
// 0..1 face, 1..2 band carrying three lenses, 2..3 corner fairing, 3..4 side.
export function rapitPoint(side:number,u:number,y:number) {
  const {w,d:setback,stem,edge,lip,linear,curve,tangent}=section(y);
  // Ease the extra 80 mm at the skirt into the unchanged cheek and glass.
  const d = setback - .08 * (1 - smoothstep(y, .30, 2.00));
  const fold=smoothstep(y,1.46,1.97)*(1-smoothstep(y,3.32,3.56));
  const step=lerp(.026,.050,fold);
  // The centre rib runs proud of the two rounded cheeks. At the sill it
  // projects in front of the glass, then blends back into the crown.
  const visor=.209*smoothstep(y,2.02,2.465)*(1-smoothstep(y,2.45,3.49));
  const front=d+.009*(1-smoothstep(y,2.41,2.57))+visor;
  if(u<0) return new Vector3(side*stem*(1+u),y,lerp(d,front,1+u));
  if(u<=1) {
    const f=linear*u+curve*u*u+(1-linear-curve)*u**4;
    // The return below each pane is a U-shaped crease on the same surface.
    // Its inner end rises to the sill. The ridge and the lamp ledge stay fixed.
    const turn=1.55+.86*(1-u)**4;
    const lobe=(1-(1-u)**8)*(1-u*u);
    const pocket=smoothstep(y,1.16,turn)*(1-smoothstep(y,turn,2.50));
    const hollow=lobe*(.392*pocket+.032*Math.exp(-(((y-turn)/.075)**2)));
    return new Vector3(side*lerp(stem,edge,u),y,lerp(front,lip,f)+hollow);
  }
  const railX=lerp(edge,w,lerp(.47,.908,fold));
  const railZ=lip+lerp((tangent-lip)*.37,-step,fold);
  if(u<=2){
    const t=u-1;
    return new Vector3(side*lerp(edge,railX,t),y,lerp(lip,railZ,t)-.012*Math.sin(Math.PI*t)*fold);
  }
  if(u<=3){
    const t=u-2, a=t*Math.PI/2;
    const z=lerp(railZ,tangent,lerp(1-Math.cos(a),t,fold));
    return new Vector3(side*lerp(railX,w,Math.sin(a)),y,z);
  }
  return new Vector3(side*w,y,lerp(tangent,RAPIT_NOSE_LENGTH,u-3));
}

export const WIND = { near:.006, far:.800, low:2.524, high:3.300 };
export const QUARTER = { near:.850, far:.947, low:2.557, high:3.281 };
export const LAMPS = [2.064,2.519,2.964] as const;
export const lensCenter=(side:number,y:number)=>rapitPoint(side,1.53,y);
