import { frontGuard, skin, cabInterior, doorThresholds, sideWindow, truckFinish } from './modern-car-finish';
import { commuterMetalSetback, continuousCommuterShell } from './modern-continuous-shell';
import { add9000Coolers } from './c9000-ac';
import { finishLeafGlazing } from './modern-leaf-glazing';
import { windowSill } from './cab-glazing';
import { cabWindow9000, crown9000Inset } from './c9000-front-shape';
// 9000系更新車。既存の通勤形ジオメトリを使い、更新標準塗装を描く。
import * as THREE from 'three';
import { basePart, GeoBatch, M, P } from '../batch';
import { Y0, adder, addCrossArm, addEndWall, addUnderfloor, faceSheet, sideSheet, sweepBand, type CarKind, type CarParts, type SheetMaps, type V2 } from './common';
import { mergeLed } from './commuter';
import { paintDoor } from './c1000';

const BLUE = '#263d89', ORANGE = '#f0961c';
const lampDisc = basePart(new THREE.CylinderGeometry(.5, .5, 1, 40));
export const YTOP = 3.84;
// 実車9510・9511の正面は側壁をほぼ垂直に立て、上端だけを浅いアーチで結ぶ。
// 旧形状の大きな肩絞りを避け、食パン形の断面を再現する。
const HW = 1.45;

export function paint9000Side(Lb: number, head: boolean, open = false): SheetMaps {
  const s = sideSheet(Lb, YTOP), hz = Lb / 2;
  s.base('#cdd2d2', .43, .68); skin(s,'9000');
  for (let y = Y0 + .08; y < 1.94; y += .055) {
    s.rect(-hz, hz, y, y + .018, 'rgba(255,255,255,.22)');
    s.rect(-hz, hz, y + .018, y + .03, 'rgba(0,0,0,.1)');
  }
  s.rect(-hz - 1, hz + 1, 3.48, YTOP + .1, '#aeb4ba', .55, .45);
  const doors = head ? [.187, .416, .646, .882].map(f => Lb * (f - .5)) : [-7.2, -2.4, 2.4, 7.2];
  if (head) {
    // 9510の乗務員扉では、フラットな色板を足すのではなく斜め帯が扉へそのまま続く。
    paintDoor(s, -hz + .85, .61, 3.08, [2.02, 2.96], '#c4c9ce', false, false);
    // クハ9501/9502の海山側面：上側の青の折れは小窓の前縁付近、
    // 橙は小窓の前寄り。帯の上下・太さはそのまま、斜め線を前へ移す。
    const zs = -hz + .745;
    sweepBand(s, Lb, [1.40, 1.52], [3.21, 3.30], -hz + .818, .548, ORANGE, .35, .15);
    sweepBand(s, Lb, [1.52, 2.03], [3.32, 3.47], zs, .563, BLUE, .35, .2, -.12);
  } else {
    s.rect(-hz - 1, hz + 1, 3.32, 3.47, BLUE, .35, .2);
    s.rect(-hz - 1, hz + 1, 3.21, 3.30, ORANGE, .35, .15);
  }
  const lowStart = head ? -.245 * Lb + .53 : -hz;
  s.rect(lowStart, hz + 1, 1.60, 1.73, BLUE, .35, .2);
  s.rect(lowStart, hz + 1, 1.49, 1.59, ORANGE, .35, .15);
  const win: [number, number] = [2.02, 2.96];
  for (const z of doors) {
    s.rect(z - .68, z + .68, 1.12, 3.08, '#aeb4ba', .45, .55);
    if (open) {
      s.passengerDoor(z, 1.16,1.24,3.04);
      s.glass(z - .62, z + .62, 1.16, 3.04, '', 0, ['#4a463e', '#23262b']);
    }
    else {
      s.rect(z - .58, z + .58, 1.16, 3.04, '#c4c9ce', .4, .7);
      s.rect(z - .015, z + .015, 1.16, 3.04, '#727980', .4, .5);
      s.glass(z - .47, z - .10, win[0], win[1], '#565e68', .04);
      s.glass(z + .10, z + .47, win[0], win[1], '#565e68', .04);
      finishLeafGlazing(s,z-.47,z-.10,...win,'9000',-1);
      finishLeafGlazing(s,z+.10,z+.47,...win,'9000',1);
    }
  }
  for (let i = 0; i < doors.length - 1; i++) {
    const z = (doors[i] + doors[i + 1]) / 2;
    const half = (win[1] - win[0]) / 2;
    for (const dz of [-.53,.53]) {
      s.glass(z+dz-half,z+dz+half,...win,'#565c63',.07);
      sideWindow(s,'9000',z+dz-half,z+dz+half,...win);
    }
  }
  s.glass(hz - 1.6, hz - .65, win[0], win[1], '#25313c', .06);
  if (head) {
    s.cabGlass(-hz + .70, -hz + 1.00, ...win, '#5a6067', .03);
    // 色帯を分断せず、板金の目地だけを帯の上にも残す。
    for(const x of [-hz+.545,-hz+1.155]) s.rect(x-.004,x+.004,1.16,3.08,'rgba(41,48,48,.46)');
    // クハ9501・9502の両側面：乗務員扉側を0%、第1客用扉側を100%として
    // 窓枠は約16〜65%の位置。帯はサッシの裏（ガラス面に載せない）。
    // https://railfile.jp/nankai/car/2019/04/9501.html
    // https://railfile.jp/nankai/car/2019/04/9502.html
    const l=-hz+1.491, r=-hz+2.283, bottom=2.010, top=2.86;
    s.rect(l-.029,r+.029,bottom-.039,top+.039,'#a7adad',.38,.66,.047);
    s.glass(l,r,bottom,top,'#696f70',.037,['#83969b','#4f6162']);
    sideWindow(s,'9000',l,r,bottom,top);
    s.rect(l+.033,r-.033,bottom+.034,bottom+.055,'#969fa0',.38,.50);
  }
  s.rect(1.2, 1.52, 3.43, 3.55, '#2b3138');
  doorThresholds(s,doors,1.26,3.04);
  return s.textures();
}

export function paint9000Face(carNumber = '9501'): SheetMaps {
  const s = faceSheet(1.45, YTOP);
  s.base('#c4cacb', .43, .65); skin(s,'9000',true);
  // 外縁は銀の丸縁、内側の立ち下がりは反射が落ちる帯。白線の縁取りではない。
  const pixels = s.c.getImageData(0, 0, s.W, s.H);
  for (let j = 0; j < s.H; j++) {
    const y = YTOP - (j + .5) / s.H * (YTOP - Y0);
    if (y < 2.19) break;
    for (let i = 0; i < s.W; i++) {
      const x = HW * (1 - 2 * (i + .5) / s.W);
      const d = crown9000Inset(x, y);
      const smooth = THREE.MathUtils.smoothstep;
      const fade = smooth(y, 2.22, 3.04);
      const shadow = smooth(d, .026, .064) * (1 - smooth(d, .118, .153)) * fade;
      const edge = (1 - smooth(Math.abs(d - .005), .002, .027)) * fade;
      const k = (j * s.W + i) * 4;
      for (let c = 0; c < 3; c++) pixels.data[k + c] *= 1 - shadow * .42 + edge * .084;
    }
  }
  s.c.putImageData(pixels, 0, 0);
  s.rect(-1.45, 1.45, 1.52, 2.03, BLUE, .35, .2);
  s.rect(-1.45, 1.45, 1.40, 1.52, ORANGE, .35, .15);

  s.rect(-.45, .45, 1.18, 3.30, '#9ea5ab', .4, .75);
  s.rect(-.35, .35, 1.24, 3.19, '#555e65', .12, .3);
  s.cabGlass(-.29, .29, 2.10, 3.17, '#26323c', .04);
  const glass: V2[][] = [];
  for (const side of [-1, 1]) {
    s.poly(cabWindow9000(side), '#777c79', .43, .68);
    s.poly(cabWindow9000(side, .010), '#acafaa', .33, .68);
    s.poly(cabWindow9000(side, .031), '#505754', .49, .33);
    const pane = cabWindow9000(side, .044);
    glass.push(pane);
    s.poly(pane, '#232e32', .26, .17);
    windowSill(s, side * .76, 2.015);
  }
  const g = s.c, path = (p: V2[], first = true) => {
    if(first) g.beginPath();
    p.forEach(([x,y],i)=>i?g.lineTo(s.X(x),s.Y(y)):g.moveTo(s.X(x),s.Y(y)));
    g.closePath();
  };
  // Cab detail must obey the rounded glass silhouette, not the old rectangular corners.
  g.save(); path(glass[0]); path(glass[1],false);
  g.rect(s.X(.285),s.Y(3.166),s.X(-.285)-s.X(.285),s.Y(2.104)-s.Y(3.166));
  g.clip('evenodd'); cabInterior(s,'9000'); g.restore();
  for(const p of glass){
    g.save(); path(p); g.clip();
    const shade=g.createLinearGradient(0,s.Y(3.58),0,s.Y(2.75));
    shade.addColorStop(0,'rgba(8,20,23,.87)');
    shade.addColorStop(.59,'rgba(14,33,38,.54)');
    shade.addColorStop(1,'rgba(25,54,56,.13)');
    g.fillStyle=shade; g.fillRect(0,s.Y(3.58),s.W,s.Y(2.75)-s.Y(3.58)); g.restore();
  }
  s.text(carNumber, -.91, 3.30, .145, '#d5dad4', 500);
  s.rect(-.48, .48, 1.52, 2.03, BLUE, .35, .2);
  s.rect(-.48, .48, 1.40, 1.52, ORANGE, .35, .15);
  // 銀の取付枠と黒い表示ガラスは同じ曲面に沿う。表示内容は共通描画に委ねる。
  s.rect(-.369, .369, 3.326, 3.595, '#5f6360', .43, .64, .050);
  s.rect(-.364, .364, 3.331, 3.590, '#aaa9a0', .35, .64, .047);
  s.rect(-.346, .346, 3.348, 3.574, '#333938', .45, .42, .034);
  for(const x of [-.255,0,.255]){
    for(const y of [3.342,3.581]) s.rect(x-.0036,x+.0036,y-.004,y+.004,'#565852',.54,.43,.003);
  }
  s.rect(-1.45, 1.45, 1.53, 1.565, '#a3acaf', .34, .7);
  s.emit(-HW, HW, Y0, YTOP, '#000');
  return s.textures();
}

export function build9000Car(kind: CarKind, Lb: number, panZ: readonly number[]): CarParts {
  // 9000系更新車は専用の貫通面・窓下前照灯を持つ20m級4扉車。
  const head = kind === 'head', hz = Lb / 2, zf = -hz;
  const b = new GeoBatch(), add = adder(b), lit = new GeoBatch();
  const shape=continuousCommuterShell('9000',Lb,HW,head,b), shell=shape.shell;
  const glows: THREE.Vector3[] = [], marksL = new GeoBatch(), marksR = new GeoBatch();
  let face: THREE.BufferGeometry | undefined, led: THREE.BufferGeometry | undefined;
  if (head) {
    face = shape.face;
    const z = zf - .01;
    // 表示器を大型前面窓の上部へ収め、窓越しに見える位置に置く。
    led = mergeLed([[0, 3.42, .60]], zf - .003, .16);
    add(0, 1.22, zf - .13, .78, .044, .30, 0xa6a8a7);
    for (const sx of [-1, 1]) {
      const x = sx * 1.01, z = zf-.01+commuterMetalSetback('9000',x,1.78);
      b.add('paint', lampDisc, M(x, 1.78, z - .032, 0, .27, .05, .27, Math.PI / 2), 0x45494e);
      b.add('paint', lampDisc, M(x, 1.78, z - .059, 0, .236, .016, .236, Math.PI / 2), 0xc7c9c6);
      lit.add('l', lampDisc, M(x, 1.78, z - .072, 0, .19, .018, .19, Math.PI / 2), 0xffffff);
      glows.push(new THREE.Vector3(x, 1.78, z - .22));
      add(sx * 1.14, 1.43, z - .045, .204, .15, .065, 0x505357);
      (sx > 0 ? marksL : marksR).add('l', P.box, M(sx * 1.14, 1.43, z - .083, 0, .15, .087, .025), 0xffffff);
      add(sx * .90, 1.135, z - .035, .74, .031, .055, 0x565c60);
    }
    // 9000系の大型前面窓は下端に独立したワイパーを持つ。窓下灯具と分離して立体化する。
    for (const sx of [-1, 1]) {
      add(sx * .73, 2.21, z - .045, .018, .45, .018, 0x31363a, 0, 0, -sx * .52);
      add(sx * .65, 2.38, z - .064, .025, .48, .024, 0x1c2024, 0, 0, -sx * .47);
    }
    frontGuard(b,'9000',zf,true);
  }
  // 中間車は前後の妻面を持つ。片端だけを生成すると車端から背景が透ける。
  addEndWall(b, hz, shape.endSection, YTOP, HW, 0xb9bec4);
  if (!head) addEndWall(b, -hz, shape.endSection, YTOP, HW, 0xb9bec4);
  truckFinish(b,Lb,'9000');
  addUnderfloor(b, Lb, kind, {support:'direct', frame: 0x3a3d42, equip: 0x2b2e33, bogie: 0x24272b, equipmentDetail: true, frontCut: head ? .65 : 0 });
  add9000Coolers(b, kind, Lb, YTOP);
  add(0, YTOP + .03, 0, .45, .06, Lb - 1.2, 0x868b91);
  for (const p of panZ) addCrossArm(b, p, YTOP - .02);
  return { shell, face, paint: b.geometry('paint')!, glass: undefined, led, head: lit.geometry('l') ?? undefined, marks: { l: marksL.geometry('l')!, r: marksR.geometry('l')! }, glows };
}
