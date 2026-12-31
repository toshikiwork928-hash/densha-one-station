import { gangwayEdge, frontGuard, skin, cabInterior, truckFinish } from './modern-car-finish';
import { bands1000, paint1000Side } from './c1000-side';
import { paint1000Fascia,paint1000HeadSignGlass,paint1000LampWells,add1000PilotEquipment } from './c1000-face-contour';
import { continuousCommuterShell, commuterMetalSetback } from './modern-continuous-shell';
import { windowSill } from './cab-glazing';
import { HALF_1000, ROOF_1000 } from './c1000-layout';
import { add1000Gear, type Gear1000 } from './c1000-gear';
import { FRONT_2039_BLUE, FRONT_2039_ORANGE, paint2039Side } from './c2000-side';
import { add1000Collectors, add1000Cooler } from './c1000-roof-detail';
import { NANKAI_PAINTED_GREY } from './c7100-side';
// 1000系（本線の自車・対向列車・留置車両）・2000系（モブ。高野線の 8両と支線の 2両）と、前面の上半分が後ろへ傾いた車両の共通部品（30000系も使う）
//  1000系: 20m 級4扉・6両と2両。幅2,744mmの狭幅車体で、塗装は 7100系と同じ（銀灰色に青・橙の帯。先頭で斜めに立ち上がる）。
//          前面は大きな窓が少し後ろへ傾き、中央に銀色の貫通扉。前照灯と標識灯はガラスの下の青帯に一体化。
//          窓配置: 扉間2枚、中間車の車端は片側1枚ずつ
//  2000系: 17m 級（ゲームでは 18m）2扉（ズームカー）。1000系に近い顔と帯で、車体はステンレス無塗装の銀。
//          編成は支線用 2両・高野線用 4両 × 2 の 8両
import * as THREE from 'three';
import { GeoBatch, M, P } from '../batch';
import {
  Y0, adder, addCrossArm, addEndWall, addUnderfloor, faceSheet, roundRings,
  type CarKind, type CarParts, type Ring, type SheetMaps, type V2,
} from './common';

// ---------- 傾いた前面（共通） ----------

/** 前面の傾き: 高さ knee から上を屋根まで depth [m] 後ろへ、左右の端を bow [m] 後ろへ（上から見て丸い顔） */
export interface Slant { depth: number; bow: number; hw: number; ytop: number }
/** 前面の knee は前面の中心高さ（capGeo の扇の中心）。扇の三角形が折れ目と一致して平面になる */
const kneeOf = (sl: Slant) => (Y0 + sl.ytop) / 2;
/** 前端からの後退量 [m]（x, y = 前面上の位置） */
export function slantZ(sl: Slant, x: number, y: number): number {
  const k = kneeOf(sl), t = Math.min(1, Math.max(0, (y - k) / (sl.ytop - k)));
  return sl.depth * t + sl.bow * (x / sl.hw) ** 2;
}
/** 高さ y での前面の傾き（dz/dy） */
export const slantSlope = (sl: Slant, y: number): number => y > kneeOf(sl) ? sl.depth / (sl.ytop - kneeOf(sl)) : 0;

/** 先頭部の外板リング（丸み r の後ろに、傾きが収まるまでのリングを足す） */
export function slantRings(zf: number, r: number, sl: Slant): Ring[] {
  const d = sl.depth + sl.bow;
  return [...roundRings(zf, r, 1), { z: zf + d * .35, inset: 0 }, { z: zf + d * .7, inset: 0 }, { z: zf + d + .12, inset: 0 }];
}
/** 前面の後退量を外板の前端で一致させ、後方の直線部へ滑らかにつなぐ。 */
export function applySlant(g: THREE.BufferGeometry, zf: number, sl: Slant) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const weight = Math.max(0, 1 - (z - zf) / (sl.depth + sl.bow + .12));
    p.setZ(i, z + weight * slantZ(sl, p.getX(i), p.getY(i)));
  }
  p.needsUpdate = true; g.computeVertexNormals();
}
/** 傾いた前面に貼る行先 LED（[x, y, 幅]、高さ h）。面に沿って傾け、少し浮かせる */
export function slantLed(sl: Slant, zf: number, list: [number, number, number][], h: number, faceGap = .02): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [];
  for (const [x, y, w] of list) {
    const g = new THREE.PlaneGeometry(w, h, 8, 2).rotateY(Math.PI).translate(x, y, zf).toNonIndexed();
    const vertices = g.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      vertices.setZ(i, zf + slantZ(sl, vertices.getX(i), vertices.getY(i)) - faceGap);
    }
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); nrm.push(...g.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

export { paintDoor } from './common';

// ---------- 1000系・2000系 ----------

export type NewLiveryModel = '1000' | '2000';
/** 傾斜前面の帯。側面は各形式の測点を使う。 */
const L7100 = {
  blue: '#2f3fa8', orange: '#f0961c',
  frontBand: [1.47, 1.88] as V2, frontLine: [1.34, 1.43] as V2,
};

interface Spec {
  hw: number; ytop: number; slant: Slant; r: number;
  rough: number; metal: number;
  /** 前面: 窓の上下、前面の地色、車番 */
  fwin: V2; face: string | readonly [string,string]; num: string;
}
const SPEC: Record<NewLiveryModel, Spec> = {
  '1000': {
    // 連結部を真横から見た輪郭に合わせ、腰部を垂直に保ち、上半分を緩く傾ける。
    // 左右端の後退は小さくして、中央の貫通扉より側窓がわずかに湾曲する形を保つ。
    hw: HALF_1000, ytop: ROOF_1000, slant: { depth: .22, bow: .10, hw: HALF_1000, ytop: ROOF_1000 }, r: .2,
    rough: .43, metal: .14,
    fwin: [1.94, 3.468], face: [NANKAI_PAINTED_GREY.shoulder, NANKAI_PAINTED_GREY.lower], num: '',
  },
  '2000': {
    hw: 1.4, ytop: 3.8, slant: { depth: .055, bow: .14, hw: 1.4, ytop: 3.8 }, r: .18,
    rough: .36, metal: .78,
    // 写真で確認した代表編成は2039編成（モハ2039）。
    fwin: [1.97, 3.54], face: '#cdd1d6', num: '2039',
  },
};

/** 側面（head = 前端 -Z に乗務員扉）。open = 客用扉を開けた状態 */
export function paintNewLiverySide(m: NewLiveryModel, Lb: number, head: boolean, open = false): SheetMaps {
  if (m === '2000') return paint2039Side(Lb, head, open);
  return paint1000Side(Lb, head, open);
}

/** 前面シート（正面から見て左 = +X）。1000系・2000系共通: 銀色の地に左右の大きな窓（黒い枠）、中央に銀色の貫通扉。
 *  窓の下の青帯に灯具（外側 = 標識灯、内側 = 前照灯）、その下に橙の細帯 */
export function paintNewLiveryFace(m: NewLiveryModel, carNumber = SPEC[m].num): SheetMaps {
  const S = SPEC[m], s = faceSheet(S.hw, S.ytop), hw = S.hw, L = m === '1000' ? bands1000 : L7100, [f0, f1] = S.fwin, xo = hw - S.r - .01;
  if (typeof S.face === 'string') s.base(S.face, S.rough, S.metal);
  else {
    const enamel=s.c.createLinearGradient(0,0,0,s.H);
    enamel.addColorStop(0,S.face[0]); enamel.addColorStop(1,S.face[1]);
    s.base(enamel,S.rough,S.metal);
  }
  if (m !== '1000') skin(s,m,true);
  // 実効幅は端部の丸み（r）を除いた ±xo。窓は貫通扉の両側を大きく取る
  const frontBand = m === '2000' ? FRONT_2039_BLUE : L7100.frontBand;
  const frontLine = m === '2000' ? FRONT_2039_ORANGE : L7100.frontLine;
  if(m==='1000') paint1000Fascia(s);
  else for (const sx of [-1, 1]) {
    // 2000系既存の黒ゴム／銀サッシ。
    s.rect(sx * .48, sx * xo, f0 - .13, f1 + .08, '#555e65', .12, .25, .04);
    s.rect(sx * .54, sx * (xo - .05), f0 - .05, f1 + .01, '#15191d', .14, .3, .05);
    s.cabGlass(sx * .55, sx * (xo - .05), f0, f1 - .02, '', .04, ['#2e3a46', '#10151b']);
    s.rect(sx * .55, sx * (xo - .05), f1 - .30, f1 - .026, '#222c33', .16, .19, .025);
  }
  s.rect(-hw, hw, ...frontBand, L.blue, .35, .1);
  s.rect(-hw, hw, ...frontLine, L.orange, .35, .1);
  // 貫通扉（銀色の枠・扉。窓は縦長、帯は扉にも通す）
  // 2039F: a visible silver header separates the middle door from the roof; its top is below the side signs.
  const doorTop = m === '1000' ? 3.136 : 3.30;
  s.rect(-.45, .45, 1.22, doorTop, '#a9aeb4', .45, .3, .04);
  s.rect(-.38, .38, 1.27, doorTop - .065, '#d0d4d9', .4, .2, .03);
  s.rect(-.31, .31, 1.31, doorTop - .11, m === '1000' ? '#c3c6c7' : '#afb6ba', .12, .25, .04);
  s.rect(-.38, .38, ...frontBand, L.blue, .35, .1);
  s.rect(-.38, .38, ...frontLine, L.orange, .35, .1);
  const gangGlass = m === '1000' ? .237 : .25;
  s.cabGlass(-gangGlass, gangGlass, m === '1000' ? 1.788 : 1.93, m === '1000' ? 2.958 : 3.067,
    '#3d434a', .03, ['#24303a', '#0f1418']);
  cabInterior(s,m);
  // 灯具の黒いケース（青帯の中、左右）
  const lc = (hw - .2 + .5) / 2; // 灯具の中心（貫通扉と車体の角の間）
  if (m === '1000') paint1000LampWells(s,lc);
  for (const side of [-1, 1]) windowSill(s, side * (m === '1000' ? .63 : .69), m === '1000' ? 1.835 : f0 - .10);
  if (m === '2000') {
    // 2039号の前照灯は青帯の下縁をまたぎ、幅広い銀色の灯箱に収まる。
    for (const side of [-1, 1]) {
      const x = side * lc;
      s.rect(x - .325, x + .325, 1.30, 1.57, '#e4e5e1', .32, .5, .025);
      s.rect(x - .285, x + .285, 1.332, 1.537, '#686f72', .35, .55, .018);
    }
  }
  if (m === '2000') s.text(carNumber, -lc, 1.76, .11, '#f4f6fa', 700);
  s.emit(-hw, hw, Y0, S.ytop + .1, '#000'); // 夜は運転台の窓を光らせない
  if (m === '1000') paint1000HeadSignGlass(s);
  return s.textures();
}

/** 1両分のジオメトリ */
export function buildNewLiveryCar(m: NewLiveryModel, kind: CarKind, Lb: number, panZ: readonly number[], gear?: Gear1000): CarParts {
  const S = SPEC[m], hz = Lb / 2, head = kind === 'head', zf = -hz, sl = S.slant, roofTop = S.ytop;
  const b = new GeoBatch(), add = adder(b), lit = new GeoBatch(), mkL = new GeoBatch(), mkR = new GeoBatch();
  const sculpted = continuousCommuterShell(m,Lb,S.hw,head,b);
  const shell = sculpted.shell;
  const glows: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) {
    const zStart = head ? .88 : 0;
    add(sx * (m === '1000' ? 1.364 : 1.345), m === '1000' ? 3.43 : 3.495, zStart/2, .026, .030, Lb-zStart, 0x8d939a);
  } // 雨樋
  addEndWall(b, hz, sculpted.endSection, S.ytop, S.hw, 0xb9bec4);
  let face: THREE.BufferGeometry | undefined, led: THREE.BufferGeometry | undefined, led2: THREE.BufferGeometry | undefined, marks: CarParts['marks'];
  if (head) {
    face = sculpted.face;
    const zAt = (x: number, y: number) => zf + commuterMetalSetback(m,x,y) - .006;
    // 貫通扉の枠・渡り板・手すり
    gangwayEdge(b,m,zAt);
    add(0, 1.2, zAt(0, 1.2) - .1, .84, .05, .22, 0x9da3aa);
    // 前照灯（内側）と標識灯（外側）: 窓の下の青帯の中に一体の灯具
    // 実車の青帯下寄りに合わせ、前照灯・標識灯・光源を少し下げる。
    const lc = (S.hw - .2 + .5) / 2, ly = m === '2000' ? 1.43 : 1.59, lx = lc - .12, mx = lc + .13;
    for (const sx of [-1, 1]) {
      const zl = zAt(sx * lc, ly);
      add(sx * lx, ly, zl - .012, .213, .15, .018, m==='1000' ? 0x5b6363 : 0xb9bfc0);
      b.add('paint', P.cyl, M(sx * lx, ly, zl - .030, 0, .144, .018, .144, Math.PI / 2), 0x646c6e);
      lit.add('l', P.cyl, M(sx * lx, ly, zl - .043, 0, m==='1000'?.110:.108, .014, .108, Math.PI / 2), 0xffffff);
      glows.push(new THREE.Vector3(sx * lx, ly, zl - .2));
      add(sx * mx, ly, zl - .012, .204, .15, .018, 0x797c79);
      const marker=sx > 0 ? mkL : mkR;
      if(m==='1000'){
        for(const dx of [-.050,0,.050]) for(const dy of [-.026,.026])
          marker.add('l',P.box,M(sx*mx+dx,ly+dy,zl-.037,0,.040,.044,.015),0xffaf32);
      } else marker.add('l', P.box, M(sx * mx, ly, zl - .02, 0, .17, .12, .02), 0xffffff);
    }
    marks = { l: mkL.geometry('l')!, r: mkR.geometry('l')! };
    // 行先 LED: 左右の窓の内側上部（左 = 種別、右 = 行先）
    const lw = S.hw - S.r - .55, lxc = .55 + lw / 2 + .02, lyc = S.fwin[1] - .16;
    led = slantLed(sl, zf, [[lxc, lyc, lw - .08]], .15, .006); led2 = slantLed(sl, zf, [[-lxc, lyc, lw - .08]], .15, .006);
    // スカート・連結器・ホース
    if(m==='1000') add1000PilotEquipment(b,zf);
    else frontGuard(b,m,zf,true);
    // 1502正面。下端が帯の数字に乗らないよう黒縁の内側に支点を置く。
    const wiperY = S.fwin[0] + (m === '1000' ? .288 : .17);
    for (const sx of [-1, 1]) add(sx * .84, wiperY, zAt(sx * .84, wiperY) - .035, .024, .54, .023, 0x292c2c,
      Math.atan(slantSlope(sl, wiperY)), 0, sx * .40);
    // 屋根上の無線アンテナ
    if (m==='1000') {
      // 低い矩形台座に細いアンテナ。車体中央のケーブルカバーには載せない。
      add(0,roofTop+.031,zf+.854,.245,.068,.219,0x9b9c9d);
      b.add('paint',P.cyl,M(0,roofTop+.151,zf+.854,0,.063,.218,.063),0xa6a8a7);
      add(0,roofTop+.261,zf+.854,.077,.034,.065,0x797c79);
    } else add(0, roofTop + .04, zf + 1.3, .7, .05, .3, 0x6f747a);
  } else addEndWall(b, -hz, sculpted.endSection, S.ytop, S.hw, 0xb9bec4);
  if (m === '1000') {
    add1000Gear(b, Lb, kind, gear ?? (panZ.length ? 'motor' : head ? 'control' : 'trailer'));
    add1000Cooler(b, Lb, roofTop);
  } else {
    truckFinish(b,Lb,m);
    addUnderfloor(b, Lb, kind, {support:'rubber-direct', frame: 0x3a3d42, equip: 0x2b2e33, bogie: 0x24272b, equipmentDetail: true, frontCut: head ? .65 : 0 });
    // 2039号：斜めの両端は屋根に接する連続カバーの端面で、独立板ではない。
    // https://note.com/coupy1xb/n/n1e389722dd74 (2039屋根の両方向)
    const span = Lb * .50, center = Lb * .002, height = .43;
    type P3 = [number,number,number];
    const ring=(y:number,d:number):P3[] => [
      [.81,y,center+d],[.81,y,center-d],[-.81,y,center-d],[-.81,y,center+d]
    ];
    const base=ring(roofTop-.105,span*.5), top=ring(roofTop+height,span*.5-.21);
    const quad=(p:P3,q:P3,r:P3,t:P3) => b.addTris('paint',[...p,...q,...r,...p,...r,...t],0xc8c7bf);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad(base[j],base[k],top[k],top[j]);
    }
    quad(top[0],top[1],top[2],top[3]);
    quad(base[3],base[2],base[1],base[0]);
    for (const side of [-1, 1]) for (const f of [-.43, -.27, -.214, -.135, .024, .082, .209, .264, .431]) {
      const z = center + f * span;
      add(side * .815, roofTop + .19, z, .018, .16, .36, 0x43474b);
      for (const dy of [-.043, .015]) add(side * .828, roofTop + .19 + dy, z, .009, .012, .34, 0x727677);
    }
  }
  add(0, roofTop + .03, 0, .45, .06, Lb - 3, 0x868b91);
  // パンタ位置は編成データから受け取り、車種ごとの配置を呼び出し側で管理する。
  // 冠の高さを下げても集電舟の接触高さは既存の架線に合わせる。
  if (m === '1000') add1000Collectors(b, roofTop, panZ);
  else for (const p of panZ) addCrossArm(b, p, roofTop - .02);
  return { shell, face, paint: b.geometry('paint')!, led, led2, head: lit.geometry('l') ?? undefined, marks, glows };
}
