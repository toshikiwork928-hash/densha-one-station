// 通勤形 20m 級4扉（架空塗装の青帯＋橙線）
//  new: ステンレス車体・黒い前面・中央貫通扉・角ばったスカート・シングルアーム
//  old: 7100系。銀灰色の鋼製車体、屋根上の2灯前照灯、分散冷房、下枠交差形パンタグラフ
//  6300系（ss = true）はステンレスの外板と菱形パンタグラフを使う。
import * as THREE from 'three';
import { BLUE_7100, FRONT_ORANGE_7100, ORANGE_7100, paint7100Side, RESTORED_LOWER } from './c7100-side';
import { add7100Skirt } from './c7100-skirt';
import { SECTION_7100, SECTION_7100_LOW, CROWN_TOP_7100, CROWN_DROP_7100, HEADLAMP_Y_7100, lower7100CrownY, BODY_WIDTH_FACTOR_7100, paint7100Cab, add7100CornerSteps, add7100Gangway, addClassicGangway, add7100HeadlightShell, curve7100Shell, curve6300Z, fold7100Z, yaw7100, add7100Marker, add7100RollFrame } from './c7100-cab';
import { GeoBatch, M, P } from '../batch';
import {
  Y0, adder, addCrossArm, addEndWall, addUnderfloor, curvedCab, roundRings, shellGeo, sideSheet, sweepBand,
  type CarKind, type CarParts, type Ring, type SheetMaps, type V2,
} from './common';

import { classicDoorStations, classicSideWindows, paintClassicSideWindows } from './classic-windows';
import { build8300 } from './c8300';
import { add6300NoseCooler } from './classic-6300-roof';
import { add7100Cooler } from './c7100-roof';
import { paint8300Face, paint8300Side } from './c8300-sheets';
export { MARKER_8300 } from './c8300-sheets';

export type CommuterVariant = 'new' | 'old';

export const HW = 1.45;
export const YTOP = 3.84;
const DOORS = [-7.2, -2.4, 2.4, 7.2], DOOR_W = 1.3;
/** 先頭車: 前端から乗務員扉の中心まで・扉幅・客用扉1の後ろへのずらし量 */
const CREW_OFF = .55, CREW_W = .64;

const STEEL_6300 = {
  base: ['#d8dce0', '#b5bbc2'], roof: '#a3a8ae', rough: .36, metal: .78, door: '#c8cdd3', roofY: 3.7,
  frontBand: [1.53, 1.96], frontLine: FRONT_ORANGE_7100, win: [2, 2.93],
  topBand: [3.29, 3.50], topLine: [3.16, 3.23], lowBand: [1.55, 1.615], lowLine: [1.455, 1.525],
} satisfies { base: string[]; roof: string; rough: number; metal: number; door: string; roofY: number;
  frontBand: V2; frontLine: V2; win: V2; topBand: V2; topLine: V2; lowBand: V2; lowLine: V2 };

/** 側面（head = 先頭車。前端 = -Z 側に乗務員扉と帯の立ち上がり） */
/** open = 客用ドアを開けた状態（開口部は暗い車内、夜は点灯）。ss = ステンレス無塗装（6300系） */
export function paintCommuterSide(v: CommuterVariant, Lb: number, head: boolean, open = false, ss = false): SheetMaps {
  if (v === 'new') return paint8300Side(Lb, YTOP, head, open);
  if (!ss) return paint7100Side(Lb, YTOP, head, open);
  const L = STEEL_6300, s = sideSheet(Lb, YTOP), hz = Lb / 2;
  const grd = s.c.createLinearGradient(0, 0, 0, s.H); grd.addColorStop(0, L.base[0]); grd.addColorStop(1, L.base[1]);
  s.base(grd, L.rough, L.metal);
  s.rect(-hz - 1, hz + 1, L.roofY, YTOP + .1, L.roof, .6, L.metal * .6);
  // 6300系: 腰板（窓の下）と幕板（窓の上）のコルゲート（横方向の細い波板）。帯・扉・窓はこの上に描く
  // Bare stainless shoulder wraps from the face to the crew-door jamb.
  // The ribbed side bay starts past that collar, not on the bare nose.
  const ribStart=head?-hz+.73:-hz;
  const rib = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y += .055) {
      s.rect(ribStart, hz, y, y + .018, 'rgba(255,255,255,.22)');
      s.rect(ribStart, hz, y + .018, y + .03, 'rgba(0,0,0,.1)');
    }
  };
  rib(Y0 + .08, L.win[0] - .08); rib(L.win[1] + .1, L.roofY - .04);
  const band = (b: V2, col: string, z0 = -hz - 1) => s.rect(z0, hz + 1, b[0], b[1], col, .35, .1);
  const blue = BLUE_7100, orange = ORANGE_7100;
  // 先頭車: 乗務員扉（幅0.64m）→ 窓（約1.1m）→ 客用扉。1つ目の客用扉は中間車より後ろ（+0.35m）へずらして窓の幅を取る
  const crewZ = -hz + CREW_OFF;
  const doors = classicDoorStations(Lb,head,true);
  if (head) {
    const zs = crewZ + CREW_W / 2 + .06, k = .62;
    sweepBand(s, Lb, L.frontLine, L.topLine, zs + .12, k, orange,.38, .12);
    sweepBand(s, Lb, L.frontBand, L.topBand, zs, k, blue,.38, .12, -.12);
  } else { band(L.topBand, blue); band(L.topLine, orange); }
  // 先頭車は社名の後ろから、中間車は車端から腰帯を引く。
  const lowStart = head ? -.245 * Lb + .53 : -hz;
  for (const [stripe, color] of [[L.lowBand, blue], [L.lowLine, orange]] as const) {
    band(stripe, color, lowStart);
  }
  const door = (zc: number, w: number, dbl: boolean) => {
    s.rect(zc - w / 2 - .03, zc + w / 2 + .03, 1.13, 3.08, '#a9adb3', .5, .3);
    if (open && dbl) {
      s.passengerDoor(zc, 1.16,w,3.05);
      // 開口: 戸袋へ引き込まれた扉の縁だけを残し、車内（床・つり革・天井の灯り）を暗く描く
      s.glass(zc - w / 2, zc + w / 2, 1.16, 3.05, '', .0, ['#4a463e', '#23262b']);
      s.rect(zc - w / 2, zc + w / 2, 1.16, 1.3, '#5b5f66', .6, .1);
      s.rect(zc - w / 2, zc + w / 2, 2.98, 3.05, '#d9d6c8', .5, 0);
      for (const sg of [-1, 1]) s.rect(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, 3.05, L.door, L.rough, L.metal);
      // 夜の発光: 天井の灯りが明るく、床へ向かって暗くなる車内。床・引き込まれた扉の縁は光らない
      s.emit(zc - w / 2, zc + w / 2, 1.16, 3.05, s.emitGrad(1.3, 3.05, '#ffffff', '#6a5e48'));
      s.emit(zc - w / 2, zc + w / 2, 1.16, 1.3, '#000');
      for (const sg of [-1, 1]) s.emit(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, 3.05, '#000');
      return;
    }
    s.rect(zc - w / 2, zc + w / 2, 1.16, 3.05, L.door, L.rough, L.metal);
    if (dbl) {
      // 6423's photographed closed stainless door leaves carry both lower
      // stripes. Repaint just the leaves, then leave the fine meeting seam.
      const z0=Math.max(lowStart,zc-w/2),z1=zc+w/2;
      if(z0<z1) for(const [stripe,color] of [[L.lowBand,blue],[L.lowLine,orange]] as const){
        s.rect(z0,z1,stripe[0],stripe[1],color,.35,.1);
      }
      s.rect(zc - .012, zc + .012, 1.16, 3.05, '#5e646b');
    }
  };
  for (const d of doors) door(d, DOOR_W, true);
  if (head) {
    door(crewZ, CREW_W, false);
    s.rect(crewZ - CREW_W / 2, crewZ + CREW_W / 2, ...L.frontBand, blue, .38, .12);
    s.rect(crewZ - CREW_W / 2, crewZ + CREW_W / 2, ...L.frontLine, orange, .38, .12);
    for (let y = L.frontBand[0]; y < L.frontBand[1] - .03; y += .067) {
      s.rect(-hz, crewZ - CREW_W / 2 - .03, y, y + .022, 'rgba(20,22,40,.25)');
    }
  }
  paintClassicSideWindows(s,classicSideWindows(Lb,head,open,true),true);
  // 号車札・小表示（文字なし）
  s.rect(DOORS[1] + .9, DOORS[1] + 1.2, 3.46, 3.53, '#2b3138');
  // 外板継ぎ目（コルゲートは地塗りの直後に描いた）
  for (let z = -hz + 1.6; z < hz; z += 2.9) s.rect(z, z + .015, Y0, L.roofY, 'rgba(0,0,0,.05)');
  return s.textures();
}

/** 前面シート（ss = ステンレス無塗装の 6300系） */
export function paintCommuterFace(v: CommuterVariant, ss = false): SheetMaps {
  return v === 'new' ? paint8300Face(HW, YTOP) : paint7100Cab(HW, YTOP, false, ss ? '6301' : '7157', ss);
}

/** 1両分のジオメトリ */
export function buildCommuterCar(v: CommuterVariant, kind: CarKind, Lb: number, ss: boolean, panZ: readonly number[], restored = false): CarParts {
  if (v === 'new') return build8300(kind, Lb, panZ);
  const cross7100 = !ss;
  const noseZ = ss ? curve6300Z : fold7100Z;
  // 外板の材質・屋上機器・スカートは ss 側の実車差分をそのまま残す。
  const radius = .20;
  const HALF = ss?SECTION_7100:SECTION_7100_LOW, hz = Lb / 2, head = kind === 'head', zf = -hz;
  const rings: Ring[] = [...(head ? roundRings(zf, radius, 1) : [{ z: -hz, inset: 0 }]), { z: hz, inset: 0 }];
  const shell0 = shellGeo(HALF, rings, YTOP, Lb);
  const shell = head ? curve7100Shell(shell0, zf, ss) : shell0;
  const b = new GeoBatch(), add = adder(b), lit = new GeoBatch(), tl = new GeoBatch(), gl = new GeoBatch();
  const glows: THREE.Vector3[] = [];
  const roofTop = cross7100?CROWN_TOP_7100:YTOP;
  // Only exterior body/attached fittings narrow. Underfloor, bogies and
  // collector equipment are separate functional drawings, not scaled stock.
  const bodyWidth = cross7100 ? new THREE.Matrix4().makeScale(BODY_WIDTH_FACTOR_7100,1,1) : null;
  b.parent=bodyWidth;
  // 雨樋
  for (const sx of [-1, 1]) add(sx * (HW - .03), cross7100 ? lower7100CrownY(3.50) : 3.56, 0, .04, .04, Lb - (head ? .6 : 0), cross7100 ? 0xb5babe : 0x8d939a, 0, 0, 0);
  addEndWall(b, hz, HALF, roofTop, HW, 0xbfc3c9);
  let face: THREE.BufferGeometry | undefined, led: THREE.BufferGeometry | undefined, led2: THREE.BufferGeometry | undefined;
  let marks: CarParts['marks'];
  const mkL = new GeoBatch(), mkR = new GeoBatch();
  if (head) {
    face = curvedCab(HALF, radius, YTOP, HW, (x, y) => noseZ(x, y, zf));
    const z = zf - .005;
    if(ss) addClassicGangway(b,noseZ(0,2.27,zf),0xa3aaa8,true);
    else add7100Gangway(b,noseZ(0,2.27,zf),0xbabcb9,true);
    if (ss) add(0, 1.2, z - .12, .9, .05, .24, 0x8f959b);
    // 前照灯: 前面最上部の中央。屋根の縁の上に、丸い2灯が横に並ぶ灯具
    // 6300系も7100系と同じ中央2灯の丸い前照灯箱を使う。
    const lampY=cross7100?HEADLAMP_Y_7100:3.62;
    add7100HeadlightShell(b, noseZ(0,lampY,zf),lampY);
    for (const sx of [-1, 1]) {
      const lz = noseZ(sx * .2,lampY,zf);
      b.add('paint', P.cyl, M(sx * .2,lampY, lz - .08, 0, .22, .03, .22, Math.PI / 2), 0xdadde1);
      lit.add('l', P.cyl, M(sx * .2,lampY, lz - .1, 0, .17, .02, .17, Math.PI / 2), 0xffffff);
      glows.push(new THREE.Vector3(sx * .2,lampY, lz - .25));
    }
    // 標識灯（列車識別灯）: 下部の左右端に小さな四角い灯具。点灯は makeCar（普通 = 左のみ / 優等 = 両方 / 後尾 = 赤）
    const mk: [GeoBatch, number][] = [[mkL, 1], [mkR, -1]];
    for (const [bt, sx] of mk) {
      if (!ss) {
        add7100Marker(b, bt, sx, zf, restored);
        continue;
      }
      const scale = .70;
      const mz = noseZ(sx * .98, 1.28, zf);
      add(sx * .98, 1.28, mz - .04, .3 * scale, .24 * scale, .06, 0x15171a);
      // 7170号の踏み台は標識灯の上に独立して張り出す。
      add(sx * .98, 1.47, mz - .05, .24, .019, .13, restored ? 0x174833 : 0x8f959b);
      bt.add('l', P.box, M(sx * .98, 1.28, mz - .075, 0, .2 * scale, .16 * scale, .02), 0xffffff);
    }
    marks = { l: mkL.geometry('l')!, r: mkR.geometry('l')! };
    // 行先表示器（左窓の上）: 枠・庇・奥行きを付けて1面に種別 + 行先
    led = ss ? mergeLed([[0, 0, .59]], 0, .155).rotateY(-Math.atan(.30 * (.85 - .46)))
      .translate(.85, 3.15, noseZ(.85, 3.15, zf) - .015) : add7100RollFrame(b, zf);
    add7100CornerSteps(b, zf, restored, ss);
    // The visible apron belongs to the body width, but leave central coupler,
    // air hoses and mechanical connections unscaled.
    b.parent=null;
    add7100Skirt(b, ss ? zf + .09 : zf, restored ? RESTORED_LOWER : undefined,cross7100?BODY_WIDTH_FACTOR_7100:1);
    b.parent=bodyWidth;
    for (const sx of [-1, 1]) {
      if (ss) add(sx * .93, 2.5, z - .03, .5, .025, .025, 0x111111, 0, 0, sx * .5);
      else {
        add(sx * .81, 2.27, noseZ(sx * .81, 2.27, zf) - .035, .35, .022, .025, 0x72787b, 0, yaw7100(sx), sx * 1.03);
        add(sx * .90, 2.42, noseZ(sx * .90, 2.42, zf) - .05, .46, .019, .025, 0x262d31, 0, yaw7100(sx), sx * 1.20);
      }
    }
  } else addEndWall(b, -hz, HALF, roofTop, HW, 0xbfc3c9);
  b.parent=null;
  addUnderfloor(b, Lb, kind, { frame: 0x3a3d42, equip: 0x2b2e33, bogie: 0x24272b, equipmentDetail: !cross7100, frontCut: head && !cross7100 ? .65 : 0 });
  // 屋根上: 冷房装置
  // モハ7189ではパンタグラフの前後に間隔を取って冷房装置を並べる。
  const coolers = cross7100 && head ? [zf+1.74, zf+5.28, -2.99, -.75, 1.5, 3.76, 6.02, 8.28] : [-8.4, -6, -3.6, -1.2, 1.2, 3.6, 6, 8.4];
  if(head && ss) add6300NoseCooler(b,add,zf+1.25,roofTop);
  for (const z of coolers) {
    if (panZ.some(p => Math.abs(z - p) < 1.6)) continue;
    if (head && ss && z < -8) continue; // The dedicated nose cooler above replaces this generic box.
    if (cross7100) { add7100Cooler(b,z,roofTop); continue; }
    add(0, roofTop + .15, z, 1.3, .32, 1.3, 0xc0c4c9);
    for (const sx of [-1, 1]) for (const dz of [-.33, .33])
      add(sx * .66, roofTop + .16, z + dz, .02, .18, .44, 0x3a3f45);
  }
  for (const sx of [-.85, .85]) add(cross7100?sx*BODY_WIDTH_FACTOR_7100:sx, cross7100?lower7100CrownY(YTOP-.05):roofTop-.05, 0, .06, .06, Lb - 1, 0x8a8f95); // 配管
  for (const z of [-8.2, -4, 0, 4, 8.2]) add(0, roofTop + (cross7100?.04:.06), z, .3, .1, .3, 0x8a8f95); // 通風器
  if (kind === 'head') add(0, roofTop + (cross7100?.02:.05), zf + .9, .5, .06, .5, 0x8a8f95);
  if (cross7100) {
    for (const p of panZ) for (const x of [-.80, .80]) add(x, roofTop - .02, p, .22, .07, 1.93, 0x85898b);
  }
  for (const p of panZ) addCrossArm(b, p, roofTop - .02, cross7100?CROWN_DROP_7100:0);
  return { shell, face, paint: b.geometry('paint')!, glass: gl.geometry('l') ?? undefined, led, led2, head: lit.geometry('l') ?? undefined, tail: tl.geometry('l') ?? undefined, marks, glows };
}

/** 行先 LED 面（[x, y, 幅]）を -Z 向きで */
export function mergeLed(list: [number, number, number][], z: number, h: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [];
  for (const [x, y, w] of list) {
    const g = new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(x, y, z).toNonIndexed();
    pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); nrm.push(...g.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}
