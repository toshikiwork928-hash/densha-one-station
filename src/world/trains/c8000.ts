import { skin, cabInterior, doorThresholds, sideWindow, truckFinish } from './modern-car-finish';
// 南海8000系（後期車）。側面の車幅・機器位置は写真をゲームの20mピッチに合わせた近似。
// 8300系とは別のFRP前頭部、貫通扉を横切る帯、独立したスカート、外付け雨樋。
import * as THREE from 'three';
import { basePart, GeoBatch, M, P } from '../batch';
import {
  Y0, adder, addEndWall, addSingleArm, addUnderfloor, faceSheet,
  paintDoor, sideSheet, sweepBand, type CarKind, type CarParts, type V2,
} from './common';
import { continuousCommuterShell, commuterMetalSetback } from './modern-continuous-shell';
import { mergeLed } from './commuter';
import { add7100Gangway } from './c7100-cab';
import { windowSill } from './cab-glazing';

const HW = 1.415, TOP = 3.81, BLUE = '#344aa7', ORANGE = '#f39b2c';
const WIN: V2 = [1.975, 2.89];
const TINT: [string, string] = ['#7d9696', '#385051'];

export function paint8000Side(length: number, head: boolean, open = false) {
  const s = sideSheet(length, TOP), end = length / 2;
  const silver = s.c.createLinearGradient(0, 0, 0, s.H);
  silver.addColorStop(0, '#b6bbc3'); silver.addColorStop(.45, '#d6dadd');
  silver.addColorStop(.8, '#c4c7c8'); silver.addColorStop(1, '#b1b5b7');
  s.base(silver, .42, .69); skin(s,'8000');
  s.rect(-end, end, 3.36, TOP, '#b3b9bc', .53, .48);
  // 客室窓は戸間に幅広い2枚窓、車端は狭い1枚窓。先頭の第1扉だけ腰帯を引かない。
  const doors = [-7.02, -2.34, 2.34, 7.02];
  for (const d of doors) {
    paintDoor(s, d, 1.30, 2.997, WIN, '#c1c5c6', open, true);
    for (const edge of [-.68, .68]) s.rect(d + edge - .012, d + edge + .012, 1.13, 3.045, '#737c81');
    s.rect(d - .68, d + .68, 1.12, 1.16, '#858a8d');
    if (open) continue;
    for (const side of [-1, 1]) {
      const z = d + side * .325;
      s.cabGlass(z - .192, z + .192, ...WIN, '#8e9799', .10, TINT);
      s.rect(z - .127, z + .127, 2.16, 2.21, '#d6d9d6', .53, 0);
      s.rect(z - .127, z - .058, 2.16, 2.21, '#a24b4d');
    }
  }
  for (const z of [-4.68, 0, 4.68]) {
    s.cabGlass(z - .92, z + .92, ...WIN, '#798284', .13, TINT);
    sideWindow(s,'8000',z-.92,z+.92,...WIN,true);
    s.rect(z - .034, z + .034, WIN[0], WIN[1], '#bcc3c4', .41, .49);
    s.line(z + .035, WIN[0], z + .035, WIN[1], '#737e80', 1);
  }
  for (const z of head ? [end - .965] : [-end + .965, end - .965]) {
    s.cabGlass(z - .34, z + .34, ...WIN, '#798284', .13, TINT);
    sideWindow(s,'8000',z-.34,z+.34,...WIN);
  }
  if (head) {
    // 銀色の前頭部、乗務員室扉と帯が立ち上がる通路側の壁。
    s.rect(-end, -end + .56, Y0, TOP, '#e3e6e7', .37, .25);
    s.rect(-end + .555, -end + .573, Y0, 3.55, '#858c92');
    paintDoor(s, -end + .91, .54, 3.00, [2.21, 2.895], '#c9ced0', false, false);
    sweepBand(s, length, [1.405, 1.49], [3.03, 3.093], -end + .95, .605, ORANGE, .38, .1);
    sweepBand(s, length, [1.54, 1.94], [3.13, 3.275], -end + .90, .605, BLUE, .38, .13, -.13);
    // 8104の写真では斜帯は乗務員扉の板金だけを通り、ガラスには乗らない。
    s.cabGlass(-end + .76, -end + 1.06, 2.21, 2.895, '#5a6067', .03);
    s.emit(-end, -end + 1.3, Y0, TOP, '#000');
    for (const dz of [.62, 1.20]) s.rect(-end + dz, -end + dz + .022, 1.17, 3.004, '#666d72');
    s.rect(-end + 1.055, -end + 1.15, 1.89, 1.925, '#dbe0e0');
  } else {
    s.rect(-end, end, 3.03, 3.093, ORANGE, .38, .1);
    s.rect(-end, end, 3.13, 3.275, BLUE, .38, .13);
  }
  const low = (start: number, stop: number) => {
    if (stop <= start) return;
    s.rect(start, stop, 1.565, 1.626, BLUE, .34, .13);
    s.rect(start, stop, 1.47, 1.532, ORANGE, .36, .12);
  };
  let start = head ? -5.02 : -end;
  for (const d of doors) {
    if (d < start) continue;
    low(start, d - .681);
    if (!open) { low(d - .64, d - .018); low(d + .018, d + .64); }
    start = d + .681;
  }
  low(start, end);
  for (const z of [-4.2, 4.2]) s.rect(z - .046, z + .046, 3.15, 3.25, '#263343', .27, .3, .03);
  doorThresholds(s,doors,1.30,2.997);
  return s.textures();
}

export function paint8000Face() {
  const s = faceSheet(HW, TOP);
  s.base('#e6e7e9', .39, .21); skin(s,'8000',true);
  for (const side of [-1, 1]) {
    const x = (w: number) => w * side;
    s.poly([[x(.478), 1.94], [x(1.262), 1.94], [x(1.262), 3.385], [x(1.24), 3.456],
      [x(1.19), 3.528], [x(1.10), 3.563], [x(.478), 3.635]], '#1d2029', .28, .14);
    s.cabGlass(x(.504), x(1.225), 2.222, 3.149, '', .012, ['#415450', '#202b31']);
    s.rect(x(.53), x(1.20), 3.222, 3.50, '#101318', .32, .05, .02);
    s.rect(x(.51), x(1.224), 3.02, 3.15, 'rgba(90,109,110,.38)');
    s.rect(x(.51), x(1.221), 2.227, 2.249, '#646970');
    windowSill(s, x(.68), 2.022);
  }
  s.rect(-.44, .44, 1.20, 3.285, '#adafb1', .46, .23, .11);
  s.rect(-.392, .392, 1.22, 3.246, '#d8dbdf', .37, .33, .095);
  s.cabGlass(-.229, .229, 2.122, 2.925, '#565c60', .014, ['#263033', '#181d20']);
  cabInterior(s,'8000');
  // 側窓・車内と異なり、運転台の窓は夜も暗い。上部の2灯と角形の標識灯は実際に点消灯する。
  s.emit(-HW, HW, Y0, TOP, '#000');
  s.rect(-.33, .33, 3.364, 3.605, '#141820', .29, .12, .016);
  s.rect(-.305, .305, 3.389, 3.58, '#252a2e', .28, .25, .006);
  s.rect(-HW, HW, 1.54, 1.94, BLUE, .36, .12);
  s.rect(-HW, HW, 1.405, 1.49, ORANGE, .36, .10);
  for (const side of [-1, 1]) {
    s.rect(side * .726, side * 1.073, 1.593, 1.759, '#13181e', .37, .18, .012);
    s.rect(side * .754, side * 1.046, 1.616, 1.736, '#37393c', .24, .11);
  }
  return s.textures();
}

// 独立した灰色の排障器。正面から連結器と左右の裏側が見える、底の薄いコの字形。
const guard = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-1.18, 1.05); shape.lineTo(-1.005, .26); shape.lineTo(1.005, .26);
  shape.lineTo(1.18, 1.05); shape.lineTo(.78, 1.05); shape.lineTo(.764, .412);
  shape.quadraticCurveTo(.76, .36, .71, .36); shape.lineTo(-.71, .36);
  shape.quadraticCurveTo(-.76, .36, -.764, .412); shape.lineTo(-.78, 1.05); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false, curveSegments: 3 });
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.max(0, Math.abs(p.getX(i)) - .75) * .55 + (1.05 - p.getY(i)) * .10);
  g.computeVertexNormals();
  const part = basePart(g); g.dispose(); return part;
})();

export function build8000Car(kind: CarKind, length: number, panZ: readonly number[]): CarParts {
  const head = kind === 'head', hz = length / 2, zf = -hz;
  const b = new GeoBatch(), add = adder(b);
  const shape=continuousCommuterShell('8000',length,HW,head,b), shell=shape.shell;
  const lights = new GeoBatch(), glows: THREE.Vector3[] = [];
  let face: CarParts['face'], led: CarParts['led'], led2: CarParts['led2'], marks: CarParts['marks'];
  addEndWall(b, hz, shape.endSection, TOP, HW, 0xb9bec4);
  if (head) {
    face = shape.face;
    add7100Gangway(b, zf, 0xc3c6ca);
    add(0, 1.265, zf - .10, .734, .036, .20, 0xb6bbbe);
    for (const side of [-1, 1]) {
      const x = side * .21, y = 3.482, z = zf+commuterMetalSetback('8000',x,y);
      add(x, y, z - .012, .135, .116, .022, 0x777c80);
      lights.add('head', P.cyl, M(x, y, z - .03, 0, .104, .018, .10, Math.PI / 2), 0xfff6e1);
      glows.push(new THREE.Vector3(x, y, z - .128));
      lights.add(side > 0 ? 'l' : 'r', P.box, M(side * .90, 1.676, zf - .021, 0, .238, .086, .024), 0xffab58);
      add(side * .795, 2.366, zf - .04, .024, .676, .02, 0x161a20, 0, 0, side * .54);
      add(side * .646, 2.635, zf - .047, .035, .09, .023, 0x232628, 0, 0, side * .54);
    }
    add(1.104, 1.885, zf - .046, .045, .22, .085, 0xb7babc);
    add(1.13, 1.79, zf - .058, .119, .041, .085, 0xb7babc);
    marks = { l: lights.geometry('l')!, r: lights.geometry('r')! };
    led = mergeLed([[.867, 3.36, .615]], zf - .007, .219);
    led2 = mergeLed([[-.867, 3.36, .615]], zf - .007, .219);
    b.add('paint', guard, M(0, 0, zf + .075), 0x9199a1);
    add(0, .796, zf + .34, 1.85, .536, .27, 0x343941);
    add(0, .643, zf + .015, .283, .12, .216, 0x3a3f42);
    add(0, .82, zf + .005, .256, .28, .44, 0x474b51);
    add(0, .82, zf - .172, .354, .244, .133, 0x51565a);
    add(-.084, .84, zf - .24, .095, .095, .009, 0x23262a);
    add(0, .578, zf - .055, .457, .173, .318, 0x54565a);
    add(0, TOP + .052, zf + .864, .142, .127, .365, 0x9ca0a5);
    add(0, TOP + .20, zf + .862, .045, .213, .117, 0x858b92);
  } else addEndWall(b, zf, shape.endSection, TOP, HW, 0xb9bec4);
  truckFinish(b,length,'8000');
  addUnderfloor(b, length, kind, {support:'bolsterless', frame: 0x414548, equip: 0x34363b, bogie: 0x292c31, equipmentDetail: true, frontCut: head ? .64 : 0 });
  // 屋根の肩を走る雨樋、2基の冷房機とパンタグラフ付近の引き通し線。
  for (const side of [-1, 1]) {
    const start = head ? .54 : .035;
    add(side * HW, 3.345, start / 2, .039, .052, length - start, 0x838a92);
    add(side * (HW + .012), 3.38, start / 2, .048, .023, length - start, 0xd7dddc);
  }
  for (const z of [-3.90, 3.90]) {
    add(0, TOP + .108, z, 1.69, .304, 2.62, 0xb8bbbd);
    add(0, TOP + .27, z, 1.55, .039, 2.57, 0xc7cbcc);
    for (const side of [-1, 1]) {
      for (const dz of [-.91, -.305, .305, .91]) add(side * .846, TOP + .105, z + dz, .02, .079, .51, 0x525b61);
      b.add('paint', P.cyl, M(0, TOP + .297, z + side * .59, 0, .85, .017, .85), 0x687177);
      for (const dx of [-.27, 0, .27]) add(dx, TOP + .31, z + side * .59, .034, .012, .646, 0xa6adb2);
    }
  }
  for (const p of panZ) {
    add(.485, TOP + .008, .30, .055, .06, length - 1.62, 0x777e82);
    if (p > 0) b.parent = new THREE.Matrix4().makeRotationY(Math.PI);
    addSingleArm(b, -Math.abs(p), TOP);
    b.parent = null;
  }
  return { shell, face, paint: b.geometry('paint')!, head: lights.geometry('head') ?? undefined, led, led2, marks, glows };
}
