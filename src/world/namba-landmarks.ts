import { JR_CROSSING as JR } from '../route/namba-sites';
import { crushedStone } from './north/stone';
import { tieFaces } from './north/tie-faces';
import type { TerminalPart } from './north/namba';
import {northPart} from './north/field';
// 南海本線 堺〜難波（route.id = 'namba'）専用の景観（描画専用・静的）。実在の名称・ロゴは持たない概形。
//   1. 七道駅の北西にある大型商業施設と、駅前広場から道路を跨いで2階へ至る歩行者デッキ
//   2. 新今宮の下をくぐる JR 高架（4線・s≈8530 で約93°に交差）と JR の島式ホーム2面
// ctx.rng は使わない（局所の PRNG）。列車は作らない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { FONT } from '../core/config';
import { GeoBatch, ChunkedBatch, P, M, onLight } from './batch';
import { cullByDistance } from './cull';
import { stationPilot } from './field/station-pilot';
import { canvasTex } from './canvas-tex';
import { getTerrain } from './terrain';

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const C = { wall: 0xd9d4c8, white: 0xf1eee6, slab: 0xc4c1b8, dark: 0x4e565c, steel: 0x8b9399, green: 0x6b9456, asphalt: 0x4b4e52, concrete: 0xb5b3aa };
const WARM = 0xffd9a0, RED = 0xff3a30;
const UVK = new Set(['mall', 'park', 'sign', 'lot']);

/** 夜に光る面（昼は暗いガラス色） */
function litMaterial(ctx: GameContext): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x4b5760 });
  const day = new THREE.Color(0x4b5760), night = new THREE.Color(0xffffff);
  onLight(ctx, f => m.color.copy(day).lerp(night, f));
  return m;
}
/** 昼の絵＋夜の窓明かりの2枚貼り */
function texMaterial(ctx: GameContext, day: THREE.Texture, emit: THREE.Texture, k: number, repeat: boolean): THREE.MeshLambertMaterial {
  if (repeat) for (const t of [day, emit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const m = new THREE.MeshLambertMaterial({ map: day, vertexColors: true, emissiveMap: emit, emissive: 0xffffff, emissiveIntensity: 0 });
  onLight(ctx, f => { m.emissiveIntensity = f * k; });
  return m;
}
const bodyMat = () => new THREE.MeshLambertMaterial({ vertexColors: true });

/** 地面基準のローカル座標（s・lat・地面からの高さ）で箱・面を積む道具 */
function localTools(ctx: GameContext) {
  const { track } = ctx, T = getTerrain(ctx);
  const yaw = (s: number) => -track.trackAt(s).phi;
  const pos = (s: number, lat: number, y: number) => { const p = track.at(s, lat, 0); p.y = T.groundY(s) + y; return p; };
  /** 箱: s0..s1・lat l0..l1・地面からの高さ y0..y1（長いものは seg ごとに分割して曲線に追従） */
  const box = (b: GeoBatch, key: string, s0: number, s1: number, l0: number, l1: number, y0: number, y1: number, color: number, seg = 64) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / seg)), ds = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const sc = s0 + ds * (i + .5), p = pos(sc, (l0 + l1) / 2, (y0 + y1) / 2);
      b.add(key, P.box, M(p.x, p.y, p.z, yaw(sc), Math.abs(l1 - l0), Math.abs(y1 - y0), ds + (n > 1 ? .05 : 0)), color);
    }
  };
  /** 線路側（dir=+1 は +X 向き）の壁面。タイル（tw×th [m]）で繰り返す */
  const faceX = (b: GeoBatch, key: string, s0: number, s1: number, lat: number, y0: number, y1: number, dir: 1 | -1, tw: number, th: number) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 64)), ds = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const sc = s0 + ds * (i + .5), p = pos(sc, lat + dir * .06, (y0 + y1) / 2);
      b.add(key, P.plane, M(p.x, p.y, p.z, yaw(sc) + dir * Math.PI / 2, ds, y1 - y0, 1), 0xffffff, [0, 0, ds / tw, (y1 - y0) / th]);
    }
  };
  /** s 方向の端面（dir=+1 は s の小さい側を向く） */
  const faceZ = (b: GeoBatch, key: string, s: number, l0: number, l1: number, y0: number, y1: number, dir: 1 | -1, tw: number, th: number) => {
    const sc = s - dir * .06, p = pos(sc, (l0 + l1) / 2, (y0 + y1) / 2);
    b.add(key, P.plane, M(p.x, p.y, p.z, yaw(s) + (dir > 0 ? 0 : Math.PI), Math.abs(l1 - l0), y1 - y0, 1), 0xffffff, [0, 0, Math.abs(l1 - l0) / tw, (y1 - y0) / th]);
  };
  return { track, T, yaw, pos, box, faceX, faceZ };
}

// ================= 1. 七道の大型商業施設 =================
// OSMの駅前交差道路（lat=-18付近でs≈1721m）より北にモールを配置。
const MALL_S = { a0: 1740, a1: 2020 };
/** 公式の駅前広場→立体横断施設→モール2Fを参考にしたゲーム内寸法。実測値ではない。 */
export const SHICHIDO_DECK = {
  mallFace: -46, floor: 5.5, slab: .42,
  south: 1714, north: 1748, lat0: -20.5, lat1: -16.5,
  turnFrom: 1744, stairFoot: 1702, elevatorLat: -23.5, elevatorS: 1710.5,
} as const;

function buildMall(ctx: GameContext): void {
  const { yaw, pos, box, faceX, faceZ } = localTools(ctx);
  const far = new GeoBatch(UVK), near = new GeoBatch(UVK), lit = new GeoBatch();
  const rnd = seeded(5150);

  // 外壁タイル: 8ベイ×4層（32m×22m）。昼の絵と夜の窓明かりを同じ乱数で描く
  const cells: { glass: number; on: number; tone: number }[] = [];
  for (let i = 0; i < 32; i++) cells.push({ glass: rnd() < .8 ? 1 : 0, on: rnd() < .82 ? 1 : 0, tone: Math.floor(rnd() * 3) });
  const glassCol = ['#5f7f93', '#587a8f', '#6a8aa0'], accent = ['#c9b99a', '#b8c4cf', '#d3b9a6'];
  const mallDay = canvasTex(512, 256, (g) => {
    g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, 512, 256);
    cells.forEach((c, i) => {
      const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
      g.fillStyle = '#c3beb1'; g.fillRect(x, y, 64, 12);
      if (c.glass) {
        g.fillStyle = glassCol[c.tone]; g.fillRect(x + 3, y + 14, 58, 38);
        g.fillStyle = '#dcd8cc'; g.fillRect(x + 31, y + 14, 2, 38);
      } else { g.fillStyle = accent[c.tone]; g.fillRect(x + 3, y + 14, 58, 38); }
      g.fillStyle = '#b9b4a6'; g.fillRect(x, y + 56, 64, 8);
    });
  });
  const mallEmit = canvasTex(512, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    cells.forEach((c, i) => {
      if (!c.glass || !c.on) return;
      const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
      g.fillStyle = c.tone === 1 ? '#fff1d2' : '#ffe2a6'; g.fillRect(x + 3, y + 14, 58, 38);
      g.fillStyle = '#000'; g.fillRect(x + 31, y + 14, 2, 38);
    });
  });
  const parkDay = canvasTex(128, 64, (g) => {
    g.fillStyle = '#3d4348'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#bdbab1'; g.fillRect(0, 0, 128, 10); g.fillRect(0, 50, 128, 14);
    g.fillStyle = '#c9c6bd'; g.fillRect(0, 10, 6, 40); g.fillRect(64, 10, 6, 40);
  });
  const parkEmit = canvasTex(128, 64, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#7a6a45'; g.fillRect(10, 12, 44, 3); g.fillRect(74, 12, 44, 3);
  });
  const signTex = canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#12365c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2b632'; g.fillRect(0, h - 18, w, 18); g.fillRect(0, 0, w, 10);
    g.fillStyle = '#ffffff'; g.font = `900 108px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SHICHIDO MALL', w / 2, h / 2 - 4);
  });
  const lotTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#4b4e52'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d7d7d0';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 2, 40); g.fillRect(i * 32, 88, 2, 40); }
    g.fillRect(0, 0, 128, 2); g.fillRect(0, 126, 128, 2);
  });

  const farGroup = new THREE.Group(), nearGroup = new THREE.Group();
  farGroup.name = 'namba-mall-far'; nearGroup.name = 'namba-mall-near';

  const LT = 32, LH = 22;                        // 外壁タイル [m]
  const { a0, a1 } = MALL_S;
  const aL0 = -46, aL1 = -100;                   // 本館（線路側 -46）
  // ---- 本館（4層 22m）
  box(far, 'body', a0, a1, aL1, aL0, 0, LH, C.wall);
  faceX(far, 'mall', a0, a1, aL0, 0, LH, 1, LT, LH);
  faceZ(far, 'mall', a0, aL1, aL0, 0, LH, 1, LT, LH);
  faceZ(far, 'mall', a1, aL1, aL0, 0, LH, -1, LT, LH);
  box(far, 'body', a0 - .4, a1 + .4, aL1 - .4, aL0 + .4, LH, LH + 1.1, C.white);        // パラペット
  // Follow exactly the five chord transforms of faceX. Leave the deck
  // entrance and sign bays unobstructed, retain the original lit glazing.
  for(let start=a0;start<a1;start+=56){
    const centre=start+28;
    for(let q=4;q<56;q+=8){
      const s=start+q;
      if(s<1755||Math.abs(s-1775)<20||Math.abs(s-1950)<20)continue;
      const v=pos(centre,aL0,0);
      northPart(ctx.scene,'Store',M(v.x,v.y,v.z,yaw(centre)).clone().multiply(M(0,0,centre-s,0)));
    }
  }
  // 1階の庇と低い基壇（店舗の連続ガラスの上）
  box(near, 'body', a0, a1, aL0, aL0 + 2.4, 5.0, 5.35, C.steel);
  box(near, 'body', a0, a1, aL0, aL0 + .5, 11.0, 11.3, C.white);                         // 3階床の帯
  // ---- 別館（3層 16.5m）・映画館（窓なし 25m）
  box(far, 'body', a0, 1840, -150, aL1, 0, 16.5, C.wall);
  faceX(far, 'mall', a0, 1840, aL1, 0, 16.5, 1, LT, LH);
  faceZ(far, 'mall', a0, -150, aL1, 0, 16.5, 1, LT, LH);
  box(far, 'body', a0 - .3, 1840 + .3, -150 - .3, aL1 + .3, 16.5, 17.5, C.white);
  box(far, 'body', 1860, 1935, -148, aL1, 0, 25, 0x8e98a6);
  box(far, 'body', 1859.5, 1935.5, -148.5, aL1 + .5, 25, 25.8, C.slab);
  box(near, 'body', 1860.2, 1934.8, aL1 - 12.2, aL1, 17, 21, 0x6a7482);                  // 映画館の大壁面（帯）
  // ---- 立体駐車場（5層・開放型）
  const pk = { s0: 1935, s1: 2020, l0: -180, l1: -104 };
  box(far, 'body', pk.s0, pk.s1, pk.l0, pk.l1, 0, 16.4, C.slab);
  faceX(far, 'park', pk.s0, pk.s1, pk.l1, 0, 16, 1, 8, 3.2);
  faceZ(far, 'park', pk.s0, pk.l0, pk.l1, 0, 16, 1, 8, 3.2);
  faceZ(far, 'park', pk.s1, pk.l0, pk.l1, 0, 16, -1, 8, 3.2);
  box(far, 'body', pk.s0 - .2, pk.s1 + .2, pk.l0 - .2, pk.l1 + .2, 16, 17.2, C.white);
  box(near, 'body', pk.s0 + 30, pk.s0 + 42, pk.l1 - 14, pk.l1, 17.2, 23, C.steel);        // 斜路の塔屋
  // サービスヤード棟（低い倉庫）
  box(far, 'body', 1742, 1836, -182, -154, 0, 8, 0xb9bcc0);
  box(far, 'body', 1740.5, 1837.5, -183, -153, 8, 8.4, C.slab);

  // ---- 屋上の設備・看板
  for (let i = 0; i < 16; i++) {
    const s = a0 + 12 + rnd() * (a1 - a0 - 24), l = aL0 - 8 - rnd() * (aL0 - aL1 - 16), w = 2 + rnd() * 4;
    box(near, 'body', s - w / 2, s + w / 2, l - w / 2, l + w / 2, LH + 1.1, LH + 1.1 + 1.2 + rnd() * 1.6, i % 3 ? C.steel : C.slab);
  }
  const sign = (s: number, y0: number, y1: number, len: number, onSide: boolean) => {
    // 看板: 本館の線路側壁面（onSide）または西端の壁面
    if (onSide) {
      const p = pos(s, aL0 + .12, (y0 + y1) / 2);
      far.add('sign', P.plane, M(p.x, p.y, p.z, yaw(s) + Math.PI / 2, len, y1 - y0, 1), 0xffffff);
    } else {
      const sc = a0 - .12, p = pos(sc, (aL0 + aL1) / 2, (y0 + y1) / 2);
      far.add('sign', P.plane, M(p.x, p.y, p.z, yaw(sc), len, y1 - y0, 1), 0xffffff);
    }
  };
  sign(1775, 17, 21.2, 30, true);
  sign(1950, 17, 21.2, 30, true);
  sign(0, 14.5, 19, 32, false);
  // 屋上の航空障害灯（映画館棟・本館の端）
  for (const [s0, l0] of [[1865, -142], [1930, -104], [a1 - 3, aL1 + 3]] as const) box(lit, 'lit', s0 - .3, s0 + .3, l0 - .3, l0 + .3, 26, 26.6, RED);
  // 道路沿いの袖看板（ポール）
  const pylon = (s: number, l: number) => {
    box(near, 'body', s - .4, s + .4, l - .4, l + .4, 0, 11, C.steel);
    const p = pos(s - .5, l, 10);
    far.add('sign', P.plane, M(p.x, p.y, p.z, yaw(s), 8, 2.2, 1), 0xffffff);
  };
  pylon(1770, -40); pylon(2015, -40);

  // ---- 駐車場・前面道路・街灯
  const lotPlane = (s0: number, s1: number, l0: number, l1: number) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 40)), ds = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const sc = s0 + ds * (i + .5), p = pos(sc, (l0 + l1) / 2, .06);
      far.add('lot', P.plane, M(p.x, p.y, p.z, yaw(sc), Math.abs(l1 - l0), ds + .05, 1, -Math.PI / 2), 0xffffff, [0, 0, Math.abs(l1 - l0) / 10, ds / 10]);
    }
  };
  // 駅前道路の南側には駐車場を延ばさない。
  lotPlane(1740, 1935, -188, -154);
  lotPlane(2020, 2038, -188, -46);
  box(far, 'body', 1760, 2038, -46, -14, .0, .08, C.asphalt);                          // 前面道路・バス乗り場
  // Match the five paved chords of the bus loop including the slope.
  const paving=(s:number,x:number,y:number)=>{
    const centre=1760+(Math.floor((s-1760)/55.6)+.5)*55.6,p=pos(centre,-30,.08);
    return M(p.x,p.y,p.z,yaw(centre)).clone().multiply(M(x,y,centre-s,0));
  };
  let paved=false;
  for(let i=0;i<25;i++)paved=northPart(ctx.scene,'Plaza',paving(1760+(i+.5)*11.12,0,0));
  if(!paved){
    for(const l of [-34.2,-14.4])box(near,'body',1760,2038,l-.2,l+.2,.08,.1,0xe6e2c2);
  }
  for (let s = 1770; s < 2025; s += 32) {
    if(!northPart(ctx.scene,'Shelter',paving(s,10,.102))){
      box(near,'body',s-.1,s+.1,-22,-18,0,5.6,C.steel);
      box(near,'body',s-3,s+3,-22.4,-17.6,5.6,5.9,C.white);
    }
  }
  const poleLots: [number, number][] = [];
  for (let s = 1760; s < 1935; s += 38) for (const l of [-70, -120, -170]) if (!(s > 1740 && l > -150 && s < 1935 && l < -46)) poleLots.push([s, l]);
  for (let s = 1770; s < 2035; s += 30) poleLots.push([s, -43]);
  for (const [s, l] of poleLots) {
    box(near, 'body', s - .13, s + .13, l - .13, l + .13, 0, 8.5, C.steel);
    box(lit, 'lit', s - .6, s + .6, l - .4, l + .4, 8.5, 8.7, WARM);
  }
  // 街路樹（前面道路の外側）
  for (let s = 1770; s < 2030; s += 22) {
    const p=pos(s,-29,.202);
    const base=paving(s,1,.122);
    if(northPart(ctx.scene,'Tree',base.clone().multiply(M(0,.26,0,s*.23,.92,.81+s%3*.09,.92))))
      northPart(ctx.scene,'Terrace',base.multiply(M(0,0,0,0,.91,.68,1)));
    else{
      near.add('body', P.boxB, M(p.x,p.y-.122,p.z,0,.3,3.4,.3),0x6d5640);
      near.add('body', P.sphere,M(p.x,p.y+4.48,p.z,0,3.8,3.6,3.8),0x5a8a4c);
    }
  }

  // ---- 駅前広場の立体横断施設（南→北に道路を跨ぎ、モール東側の2F入口へ）
  // 堺市都市計画提案（H25, 交通施設の変更理由）・イオンモール開業資料 p.4:
  // 高架ホームと店舗は直結しない。駅の地上改札から広場へ出て、階段・EVでデッキへ上がる。
  // https://www.city.sakai.lg.jp/shisei/toshi/keikakunitsuite/teian/teian_teppouchou.files/h25_teppouchou_shiryou_0-01.pdf
  // https://www.aeonmall.com/files/management_news/731/pdf.pdf
  const d = SHICHIDO_DECK, FY = d.floor;
  const S0 = d.south, S1 = d.north, L0 = d.lat0, L1 = d.lat1;
  const body = (s0: number, s1: number, l0: number, l1: number, y0: number, y1: number, color: number) =>
    box(near, 'body', s0, s1, l0, l1, y0, y1, color);
  const pane = (s0: number, s1: number, l0: number, l1: number, y0: number, y1: number) =>
    box(near, 'deck-glass', s0, s1, l0, l1, y0, y1, 0x91bbca);
  // 2本の床板は角で突き合わせ、同じ高さで入口枠まで達する。高架線路の高さは使わない。
  body(S0, S1, L0, L1, FY - d.slab, FY, C.slab);
  body(d.turnFrom, S1, d.mallFace - .14, L0, FY - d.slab, FY, C.slab);
  // 腰壁・ガラス手すり。歩行面を塞がず、右折部分と入口に開口を残す。
  const sideL = (s0: number, s1: number, l: number) => {
    body(s0,s1,l-.07,l+.07,FY,FY+.18,C.white);
    pane(s0,s1,l-.025,l+.025,FY+.18,FY+1.16);
    body(s0,s1,l-.09,l+.09,FY+1.16,FY+1.25,C.steel);
    for(let s=s0+.8;s<s1;s+=2.3) body(s-.045,s+.045,l-.07,l+.07,FY+.18,FY+1.22,C.steel);
  };
  const sideS = (s: number, l0: number, l1: number) => {
    body(s-.07,s+.07,l0,l1,FY,FY+.18,C.white);
    pane(s-.025,s+.025,l0,l1,FY+.18,FY+1.16);
    body(s-.09,s+.09,l0,l1,FY+1.16,FY+1.25,C.steel);
    for(let l=l0+.8;l<l1;l+=2.3) body(s-.07,s+.07,l-.045,l+.045,FY+.18,FY+1.22,C.steel);
  };
  sideL(S0+4,d.turnFrom,L0); sideL(S0,S1,L1);
  sideS(d.turnFrom,d.mallFace,L0); sideS(S1,d.mallFace,L1);
  // 駅側の昇降設備と北側に橋脚。車道（s約1721m）には置かない。
  for (const s of [1713.4,1740]) for (const l of [L0+.4,L1-.4])
    body(s-.3,s+.3,l-.3,l+.3,0,FY-d.slab,C.steel);
  // 地上の駅舎入口（lat=-15付近）は、上り・下りとも同じ西側の駅前広場へ向ける。
  // 旧共通駅舎の40m箱は道路に張り出すため撤去。駅前道路から南側に収める。
  if (!stationPilot(ctx.scene, '七道')) {
    body(1695,1708,-15,-3,0,6.0,0xe2ded4);
    body(1694.85,1708.15,-15.2,-2.85,6.0,6.22,0x6b7680);
    body(1697,1706,-15.08,-15,.15,3.4,0x405764);
    body(1697,1706,-15.42,-15,3.45,3.62,C.white);
  }
  // 地上の駅舎入口から階段へ着地。階段は広場側からs増加方向へ上がる。
  body(d.stairFoot-3,d.stairFoot+1,L0-.2,-15.0,.02,.12,C.concrete);
  const risers = 30, run = (S0-d.stairFoot)/risers;
  for(let i=0;i<risers;i++) {
    const a=d.stairFoot+i*run, top=FY*(i+1)/risers;
    body(a,a+run+.012,L0,L1,0,top,C.slab);
    body(a,a+run,L0,L0+.09,top,top+.95,C.white);
    body(a,a+run,L1-.09,L1,top,top+.95,C.white);
  }
  // 駅前のEV塔を階段上の踊り場と連結。塔の地上入口とデッキ入口を表示する。
  const eS=d.elevatorS,eL=d.elevatorLat;
  body(eS-1.45,eS+1.45,eL-1.1,eL+1.1,0,FY+2.9,C.slab);
  body(eS-1.58,eS+1.58,eL-1.22,eL+1.22,FY+2.9,FY+3.15,C.white);
  for(const y of [.15,FY]) body(eS-.8,eS+.8,eL+1.1,eL+1.15,y,y+2.2,0x40515a);
  body(eS-1.3,S0+4,eL+1.1,L0+.05,FY-d.slab,FY,C.slab);
  body(eS-1.3,eS-1.2,eL+1.1,L0,FY,FY+1.2,C.white);
  body(eS+1.45,S0+4,eL+1.05,eL+1.15,FY,FY+1.2,C.white);
  body(S0+3.9,S0+4,eL+1.1,L0,FY,FY+1.2,C.white);
  // 実物同様、モール寄りのデッキには屋根。柱は手すりの線上に収める。
  const roofY = FY+2.65;
  body(1731,S1+.1,L0-.25,L1+.25,roofY,roofY+.22,C.white);
  body(d.turnFrom-.15,S1+.15,d.mallFace-.15,L0+.12,roofY,roofY+.22,C.white);
  for(const s of [1731.3,1736.8,1743.6,1747.6]) for(const l of [L0+.08,L1-.08])
    body(s-.09,s+.09,l-.09,l+.09,FY,roofY,C.steel);
  for(let l=L0-4;l>d.mallFace+1;l-=5.5) for(const s of [d.turnFrom+.08,S1-.08])
    body(s-.09,s+.09,l-.09,l+.09,FY,roofY,C.steel);
  // モール東側2Fの入口。床板・入口下枠は高さFYで一致。元の外壁の上に独立したガラス扉を表示する。
  body(d.turnFrom-.25,S1+.25,d.mallFace-.05,d.mallFace+.35,FY-.08,FY+2.9,C.steel);
  body(d.turnFrom+.35,S1-.35,d.mallFace+.35,d.mallFace+.43,FY+.03,FY+2.55,0x3f5766);
  body(d.turnFrom+.35,S1-.35,d.mallFace+.43,d.mallFace+.48,FY+.03,FY+.28,C.white);
  body((d.turnFrom+S1)/2-.035,(d.turnFrom+S1)/2+.035,d.mallFace+.43,d.mallFace+.50,FY+.05,FY+2.55,C.white);

  const mats = { body: bodyMat(), mall: texMaterial(ctx, mallDay, mallEmit, .9, true), park: texMaterial(ctx, parkDay, parkEmit, .7, true),
    sign: texMaterial(ctx, signTex, signTex, .85, false), lot: new THREE.MeshLambertMaterial({ map: lotTex, vertexColors: true }),
    'deck-glass': new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false }) };
  lotTex.wrapS = lotTex.wrapT = THREE.RepeatWrapping;
  far.build(mats, farGroup);
  near.build(mats, nearGroup); lit.build({ lit: litMaterial(ctx) }, nearGroup);
  ctx.scene.add(farGroup, nearGroup);
  cullByDistance(ctx, farGroup, 2000);
  cullByDistance(ctx, nearGroup, 800);
}

// ================= 2. 新今宮の JR 高架（背景専用） =================
function buildJr(ctx: GameContext): void {
  const { track,scene }=ctx, T=getTerrain(ctx);
  const gy=T.groundY(JR.s0), t0=track.trackAt(JR.s0), o=track.at(JR.s0,0,0);
  // t increases east, w south. The two island platforms are approached
  // from the west by a short staircase from the third-floor concourse.
  const theta=Math.PI/2-JR.angle-t0.phi;
  const ax=Math.cos(theta), az=-Math.sin(theta);
  const J=(t:number,w:number,y:number)=>new THREE.Vector3(o.x+ax*t-az*w,gy+y,o.z+az*t+ax*w);
  const far=new ChunkedBatch(100,new Set(['stone'])), near=new ChunkedBatch(100,new Set(['sign']));
  const lamps=new ChunkedBatch(100);
  const H=JR.half, DT=JR.deckTop, RT=JR.railTop, PT=RT+.9;
  const {t0:west,t1:east}=JR.sta;
  const phase=(t:number)=>THREE.MathUtils.smoothstep(t,-40,47)*(1-THREE.MathUtils.smoothstep(t,224,310));
  const hw=(t:number)=>JR.hw+(JR.hwSta-JR.hw)*phase(t);
  const tracks=(t:number)=>{const edge=7.5+3.7*phase(t);return [-edge,-2.5,2.5,edge]};
  function bar(c:ChunkedBatch,a:number,b:number,u:number,v:number,w:number,y:number,h:number,color:number,key='body'){
    const p=J((a+b)/2,(u+v)/2,y+h/2);
    c.at(H+(a+b)/2).add(key,P.box,M(p.x,p.y,p.z,theta-Math.atan2(v-u,b-a),Math.hypot(b-a,v-u),h,w),color);
  }
  function block(c:ChunkedBatch,t:number,w:number,y:number,len:number,width:number,height:number,color:number,key='body'){
    const p=J(t,w,y+height/2);
    c.at(H+t).add(key,P.box,M(p.x,p.y,p.z,theta,len,height,width),color);
  }
  // Each sleeper stands on a shallow crown. Connect the two variable
  // shoulders to the shared shingle bed with the same metre-based UVs.
  // The concrete parapets and cable trays have their own finish.
  const section=(t:number,edge:number):[number,number,number][]=>{
    const row:[number,number,number][]=[[-edge,.218,0x89857c]];
    for(const w of tracks(t))row.push(
      [w-1.82,.168,0x8e857c],[w-1.14,.302,0xa69784],[w-.827,.302,0x916f5c],
      [w-.331,.304,0x9b877b],[w+.331,.304,0x926f5c],[w+.827,.302,0xa09487],
      [w+1.14,.302,0x8e857c],[w+1.82,.168,0x807971]);
    row.push([edge,.218,0x89857c]);
    return row;
  };
  function top(a:number,b:number,left:number,right:number){
    const L=section(a,left),R=section(b,right),batch=far.at(H+(a+b)/2);
    const positions=(t:number,v:typeof L)=>v.map(([w,h])=>J(t,w,DT+h));
    const p=positions(a,L),q=positions(b,R),identity=new THREE.Matrix4();
    for(let j=0;j<L.length-1;j++){
      const A=p[j],B=q[j],C=q[j+1],D=p[j+1];
      const n=C.clone().sub(A).cross(B.clone().sub(A)).normalize().toArray();
      const pos=new Float32Array([...A.toArray(),...C.toArray(),...B.toArray(),...C.toArray(),...A.toArray(),...D.toArray()]);
      const u=L[j][0],v=R[j][0],w=R[j+1][0],x=L[j+1][0];
      const uv=new Float32Array([a,u,b,w,b,v,b,w,a,u,a,x].map(t=>t/3.2));
      const nrm=new Float32Array([...n,...n,...n,...n,...n,...n]);
      batch.add('stone',{pos,uv,nrm,count:6},identity,L[j][2]);
    }
  }

  const wireY=12.2;
  for(let a=-H;a<H;){
    const b=a+((a>=-40&&a<50||a>=220&&a<310)?5:10);
    const u=hw(a),v=hw(b);
    block(far,(a+b)/2,0,DT-.9,b-a,2*Math.min(u,v)-.09,1.05,0xb3afa3);
    top(a,b,u-.31,v-.31);
    bar(far,a,b,0,0,.402,DT+.148,.201,0x928f84);
    for(let i=a;i<b;i+=2.5)block(near,i+1.25,0,DT+.342,2.448,.44,.063,0xada79a);
    for(const side of [-1,1]){
      const l=side*(u-.22),r=side*(v-.22);
      bar(far,a,b,l,r,.53,DT-1.5,1.85,0x969994);
      bar(far,a,b,l,r,.21,DT+.35,1.02,0xc6c9c2);
      bar(near,a,b,l,r,.29,DT+1.37,.075,0x747c7c);
      bar(far,a,b,l-side*.457,r-side*.457,.459,DT+.147,.279,0x9e9a90);
      // Flanged longitudinal beams and stiffeners visible from the street.
      bar(far,a,b,l,r,.37,DT-1.9,.4,0x4c665b);
      for(const y of [DT-1.9,DT-1.57])bar(near,a,b,l,r,.7,y,.07,0x718577);
      for(let i=a;i<b;i+=2.5)block(near,i,l+(r-l)*(i-a)/(b-a),DT-1.83,.09,.62,.26,0x61796d);
    }
    const left=tracks(a),right=tracks(b);
    for(let i=0;i<4;i++){
      const p=left[i],q=right[i];
      for(const g of [-.5335,.5335]){
        bar(near,a,b,p+g,q+g,.117,DT+.36,.06,0x614d43);
        bar(near,a,b,p+g,q+g,.077,DT+.42,RT-DT-.42,0xaca699);
      }
      bar(near,a,b,p,q,.034,wireY,.035,0x342e2c);
    }
    a=b;
  }
  const sleepers=new THREE.BoxGeometry(.228,.064,2.18);
  const concrete=bodyMat(); concrete.vertexColors=false;
  const n=150;
  for(let a=-H;a<H;a+=100) {
    const mesh=new THREE.InstancedMesh(sleepers,concrete,4*n);
    mesh.name='nmb-JR-ties';
    const color=new THREE.Color();
    for(let i=0;i<n;i++){
      const t=a+(i+.5)*100/n;
      tracks(t).forEach((w,j)=>{
        const p=J(t,w,DT+.328);
        const tilt=Math.atan(tracks(t+.5)[j]-tracks(t-.5)[j]);
        mesh.setMatrixAt(i*4+j,M(p.x,p.y,p.z,theta-tilt));
        mesh.setColorAt(i*4+j,color.setHex([0x88857b,0x777571,0x696665,0x686056,0x7b736a][(i*13+j*2)%5]));
      });
    }
    mesh.computeBoundingSphere();tieFaces(mesh);mesh.receiveShadow=true;scene.add(mesh);cullByDistance(ctx,mesh,234);
  }
  // Road underpasses have two abutments. No column on either side road.
  for(let nominal=-H+15;nominal<H;nominal+=25){
    // The two north–south avenues are close to the former 25 m grid.
    const t=nominal===-235?-221.5:nominal===240?250:nominal;
    if(t>JR.gapFrom && t<JR.gapTo)continue;
    const w=hw(t);
    block(far,t,0,DT-2.08,1.56,2*w-.9,1.18,C.concrete);
    for(const s of [-1,1]){
      block(far,t,w*.63*s,-.35,1.64,1.6,DT-1.73,0xa7a697);
      block(near,t,w*.63*s,DT-2.78,2.04,3.17,.7,0xb6b6ad);
    }
  }
  for(const t of [-375,-325,-275,-225,-175,-125,-75,-26,63,103,143,183,223,273,323,373]){
    const w=hw(t);
    for(const d of [-1,1])block(near,t,d*(w-.85),DT+.26,.23,.26,6.67,C.steel);
    for(const y of [12.88,13.35])block(near,t,0,y,.22,2*w-1.3,.12,0x737572);
    for(let i=0;i<=13;i++)block(near,t,(w-1)*(2*i/13-1),13,.12,.079,.35,C.steel);
    for(const x of tracks(t))block(near,t,x,wireY+.03,.09,.065,12.85-wireY,0x565150);
  }

  const boardTex=canvasTex(512,128,(g,w,h)=>{
    g.fillStyle='#f3f3ee';g.fillRect(0,0,w,h);
    g.fillStyle='#9d4630';g.fillRect(0,0,w,19);g.fillRect(0,h-14,w,14);
    g.fillStyle='#12202c';g.font=`800 56px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('新今宮',w/2,h/2-2);
    g.font=`600 22px ${FONT}`;g.fillText('Shin-Imamiya',w/2,h/2+34);
  });
  function moduleAt(name:TerminalPart,t:number,w:number){
    const p=J(t,w,0);
    return northPart(scene,name,M(p.x,p.y,p.z,theta));
  }
  const access=moduleAt('NM_WestGate',0,0);
  const front=track.at(8501,0,0);
  northPart(scene,'NM_Concourse',M(front.x,T.groundY(8501),front.z,-track.trackAt(8501).phi));
  for(const sd of [-1,1]){
    const w=6.85*sd;
    block(far,(west+east)/2,w,DT+.3,east-west,5.28,PT-DT-.3,0xb8b5ad);
    for(const side of [-1,1]){
      const edge=w+side*2.49;
      block(near,(west+east)/2,edge,PT,east-west,.28,.025,0xe3e0d2);
      block(near,(west+east)/2,edge-side*.41,PT,east-west,.36,.028,0xdab043);
    }
    for(let t=west+(access?15:5);t<east;t+=10){
      if(!moduleAt(t<100?'NM_Russet':'NM_Pearl',t,w)){
        block(far,t,w,PT+3.35,10,5.15,.26,t<100?0xb56e5d:0xe3e2dd);
        block(near,t,w,PT,.23,.23,3.35,C.steel);
      }
      for(const d of [-1,1])block(lamps,t,w+d*1.63,PT+2.93,3.7,.143,.09,WARM,'lit');
    }
    if(!access)block(far,52,w,PT,16,3.9,5.03,0xb5afa6);
    for(const t of [100,170]){
      block(near,t,w,PT,.13,.15,2.56,C.steel);
      for(const d of [-1,1]){
        const p=J(t,w+d*.088,PT+2.2);
        near.at(H+t).add('sign',P.plane,M(p.x,p.y,p.z,theta+(d<0?Math.PI:0),3.16,.78,1),0xffffff);
      }
    }
  }
  const body=bodyMat();
  const stone=new THREE.MeshLambertMaterial({map:crushedStone(),vertexColors:true});
  const sign=new THREE.MeshLambertMaterial({map:boardTex,vertexColors:true,emissiveMap:boardTex,emissive:0xffffff,emissiveIntensity:0});
  onLight(ctx,f=>{sign.emissiveIntensity=f*.35});
  const root=new THREE.Group();
  root.name='nmb-JR';
  for(const g of far.build({body,stone},root))cullByDistance(ctx,g,1510);
  for(const g of near.build({body,sign},root))cullByDistance(ctx,g,630);
  for(const g of lamps.build({lit:litMaterial(ctx)},root))cullByDistance(ctx,g,565);
  scene.add(root);
}

export function buildNambaLandmarks(ctx: GameContext): void {
  if (ctx.route.id !== 'namba') return;
  buildMall(ctx);
  buildJr(ctx);
}
