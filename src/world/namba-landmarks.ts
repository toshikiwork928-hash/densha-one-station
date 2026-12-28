import {northPart} from './north/field';
// 南海本線 堺〜難波（route.id = 'namba'）専用の景観（描画専用・静的）。実在の名称・ロゴは持たない概形。
//   1. 七道駅の北西にある大型商業施設と、駅前広場から道路を跨いで2階へ至る歩行者デッキ
//   2. 新今宮の下をくぐる JR 高架（4線・s≈8530 で約78°に交差）と JR の島式でない相対ホーム2面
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
const WARM = 0xffd9a0, COOL = 0xcfe6f4, RED = 0xff3a30;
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

// ================= 2. 新今宮の JR 高架 =================
const JR = {
  s0: 8530, angle: 78 * Math.PI / 180, half: 400,
  deckTop: 6.6, railTop: 7.07, tracks: [-7.5, -2.5, 2.5, 7.5], hw: 10.5, hwSta: 14.2, sta: { t0: 60, t1: 220 },
  gapFrom: -25, gapTo: 40,   // 南海の高架（lat -9〜25）の上下をまたぐ長い桁の範囲（JR 軸上の t）
};

function buildJr(ctx: GameContext): void {
  const { track } = ctx, T = getTerrain(ctx);
  const gy = T.groundY(JR.s0), tp = track.trackAt(JR.s0), o = track.at(JR.s0, 0, 0);
  const fx = Math.sin(tp.phi), fz = -Math.cos(tp.phi);
  const ax = tp.rx * Math.sin(JR.angle) + fx * Math.cos(JR.angle), az = tp.rz * Math.sin(JR.angle) + fz * Math.cos(JR.angle);
  const nx = -az, nz = ax, theta = Math.atan2(-az, ax);
  /** JR 軸基準（t = 軸方向、w = 直角方向）→ ワールド（y は地面から） */
  const J = (t: number, w: number, y: number) => new THREE.Vector3(o.x + ax * t + nx * w, gy + y, o.z + az * t + nz * w);
  const farC = new ChunkedBatch(100), nearC = new ChunkedBatch(100, new Set(['sign'])), litC = new ChunkedBatch(100);
  const chunkOf = (t: number) => t + JR.half;
  /** t0..t1 を100m区画で割って箱を積む */
  const jb = (c: ChunkedBatch, key: string, t0: number, t1: number, w0: number, w1: number, y0: number, y1: number, color: number) => {
    for (let a = t0; a < t1 - 1e-6;) {
      const b = Math.min(t1, (Math.floor((a + JR.half) / 100) + 1) * 100 - JR.half), p = J((a + b) / 2, (w0 + w1) / 2, (y0 + y1) / 2);
      c.at(chunkOf((a + b) / 2)).add(key, P.box, M(p.x, p.y, p.z, theta, b - a + (b < t1 ? .02 : 0), y1 - y0, Math.abs(w1 - w0)), color);
      a = b;
    }
  };
  const jpost = (c: ChunkedBatch, t: number, w: number, y0: number, y1: number, sz: number, color: number) => {
    const p = J(t, w, (y0 + y1) / 2); c.at(chunkOf(t)).add('body', P.box, M(p.x, p.y, p.z, theta, sz, y1 - y0, sz), color);
  };
  const { t0: st0, t1: st1 } = JR.sta, inSta = (t: number) => t > st0 - 8 && t < st1 + 8;
  const H = JR.half, DT = JR.deckTop, RT = JR.railTop;

  // ---- 桁・床版・防音壁・道床・レール
  const segs: [number, number, number][] = [[-H, st0 - 8, JR.hw], [st0 - 8, st1 + 8, JR.hwSta], [st1 + 8, H, JR.hw]];
  for (const [a, b, hw] of segs) {
    jb(farC, 'body', a, b, -hw, hw, DT - .9, DT, C.concrete);
    for (const sd of [-1, 1]) {
      jb(farC, 'body', a, b, sd < 0 ? -hw : hw - .5, sd < 0 ? -hw + .5 : hw, DT - 1.5, DT + .15, C.slab);          // 桁の縁
      if (a >= st0 - 8 && b <= st1 + 8) continue;                                                                    // 駅部は壁なし
      jb(farC, 'body', a, b, sd * (hw - .45) - .12, sd * (hw - .45) + .12, DT, DT + 1.25, 0xaab4b9);                  // 防音壁
    }
  }
  // 長い桁（南海の高架をまたぐ区間）は縁を深く
  for (const sd of [-1, 1]) jb(farC, 'body', JR.gapFrom, JR.gapTo, sd < 0 ? -JR.hw : JR.hw - .5, sd < 0 ? -JR.hw + .5 : JR.hw, DT - 2.9, DT - 1.5, C.slab);
  jb(farC, 'body', -H, st0 - 8, -JR.hw + .6, JR.hw - .6, DT, DT + .3, 0x7d7a74);
  jb(farC, 'body', st1 + 8, H, -JR.hw + .6, JR.hw - .6, DT, DT + .3, 0x7d7a74);
  jb(farC, 'body', st0 - 8, st1 + 8, -JR.hwSta + .5, JR.hwSta - .5, DT, DT + .3, 0x7d7a74);
  for (const w of JR.tracks) {
    jb(nearC, 'body', -H, H, w - 1.3, w + 1.3, DT + .3, DT + .36, 0x4d4a45);
    for (const g of [-.53, .53]) jb(nearC, 'body', -H, H, w + g - .06, w + g + .06, DT + .36, RT, 0xa3a39c);
  }
  // 橋脚（ラーメン式）: 南海の高架の下は 長い桁でまたぐので、JR 軸上 t = -25 / +40 から外側へ 25m 間隔
  const piers: number[] = [];
  for (let t = JR.gapFrom; t >= -H + 10; t -= 25) piers.push(t);
  for (let t = JR.gapTo; t <= H - 10; t += 25) piers.push(t);
  for (const t of piers) {
    const hw = inSta(t) ? JR.hwSta : JR.hw;
    jb(farC, 'body', t - .9, t + .9, -hw + .5, hw - .5, DT - 2.2, DT - .9, C.concrete);                                // 梁
    for (const w of [-hw * .62, hw * .62]) jpost(farC, t, w, -.4, DT - 2.2, 1.6, C.concrete);
  }

  // ---- 電車線（南海の高架の下は低い単線だけ）と支持門型
  const wireY = 12.2;
  for (const w of JR.tracks) jb(nearC, 'body', -H, H, w - .03, w + .03, wireY, wireY + .05, 0x30343a);
  for (let t = -H + 25; t < H; t += 50) {
    if (t > JR.gapFrom - 22 && t < JR.gapTo + 15) continue;
    if (inSta(t)) continue;
    for (const sd of [-1, 1]) jpost(nearC, t, sd * (JR.hw - .9), DT, DT + 6.2, .35, C.steel);
    jb(nearC, 'body', t - .1, t + .1, -JR.hw + .7, JR.hw - .7, DT + 5.7, DT + 6.0, C.steel);
    for (const w of JR.tracks) jb(nearC, 'body', t - .05, t + .05, w - .03, w + .03, wireY - .02, DT + 5.7, 0x6b7076);
  }

  // ---- 駅（新今宮）: 外側のレールの外にホーム2面（t 60〜220）、鉄骨の屋根・照明・駅名標
  const pw0 = JR.tracks[3] + 1.7, pw1 = pw0 + 4.2, PT = RT + .9;
  const boardTex = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b5d8e'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#12202c'; g.font = `800 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('新今宮', w / 2, h / 2 - 2);
    g.font = `600 22px ${FONT}`; g.fillText('Shin-Imamiya', w / 2, h / 2 + 34);
  });
  for (const sd of [-1, 1]) {
    const a = sd * pw0, b = sd * pw1;
    jb(nearC, 'body', st0, st1, Math.min(a, b), Math.max(a, b), DT, PT, 0xbdbab1);
    jb(nearC, 'body', st0, st1, Math.min(sd * pw0, sd * (pw0 + .5)), Math.max(sd * pw0, sd * (pw0 + .5)), PT, PT + .03, 0xc9b038);   // 点字ブロックの帯
    // 屋根（屋根は線路側の端を少しホームの内側まで）
    const rin = sd * (pw0 + .4), rout = sd * (pw1 + .5), roofY = PT + 3.4;
    jb(nearC, 'body', st0 + 4, st1 - 4, Math.min(rin, rout), Math.max(rin, rout), roofY, roofY + .3, 0x7f8f9c);
    for (let t = st0 + 6; t <= st1 - 6; t += 12) {
      jpost(nearC, t, sd * (pw1 - .2), PT, roofY, .3, C.steel);
      jb(litC, 'lit', t - 1.5, t + 1.5, sd * (pw0 + 2.1) - .3, sd * (pw0 + 2.1) + .3, roofY - .08, roofY, WARM);
    }
    // 駅名標（両面）
    for (const t of [st0 + 40, st0 + 110]) {
      const w = sd * (pw0 + 2.4);
      jpost(nearC, t, w, PT, PT + 2.6, .15, C.steel);
      for (const f of [-1, 1]) {
        const p = J(t + f * .1, w, PT + 2.2), th = Math.atan2(f * ax, f * az);
        nearC.at(chunkOf(t)).add('sign', P.plane, M(p.x, p.y, p.z, th, 3.2, .8, 1), 0xffffff);
      }
    }
    // 階段室（地上からホームへ）
    jb(farC, 'body', st0 - 4, st0 + 8, sd * (JR.hwSta + .2) - 1.8, sd * (JR.hwSta + .2) + 1.8, 0, PT - .2, C.wall);
    jb(litC, 'lit', st0 - 3.5, st0 + 7.5, sd * (JR.hwSta + .2 + 1.84) - .02, sd * (JR.hwSta + .2 + 1.84) + .02, 2, 4.2, COOL);
  }
  // 駅部の桁の縁より外側のホームの張り出し（台）を支える桁
  jb(farC, 'body', st0, st1, -pw1 - .6, pw1 + .6, DT - 1.2, DT - .8, C.concrete);

  const farMat = bodyMat();
  const boardMat = new THREE.MeshLambertMaterial({ map: boardTex, vertexColors: true, emissiveMap: boardTex, emissive: 0xffffff, emissiveIntensity: 0 });
  onLight(ctx, f => { boardMat.emissiveIntensity = f * .35; });
  const farRoot = new THREE.Group(), nearRoot = new THREE.Group();
  for (const g of farC.build({ body: farMat }, farRoot)) cullByDistance(ctx, g, 2000);
  for (const g of nearC.build({ body: farMat, sign: boardMat }, nearRoot)) cullByDistance(ctx, g, 800);
  for (const g of litC.build({ lit: litMaterial(ctx) }, nearRoot)) cullByDistance(ctx, g, 800);
  ctx.scene.add(farRoot, nearRoot);
}

export function buildNambaLandmarks(ctx: GameContext): void {
  if (ctx.route.id !== 'namba') return;
  buildMall(ctx);
  buildJr(ctx);
}
