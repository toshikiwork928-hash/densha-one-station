import { southernCab } from './southern-cab';
import { apron, cabLight, wiper, coachView, doorReveal, profiledRoofCooler } from './southern-koya-finish';
// 30000系（特急こうや。モブ）: 17m 級・4両・片側1か所の扉。白（アイボリー）と赤の塗り分け
//  側面: 窓の高さまでは白（屋根の下に赤の細線）、窓の下から裾までは赤で、中に白の細線が2本
//  前面: 非貫通。大きな曲面ガラスが上半分を占めて後ろへ傾き、角は丸く回り込む。ガラスの下は 赤帯・白線・赤帯（中央に愛称表示、
//        左右に四角い灯具 = 上が前照灯・下が尾灯）・白線・赤
import * as THREE from 'three';
import { GeoBatch, M, P } from '../batch';
import {
  Y0, adder, addCrossArm, addEndWall, addUnderfloor, faceSheet, shellGeo, sideSheet,
  type CarKind, type CarParts, type SheetMaps, type V2,
} from './common';
import { paintDoor, type Slant } from './c1000';

export const HW_30 = 1.4;
const YTOP = 3.8, ROOF_Y = 3.5;
const HALF: V2[] = [[1.32, Y0], [1.4, 1.45], [1.4, 3.38], [1.35, 3.54], [1.1, 3.67], [.65, 3.76], [0, YTOP]];
const SL: Slant = { depth: 1.03, bow: .59, hw: HW_30, ytop: YTOP };
const R = .16, WRAP=1.29, FACE_WIDTH=2.64, DEPTH=2.38;
const IVORY = ['#f6f2e8', '#e4dfd2'] as const, RED = '#c4141e';
/** 側面: 赤の上端・白の細線（2本）・屋根の下の赤の細線・窓の上下 */
const RED_TOP = 2.0, STRIPE: V2 = [1.72, 1.8], STRIPE2: V2 = [1.18, 1.24], TOP_LINE: V2 = [3.24, 3.31], WIN: V2 = [2.1, 2.96];
/** 前面: ガラスの下端、上の赤帯の下端（= 白線の上端） */
const SHIELD: V2 = [2.06, 3.52];
/** 前面下部の実車輪郭。腰と裾を窓面より前へ出し、側面で段差を作らない。 */
const noseProjection = (x: number, y: number) => {
  const side = 1 - .18 * Math.min(1, Math.abs(x) / HW_30);
  const waist = Math.max(0, 1 - Math.abs(y - 1.62) / .58) * .18;
  const skirt = Math.max(0, 1 - Math.abs(y - .78) / .62) * .15;
  return (waist + skirt) * side;
};
const frontZ = (x: number, y: number) => {
  const glassHeight = Math.max(0, (y - SHIELD[0]) / (YTOP - SHIELD[0]));
  return SL.depth * glassHeight + SL.bow * (x / HW_30) ** 2 - noseProjection(x, y);
};
/** 扉（先頭車は運転台の後ろ、中間車は後ろの車端）の中心と幅 */
const DOOR_W = .9;
const doorZ = (hz: number, head: boolean) => head ? -hz + 2.9 : hz - 1.2;

/** 側面（head = 前端 -Z に運転台）。open = 扉を開けた状態 */
export function paint30000Side(Lb: number, head: boolean, open = false): SheetMaps {
  const s = sideSheet(Lb, YTOP), hz = Lb / 2;
  const grd = s.c.createLinearGradient(0, 0, 0, s.H); grd.addColorStop(0, IVORY[0]); grd.addColorStop(1, IVORY[1]);
  s.base(grd, .28, .1);
  s.rect(-hz - 1, hz + 1, ROOF_Y + .05, YTOP + .1, '#e9e5da', .45, .1);
  s.rect(-hz - 1, hz + 1, TOP_LINE[0], TOP_LINE[1], RED, .3, .12);
  s.rect(-hz - 1, hz + 1, Y0 - .1, RED_TOP, RED, .3, .12);
  s.rect(-hz - 1, hz + 1, STRIPE[0], STRIPE[1], IVORY[0], .3, .1);
  s.rect(-hz - 1, hz + 1, STRIPE2[0], STRIPE2[1], IVORY[0], .3, .1);
  const dz = doorZ(hz, head);
  // 窓（大きな固定窓。角は丸い）
  const win = (a:number,z:number) => { s.glass(a,z,...WIN,'#4a5759',.09,['#50686c','#26373a']);coachView(s,a,z,...WIN,1.0,'rgba(91,62,59,.85)'); };
  const row = (a: number, b: number) => {
    const n = Math.max(1, Math.round((b - a) / 1.95)), w = (b - a - .2 * (n + 1)) / n;
    for (let i = 0; i < n; i++) { const z0 = a + .2 + i * (w + .2); win(z0, z0 + w); }
  };
  if (head) {
    // 展望窓は側面の肩まで回り込み、その後ろに乗務員室の側窓が続く。
    s.glass(-hz + 1.38, -hz + 1.85, WIN[0] + .1, 3.22, '#69716d', .04); // 運転台の側窓
    row(dz + DOOR_W / 2 + .1, hz - .25);
  } else row(-hz + .25, dz - DOOR_W / 2 - .1);
  paintDoor(s, dz, DOOR_W, 3.0, WIN, '#efeae0', open, true,.7,.4,3);
  if (!open) {
    // 扉も車体と同じ塗り分け（窓の下は赤・白の細線）
    s.rect(dz - DOOR_W / 2, dz + DOOR_W / 2, 1.16, RED_TOP, RED, .3, .12);
    s.rect(dz - DOOR_W / 2, dz + DOOR_W / 2, STRIPE[0], STRIPE[1], IVORY[0], .3, .1);
    s.rect(dz - DOOR_W / 2, dz + DOOR_W / 2, STRIPE2[0], STRIPE2[1], IVORY[0], .3, .1);
  }
  doorReveal(s,dz,DOOR_W/2,1.16,3.0,'slide',open);
  return s.textures();
}

/** 前面シート（正面から見て左 = +X） */
export function paint30000Face(): SheetMaps {
  const s = faceSheet(FACE_WIDTH,YTOP,1024,768);
  const grd = s.c.createLinearGradient(0, 0, 0, s.H); grd.addColorStop(0, IVORY[0]); grd.addColorStop(1, IVORY[1]);
  s.base(grd, .28, .1);
  // 「く」の字の大型曲面窓。中央桟を置かない一枚窓で、
  // 30000系固有の非貫通・展望重視の前面を表現する。
  const edge=(inset:number):V2[]=>{
    const r:V2[]=[[0,3.545-inset],[.73,3.53-inset],[1.24,3.48-inset],[1.51,3.38-inset],
      [1.74,3.31-inset],[1.97,3.23-inset],[2.08-inset,3.15-inset],[2.12-inset,2.75],
      [2.05-inset,2.43+inset],[1.94,2.26+inset],[1.69,2.18+inset],[1.40,2.125+inset],[0,2.06+inset]];
    return [...r,...r.slice(1,-1).reverse().map(([x,y]):V2=>[-x,y])];
  };
  s.poly(edge(-.023),'#7d847d',.38,.34);
  s.poly(edge(.007),'#192326',.41,.17);
  const windscreen=edge(.036);
  s.poly(windscreen,'#405155',.24,.22);
  cabLight(s,windscreen,[-2.08,2.08,2.06,3.55],'panorama');
  // 展望窓の内側に見える運転台の上面、窓上の遮光部とワイパーの受け。
  s.poly([[-1.20, 2.10], [1.20, 2.10], [1.16, 2.24], [.56, 2.32], [-.65, 2.29], [-1.16, 2.22]], '#333e41', .38, .12);
  s.rect(-1.20, 1.20, 3.36, 3.46, '#293638', .22, .16, .04);
  s.rect(-FACE_WIDTH, FACE_WIDTH, RED_TOP, 2.06, '#e8e3d9', .38, .12);
  for(const side of [-1,1])s.rect(side*2.06,side*FACE_WIDTH,...TOP_LINE,RED,.3,.12);
  // ガラスの下: 白 → 赤帯 → 白線 → 赤帯（灯具・愛称表示）→ 白線 → 赤
  s.rect(-FACE_WIDTH, FACE_WIDTH, RED_TOP - .3, RED_TOP, RED, .3, .12);
  s.rect(-FACE_WIDTH, FACE_WIDTH, STRIPE[0], STRIPE[1], IVORY[0], .3, .1);
  s.rect(-FACE_WIDTH, FACE_WIDTH, STRIPE2[1], STRIPE[0], RED, .3, .12);
  s.rect(-FACE_WIDTH, FACE_WIDTH, ...STRIPE2, IVORY[0], .3, .1);
  s.rect(-FACE_WIDTH, FACE_WIDTH, Y0 - .1, STRIPE2[0], RED, .4, .12);
  // 灯具（四角い銀の枠）と愛称表示の枠
  for (const sx of [-1, 1]) {
    s.rect(sx * .92 - .19, sx * .92 + .19, 1.31, 1.66, '#b8bcc0', .3, .6, .04);
    s.rect(sx * .92 - .15, sx * .92 + .15, 1.34, 1.63, '#1a1c20', .2, .3, .03);
  }
  s.rect(-.5, .5, 1.32, 1.64, '#d8d6d0', .3, .4, .03);
  // 前面中央の愛称表示は実車の赤帯に埋め込まれた独立表示器。
  s.rect(-.46, .46, 1.35, 1.61, '#f4ead1', .4, .08, .02);
  s.text('こうや', 0, 1.485, .18, '#6a2a21', 800);
  s.emit(-HW_30, HW_30, Y0, YTOP + .1, '#000'); // 夜は運転台の窓を光らせない
  return s.textures();
}

/** 1両分のジオメトリ */
export function build30000Car(kind: CarKind, Lb: number, panZ: readonly number[] = []): CarParts {
  const hz = Lb / 2, head = kind === 'head', zf = -hz, roofTop = YTOP;
  const zSkin=(x:number,y:number)=>zf+frontZ(x,y);
  const cab=head?southernCab(HALF,YTOP,HW_30,R,Lb,zSkin,.88,FACE_WIDTH,WRAP,DEPTH):undefined;
  const shell=cab?.shell??shellGeo(HALF,[{z:-hz,inset:0},{z:hz,inset:0}],YTOP,Lb);
  const b = new GeoBatch(), add = adder(b), lit = new GeoBatch(), tl = new GeoBatch();
  const glows: THREE.Vector3[] = [];
  addEndWall(b, hz, HALF, YTOP, HW_30, 0xe4dfd2);
  let face: THREE.BufferGeometry | undefined;
  if (head) {
    face = cab!.face;
    const zAt = (x: number, y: number) => zf + frontZ(x, y) - .006;
    for (const sx of [-1, 1]) {
      const x = sx * .92;
      // 実車の縦長ケース。上灯を前照灯、下灯を尾灯として上下に分ける。
      const yaw = -Math.atan(2 * SL.bow * x / (SL.hw * SL.hw));
      add(x, 1.53, zAt(x, 1.53) - .025, .27, .39, .05, 0x8f9091, 0, yaw);
      add(x, 1.53, zAt(x, 1.53) - .060, .22, .34, .025, 0x34363a, 0, yaw);
      b.add('paint', P.cyl, M(x, 1.42, zAt(x, 1.42) - .09, yaw, .13, .02, .13, Math.PI / 2), 0x563531);
      lit.add('l', P.cyl, M(x, 1.62, zAt(x, 1.62) - .09, yaw, .15, .02, .15, Math.PI / 2), 0xffffff);
      glows.push(new THREE.Vector3(x, 1.62, zAt(x, 1.62) - .2));
      tl.add('l', P.cyl, M(x, 1.42, zAt(x, 1.42) - .107, yaw, .13, .02, .13, Math.PI / 2), 0xff2020);
    }
    apron(b,{width:HALF[0][0],r:R,inner:.82,lowerInner:.68,toe:1.12,depth:1.18,bottom:.32,setback:.19,color:0x702b25, recessedBeam:true,
      skin:(x,d)=>zf+d+(1-THREE.MathUtils.smoothstep(d,R,DEPTH))*frontZ(x,Y0)});
    for (const sx of [-1,1]) wiper(b,sx,[.66,2.095],[.54,2.39],[.37,2.75],zAt);
  } else addEndWall(b, -hz, HALF, YTOP, HW_30, 0xe4dfd2);
  addUnderfloor(b, Lb, 'pan', {support:'direct', frame: 0x3a3d42, equip: 0x2b2e33, bogie: 0x24272b, frontCut: head ? .62 : 0, equipmentDetail:true });
  // 屋根上: 低い冷房装置2基（アイボリー系）
  // 30001 / 30101 side photographs: a long, nearly continuous central skirt
  // to the HVAC, with five grouped dark intakes; the end pantographs are left alone.
  profiledRoofCooler(b,0,roofTop,1.60,.175,Lb*.49,0xc5c9c7,false);
  for(const side of [-1,1])for(const [p,w] of [[-.335,.095],[-.060,.095],[.087,.058],[.158,.052],[.292,.078]] as const) {
    const z=p*Lb*.49;
    add(side*.744,roofTop+.086,z,.021,.118,Lb*.49*w,0x52595b,0,0,side*.245);
  }
  // パンタ位置は編成側で指定し、冷房装置と干渉しない位置だけを受け取る。
  for (const p of panZ) addCrossArm(b, p, roofTop - .02);
  return { shell, face, paint: b.geometry('paint')!, head: lit.geometry('l') ?? undefined, tail: tl.geometry('l') ?? undefined, glows };
}
