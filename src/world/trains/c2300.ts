import { southernCab } from './southern-cab';
import { apron, pane, wiper, coachView, doorReveal, profiledRoofCooler } from './southern-koya-finish';
// 山岳線用 2300系: 18m 級ステンレス車体・片側2扉・2両ユニット（両車とも運転台・パンタ付き）・ワンマン対応
//  前面: FRP の平面的な顔を朱色一色で塗装、窓まわりは黒、中央の貫通扉も朱色、前照灯は貫通扉の上、尾灯は下部の左右
//  側面: 扉間に大きな1枚窓 3枚、車端は小さな下降窓、窓の上に朱色の細い線、窓の下に朱色〜橙のグラデーションの太い帯（実車はフィルム）
//  屋根: セミ集中式冷房2基、シングルアームパンタ（連結面寄り）、無線アンテナ
import * as THREE from 'three';
import { GeoBatch, M, P } from '../batch';
import {
  Y0, adder, addEndWall, addSingleArm, addUnderfloor, faceSheet, shellGeo, sideSheet,
  type CarKind, type CarParts, type SheetMaps, type V2,
} from './common';
import { mergeLed } from './commuter';

export const HW_23 = 1.37;
export const YTOP_23 = 3.76;
const ROOF: V2[] = [[HW_23, 3.36], [HW_23 - .05, 3.52], [HW_23 - .3, 3.65], [HW_23 - .75, 3.73], [0, YTOP_23]];
const HALF: V2[] = [[HW_23 - .06, Y0], [HW_23, 1.45], ...ROOF];
/** 客用扉の中心（片側2扉）と幅 */
const DOORS = [-4.3, 4.3], DOOR_W = 1.3;
/** 先頭部の丸み・乗務員扉 */
const R = .16, CREW_OFF = .6, CREW_W = .6;
/** 窓の上下端（側窓・客用扉の窓・乗務員扉の窓で共通） */
const WIN: V2 = [2.05, 2.9];
const RED = '#b92432', RED_D = '#a72531', LINE = '#e88a83';
const FACE_RED = '#c63742';
const ROOF_Y = 3.48, FACE_WIDTH=1.52, FRONT_MOULD_END=.245;

/** 窓の上下の帯（朱色。上は窓の上の細い線、下は窓の下の太い帯で、上から 朱 → 細い白 → 朱から橙へ抜けるグラデーション） */
function bands(s: ReturnType<typeof sideSheet>, hz: number) {
  s.rect(-hz - 1, hz + 1, 2.98, 3.06, RED, .35, .1); // 上の線は窓の上端（WIN[1] + 枠）に沿わせる
  s.rect(-hz - 1, hz + 1, 3.08, 3.1, LINE, .35, .1);
  // The 2301 Sakura film is a single orange-red field with a pale warm middle.
  // It continues across closed door leaves as well as between them.
  const g=lowerFilm(s);
  s.rect(-hz-1,hz+1,1.58,1.97,g,.35,.10);
}
function lowerFilm(s: ReturnType<typeof sideSheet>) {
  const g=s.c.createLinearGradient(0,s.Y(1.97),0,s.Y(1.58));
  g.addColorStop(0,'#b94238');g.addColorStop(.24,'#d66954');
  g.addColorStop(.50,'#ead5c3');g.addColorStop(.66,'#e0b6a1');g.addColorStop(1,'#be483b');
  return g;
}

/** 側面（head = 前端 -Z に乗務員扉）。open = 客用扉を開けた状態 */
export function paint2300Side(Lb: number, head: boolean, open = false): SheetMaps {
  const s = sideSheet(Lb, YTOP_23), hz = Lb / 2;
  const grd = s.c.createLinearGradient(0, 0, 0, s.H); grd.addColorStop(0, '#d6dade'); grd.addColorStop(1, '#b6bcc3');
  s.base(grd, .36, .78);
  s.rect(-hz - 1, hz + 1, ROOF_Y, YTOP_23 + .1, '#a3a8ae', .6, .45);
  // ステンレスの継ぎ目（うっすら）
  for (let z = -hz + 1.6; z < hz; z += 2.9) s.rect(z, z + .015, Y0, ROOF_Y, 'rgba(0,0,0,.05)');
  bands(s, hz);
  if(head) { // Front-end moulding returns to the crew-door reveal, including the roof corner.
    s.rect(-hz-.02,-hz+FRONT_MOULD_END,Y0,YTOP_23+.03,FACE_RED,.35,.18);
    s.rect(-hz+.232,-hz+.245,1.07,3.54,'#952331',.40,.13);
  }
  const door = (zc: number, w: number, dbl: boolean) => {
    s.rect(zc - w / 2 - .03, zc + w / 2 + .03, 1.13, 3.06, '#868c93', .5, .3);
    if (open && dbl) {
      s.passengerDoor(zc, 1.16,w,3.03);
      s.glass(zc - w / 2, zc + w / 2, 1.16, 3.03, '', 0, ['#4a463e', '#23262b']);
      s.rect(zc - w / 2, zc + w / 2, 1.16, 1.3, '#5b5f66', .6, .1);
      s.rect(zc - w / 2, zc + w / 2, 2.96, 3.03, '#d9d6c8', .5, 0);
      for (const sg of [-1, 1]) s.rect(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, 3.03, '#c4c9cf', .4, .7);
      s.emit(zc - w / 2, zc + w / 2, 1.16, 3.03, s.emitGrad(1.3, 3.03, '#ffffff', '#6a5e48'));
      s.emit(zc - w / 2, zc + w / 2, 1.16, 1.3, '#000');
      for (const sg of [-1, 1]) s.emit(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, 3.03, '#000');
      doorReveal(s,zc,w/2,1.16,3.03,'slide',true);
      return;
    }
    s.rect(zc - w / 2, zc + w / 2, 1.16, 3.03, '#c6cbd1', .4, .7);
    s.rect(zc-w/2,zc+w/2,1.58,1.97,lowerFilm(s),.35,.10);
    if (dbl) {
      s.rect(zc - .012, zc + .012, 1.16, 3.03, '#5e646b');
      for (const sg of [-1, 1]) s.glass(zc + sg * w / 4 - .2, zc + sg * w / 4 + .2, WIN[0], WIN[1], '#5a6067', .06);
    } else s.glass(zc - .19, zc + .19, WIN[0], WIN[1], '#5a6067', .03);
    doorReveal(s,zc,w/2,1.16,3.03,dbl?'slide':'crew');
  };
  for (const d of DOORS) door(d, DOOR_W, true);
  const BIG = 1.7; // 扉間の1枚窓の幅
  const big = (zc:number) => { s.glass(zc-BIG/2,zc+BIG/2,...WIN,'#465052',.08,['#5f7376','#334344']);coachView(s,zc-BIG/2,zc+BIG/2,...WIN,.9,'rgba(93,75,70,.69)'); };
  const drop = (zc: number) => s.glass(zc - .42, zc + .42, WIN[0], WIN[1], '#565c63', .05); // 車端の下降窓
  // 扉間: 大窓3枚
  const a = DOORS[0] + DOOR_W / 2, b = DOORS[1] - DOOR_W / 2, gap = (b - a - 3 * BIG) / 4;
  for (let i = 0; i < 3; i++) big(a + gap * (i + 1) + BIG * i + BIG / 2);
  // 後端（連結面側）: 下降窓2枚
  const e0 = DOORS[1] + DOOR_W / 2;
  drop(e0 + .7); drop(e0 + 1.75);
  if (head) {
    const crewZ = -hz + CREW_OFF;
    door(crewZ, CREW_W, false);
    // 乗務員扉と客用扉の間: 大窓1枚（運転台後ろのクロスシート部）
    const f0 = crewZ + CREW_W / 2 + .2, f1 = DOORS[0] - DOOR_W / 2 - .25;
    big((f0 + f1) / 2);
    // ワンマン表示灯（乗務員扉の後ろ上）
    s.rect(f0 - .05, f0 + .25, 3.28, 3.38, '#202428', .3, .2);
  } else { drop(-e0 - .7); drop(-e0 - 1.75); }
  return s.textures();
}

/** 前面シート（正面から見て左 = +X） */
export function paint2300Face(): SheetMaps {
  const s = faceSheet(FACE_WIDTH, YTOP_23,1024,768);
  const shade=s.c.createLinearGradient(0,0,0,s.H);
  shade.addColorStop(0,'#df575e');shade.addColorStop(.15,FACE_RED);shade.addColorStop(.78,FACE_RED);shade.addColorStop(1,'#a92734');
  s.base(shade,.34,.20);
  // Tall separate window housings seat into the red FRP face; red remains visible between all three panes.
  for(const side of [-1,1]){
    const lo=side<0?-1.20:.51, hi=side<0?-.51:1.20;
    s.rect(lo-.041,hi+.041,1.90,3.55,'#701e2b',.33,.16,.095);
    s.rect(lo,hi,1.94,3.52,'#202726',.34,.10,.085);
    s.rect(lo+.032,hi-.032,2.04,3.17,'#809090',.42,.20,.063);
    pane(s,lo+.048,hi-.048,2.06,3.145,.055,'commuter',side);
    s.rect(lo+.05,hi-.05,3.18,3.45,'#343b3c',.45,.08,.055);
    s.rect(lo+.02,hi-.02,1.506,1.715,'#84313a',.40,.12,.022);
    s.rect(lo+.035,hi-.035,1.522,1.695,'#333a3c',.33,.18,.022);
  }
  s.rect(-.44,.44,1.17,3.42,'#5c2430',.35,.12,.085);
  s.rect(-.40,.40,1.23,3.37,FACE_RED,.33,.17,.071);
  s.rect(-.33,.33,1.92,3.22,'#bcc3c3',.36,.47,.058);
  s.cabGlass(-.265,.265,2.31,3.14,'#323c3e',.045);
  pane(s,-.254,.254,2.32,3.13,.035,'commuter');
  s.rect(-.17,.17,1.24,1.285,'#9a9e9c');
  // 車番・ワンマン表示（架空）
  s.text('2301', -.98, 1.38, .145, '#e6ded8', 600);
  s.rect(.72, 1.22, 1.29, 1.43, '#f2f4f6', .4, 0, .02);
  s.text('ワンマン', .97, 1.36, .1, RED_D, 800);
  s.emit(-HW_23,HW_23,Y0,YTOP_23+.1,'#000');
  return s.textures();
}

/** 1両分のジオメトリ（2両ユニットの各車 = 運転台付き。head 以外は中間車として妻面両側） */
export function build2300Car(kind: CarKind, Lb: number, panZ: readonly number[]): CarParts {
  const hz = Lb / 2, head = kind === 'head', zf = -hz;
  // The FRP panel is almost upright in the reference. Only ease the far shoulder;
  // the distinctive red doorway and nearly-flat window alignment must remain.
  const zAt=(x:number,y:number)=>zf+.022*Math.max(0,Math.abs(x)-.38)**2+.17*Math.max(0,y-3.47)**2;
  const cab=head?southernCab(HALF,YTOP_23,HW_23,R,Lb,zAt,.70,FACE_WIDTH,FRONT_MOULD_END):undefined;
  const shell=cab?.shell??shellGeo(HALF,[{z:-hz,inset:0},{z:hz,inset:0}],YTOP_23,Lb);
  const b = new GeoBatch(), add = adder(b), lit = new GeoBatch(), tl = new GeoBatch();
  const glows: THREE.Vector3[] = [];
  const roofTop = YTOP_23;
  for (const sx of [-1, 1]) add(sx * (HW_23 - .03), ROOF_Y + .02, 0, .04, .04, Lb - (head ? .5 : 0), 0x8d939a);
  addEndWall(b, hz, HALF, YTOP_23, HW_23, 0xb9bec4);
  let face: THREE.BufferGeometry | undefined, led: THREE.BufferGeometry | undefined, led2: THREE.BufferGeometry | undefined;
  if (head) {
    face = cab!.face;
    const z = zf - .005;
    // 貫通扉の枠と手すり、渡り板
    add(0, 3.435, z - .025, .95, .039, .045, 0x414445);
    for (const sx of [-1, 1]) add(sx * .455, 2.305, z - .028, .038, 2.23, .046, 0x4c5051);
    for (const sx of [-1,1]) add(sx*.87,1.86,z-.025,.27,.018,.032,0x9fa8a4);
    add(0, 1.2, z - .1, .86, .05, .22, 0x9da3aa);
    // 前照灯（貫通扉の上、LED 2灯）と尾灯・標識灯（下部左右）
    add(0,3.566,z-.030,.77,.205,.053,0x403e40);
    add(0,3.566,z-.061,.715,.155,.020,0x272d2e);
    for (const side of [-1,1]) {
      const lens=(batch:GeoBatch,key:string,x:number,y:number,diam:number,dz:number,color:number)=>{
        batch.add(key,P.cyl,M(side*x,y,z-dz,0,diam,.015,diam,Math.PI/2),color);
      };
      lens(b,'paint',.176,3.566,.127,.077,0x939e9c);
      lens(b,'paint',.176,3.566,.105,.087,0x535b5c);
      lens(lit,'l',.176,3.566,.083,.096,0xffffff);
      glows.push(new THREE.Vector3(side*.176,3.566,z-.19));
      lens(b,'paint',.894,1.605,.122,.027,0x8f9390);
      lens(b,'paint',.894,1.605,.094,.037,0x62423c);
      lens(tl,'l',.894,1.605,.080,.048,0xffffff);
      add(side*1.075,1.605,z-.032,.102,.087,.018,0x605143);
      for(const dx of [-.028,0,.028]) lit.add('l',P.box,M(side*1.075+dx,1.605,z-.055,0,.019,.052,.014),0xffbc6c);
    }
    // 行先 LED（窓まわりの黒の上部）: 正面から見て左 = 種別、右 = 行先の2面
    // 表示器を左右の前面窓の上部へ収め、赤い幕板ではなくガラス内に見せる。
    led = mergeLed([[.86, 3.29, .50]], zf - .003, .15);
    led2 = mergeLed([[-.86, 3.29, .50]], zf - .003, .15);
    apron(b,{width:HALF[0][0],r:R,inner:.96,lowerInner:.84,toe:1.17,depth:.70,bottom:.32,setback:.085,color:0x696e73,skin:(x,d)=>zf+d+(zAt(x,Y0)-zf)*(1-THREE.MathUtils.smoothstep(d,R,1.4))});
    // ワイパー・後写鏡（ワンマン用の大きめのミラー）
    for (const sx of [-1,1]) wiper(b,sx,[.58,2.035],[.84,2.12],[1.06,2.31],zAt);
    for (const sx of [-1, 1]) {
      add(sx * (HW_23 + .1), 2.9, zf + .4, .06, .32, .22, 0x222529);
      add(sx * (HW_23 + .04), 3.1, zf + .4, .14, .03, .03, 0x55595f);
    }
    // 屋根上の無線アンテナ
    add(0, roofTop + .04, zf + 1.1, .7, .05, .3, 0x6f747a);
    add(0, roofTop + .2, zf + 1.1, .03, .3, .03, 0x2a2d31);
  } else addEndWall(b, -hz, HALF, YTOP_23, HW_23, 0xb9bec4);
  addUnderfloor(b, Lb, 'pan', {support:'rubber-direct', frame: 0x3a3d42, equip: 0x2b2e33, bogie: 0x24272b, frontCut:head?.60:0,equipmentDetail:true });
  // セミ集中式冷房2基
  for (const z of [-3.6, 2.0]) {
    if (panZ.some(p => Math.abs(z - p) < 1.8)) continue;
    profiledRoofCooler(b,z,roofTop,1.7,.24,2.4,0xaeb7b9);
  }
  add(0, roofTop + .03, 0, .45, .06, Lb - 2.4, 0x868b91); // 屋根上の配線ダクト
  // パンタ位置は編成データから受け取り、冷房装置との干渉を呼び出し側で避ける。
  for (const p of panZ) addSingleArm(b, p, roofTop - .02);
  return { shell, face, paint: b.geometry('paint')!, led, led2, head: lit.geometry('l') ?? undefined, tail: tl.geometry('l') ?? undefined, glows };
}
