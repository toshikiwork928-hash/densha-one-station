// 特急形（ラピート 50000系に寄せた架空塗装）: 光沢の濃い青・楕円の側窓・流線形の先頭部
// （鼻先の下半分は垂直、上は大きな弧で屋根へ。正面から見て丸い顔・中央の縦の稜線・窓の下の2つの膨らみ・外側の縁に縦3灯ずつ）
import * as THREE from 'three';
import { GeoBatch } from '../batch';
import { addRapitNose } from './rapit-nose';
import { addRapitRoof } from './rapit-roof';
import { rapitSections, RAPIT_BLUE, RAPIT_NOSE_LENGTH, RAPIT_TOP, RAPIT_WIDTH } from './rapit-profile';
import {
  Y0, addEndWall, addCrossArm, addUnderfloor, shellGeo, sideSheet,
  type CarKind, type CarParts, type Ring, type SheetMaps,
} from './common';

export const HW_L = RAPIT_WIDTH;
export const YTOP_L = RAPIT_TOP;
const HALF = rapitSections;
export const BLUE_L = RAPIT_BLUE;
const BLUE_CSS = '#183889';

/** open = 乗降口を開けた状態 */
export function paintLimitedSide(Lb: number, head: boolean, open = false): SheetMaps {
  const s = sideSheet(Lb, YTOP_L, 2048, 384), hz = Lb / 2;
  const grd = s.c.createLinearGradient(0, 0, 0, s.H);
  grd.addColorStop(0, '#1b3789'); grd.addColorStop(.55, BLUE_CSS); grd.addColorStop(1, '#15307b');
  s.base(grd, .35, .24);
  s.rect(-hz - 1, hz + 1, Y0, 1.16, '#163179', .35, .4); // 裾
  // Keep the existing door coordinates and boarding mask. Draw only on the
  // 50000 sheet: black seals, a dim cabin and broken reflections in each oval.
  const oval = (z:number,y:number,w:number,h:number,i:number) => {
    s.oval(z,y,w,h,'#0c1a35');
    const x=s.X(z),cy=s.Y(y),a=s.X(z+w)-x,b=cy-s.Y(y+h);
    for(const g of [s.c,s.e]) {
      g.save();g.beginPath();g.ellipse(x,cy,a,b,0,0,Math.PI*2);g.clip();
      const day=g===s.c;
      const fill=g.createLinearGradient(x-a,cy-b,x+a,cy+b);
      fill.addColorStop(0,day?'#668097':'#e1dbcd');
      fill.addColorStop(.38,day?'#364f63':'#8a827b');
      fill.addColorStop(.43,day?'#293d52':'#716962');
      fill.addColorStop(1,day?'#141f34':'#282624');
      g.fillStyle=fill;g.fillRect(x-a,cy-b,2*a,2*b);
      g.fillStyle=day?'#243546':'#58534a';
      for(const sign of [-1,1]) {
        const k=sign===1?(i%3)*.11:.17;
        g.fillRect(x+sign*a*.55-a*.46,cy+b*(.22+k),a*.91,b);
      }
      g.fillStyle=day?'rgba(198,216,229,.18)':'#9a9281';
      g.fillRect(x-a*.61,cy-b,a*.15,2*b);
      g.strokeStyle=day?'#879aab':'#0a0a0a';g.lineWidth=1.5;g.stroke();g.restore();
    }
  };
  const door = (zc: number, passenger = true) => {
    s.rect(zc - .42, zc + .42, 1.2, 3.1, '#151a46', .3, .5, .08);
    if (open && passenger) {
      s.passengerDoor(zc, 1.23,.78,3.07,4);
      s.glass(zc - .39, zc + .39, 1.23, 3.07, '', .02, ['#4a463e', '#23262b']);
      // 夜の発光: 上が明るく床へ向かって暗い車内。床と左右の縁は光らない
      s.emit(zc - .39, zc + .39, 1.23, 3.07, s.emitGrad(1.35, 3.07, '#ffffff', '#6a5e48'));
      s.emit(zc - .39, zc + .39, 1.23, 1.35, '#000');
      for (const sg of [-1, 1]) s.emit(zc + sg * .37 - .02, zc + sg * .37 + .02, 1.23, 3.07, '#000');
      return;
    }
    s.rect(zc - .39, zc + .39, 1.23, 3.07, BLUE_CSS, .35, .24, .07);
    oval(zc,2.55,passenger?.123:.161,.365,1);
    s.rect(zc+.24,zc+.273,1.985,2.183,'#8997a9',.23,.66,.012);
    s.rect(zc+.19,zc+.267,2.012,2.042,'#c3cbd3',.25,.59,.013);
    s.rect(zc-.38,zc+.38,1.22,1.244,'#8494a8',.29,.57);
    if(!passenger)for(const y of [1.54,2.76])s.rect(zc-.425,zc-.377,y,y+.105,'#485a75',.23,.62);
  };
  if (head) {
    // 50706号の先頭車。乗務員扉と車端の客用扉の間に楕円窓が11枚並ぶ。
    door(-hz + Lb * .259, false);
    door(-hz + Lb * .944);
    for (let i = 0; i < 11; i++) oval(-hz + Lb * (.326 + .0484 * i), 2.52, .36, .48, i);
  } else {
    const doorZ = -hz + 1.1;
    door(doorZ);
    const start = doorZ + 1.35, end = hz - .9;
    for (let i = 0; i < 10; i++) oval(start + (end - start) * i / 9, 2.52, .38, .49, i);
  }
  return s.textures();
}

export function buildLimitedCar(kind: CarKind, Lb: number, panZ: readonly number[]): CarParts {
  const hz = Lb / 2, head = kind === 'head';
  const b = new GeoBatch(), lit = new GeoBatch(), tl = new GeoBatch();
  const glows: THREE.Vector3[] = [];
  let rings: Ring[];
  if (head) {
    rings = [{ z: -hz + RAPIT_NOSE_LENGTH, inset: 0 }, { z: hz, inset: 0 }];
    addRapitNose(b, lit, tl, glows, hz);
  } else {
    rings = [{ z: -hz, inset: 0 }, { z: hz, inset: 0 }];
    addEndWall(b, -hz, HALF, YTOP_L, HW_L, BLUE_L);
  }
  const shell = shellGeo(HALF, rings, YTOP_L, Lb);
  addEndWall(b, hz, HALF, YTOP_L, HW_L, BLUE_L);
  addUnderfloor(b, Lb, kind, {support:'rapit', frame: 0x1b1d26, equip: 0x24262e, bogie: 0x202228, equipmentDetail: true, frontCut: head ? RAPIT_NOSE_LENGTH - 1.2 : 0 });
  addRapitRoof(b, hz, head, panZ.length > 0);
  for (const p of panZ) addCrossArm(b, p, YTOP_L - .02);
  return { shell, glass: b.geometry('glass') ?? undefined, paint: b.geometry('paint')!, head: lit.geometry('l') ?? undefined, tail: tl.geometry('l') ?? undefined, glows };
}
