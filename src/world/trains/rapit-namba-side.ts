import { paintLimitedSide, YTOP_L } from './limited';
import { Y0, type SheetMaps } from './common';

// Nankai 50000 sixth formation, both sides of Tc1 (50506); positions
// estimated as fractions of body length from the published side views:
// https://railfile.jp/nankai/car/1994/09/50506.html
// Tc2 (50706) keeps its 11 apertures and the approved head/body artwork.
const NAMBA_WINDOWS = [.336, .393, .449, .506, .562, .618, .674, .730];
const originalCenter = (i: number) => .326 + .0484 * i;

export function paintRapitNambaSide(length: number, open: boolean): SheetMaps {
  const sheets = paintLimitedSide(length, true, open);
  for (const texture of [sheets.map, sheets.rm, sheets.emissive]) {
    const canvas = texture.image as HTMLCanvasElement, {width:w, height:h}=canvas;
    const ctx = canvas.getContext('2d')!;
    const y = (metres: number) => (YTOP_L - metres) / (YTOP_L - Y0) * h;
    const x = (fraction: number) => Math.round(fraction * w);
    const top=Math.floor(y(3.0))-6, height=Math.ceil(y(2.04))+6-top;
    const radius=Math.ceil(.36*w/length)+6, span=radius*2+1;
    const first=x(originalCenter(0))-radius, last=x(originalCenter(10))+radius+1;
    // Take one readback. The first column is blank painted metal, matching
    // the vertical colour gradient immediately inboard of the first oval.
    const donor=x(.295), old=ctx.getImageData(donor,top,last-donor,height);
    const patch=ctx.createImageData(last-first,height);
    for (let row=0; row<height; row++) {
      const src=row*old.width*4, dst=row*patch.width*4;
      const fill=old.data.subarray(src,src+4);
      for(let i=0;i<patch.width;i++) patch.data.set(fill,dst+i*4);
      // Move only the original oval art, rubber rims and roughness/emission.
      // Both passenger openings and all bodywork outside the strip stay put.
      for(const [i,f] of NAMBA_WINDOWS.entries()) {
        const a=src+(x(originalCenter(i))-radius-donor)*4;
        const b=dst+(x(f)-radius-first)*4;
        patch.data.set(old.data.subarray(a,a+span*4),b);
      }
    }
    ctx.putImageData(patch,first,top);
    texture.needsUpdate=true;
  }
  return sheets;
}
