import { koyaPiece } from './field/koya';
// 山岳線の沿線: 杉・檜の針葉樹林と広葉樹、谷川の岩、切土法面（法枠・落石防護網・落石防護柵）、山の集落。
// 近中景は浜寺の樹木骨格と葉のマスクを使う。低ポリ形状は遠景と読込失敗時の代替。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng, type Rng } from '../core/rng';
import { basePart, M, P, type ChunkedBatch, type GeoBatch } from './batch';
import { Tag, type MountainTerrain } from './mountain-terrain';
import { hash } from './terrain';
import { onPavement, reserveRoad } from './road-verge';
import type { RoadApproaches } from './crossing-roads';
import { CROSSING_END, paveRoad } from './road-profile';
import type { Kit, TreeSpot } from './town-jp';

export interface TownHooks {
  chunks: ChunkedBatch;
  trees: TreeSpot[];
  kit(b: GeoBatch, rnd: Rng): Kit;
  house(k: Kit, w: number, d: number): void;
  farmhouse(k: Kit, w: number, d: number): void;
}

// 軽い木の部品（杉の樹冠 = 開いた円錐 7 面、広葉樹 = 正二十面体、幹 = 5 面）
const CONE = basePart(new THREE.ConeGeometry(.5, 1, 7, 1, true));
const BLOB = basePart(new THREE.IcosahedronGeometry(.5, 0));
const TRUNK = basePart(new THREE.CylinderGeometry(.3, .45, 1, 5, 1, true));
const SUGI = [0x1f3a22, 0x24412a, 0x2a4627, 0x203b2a];
const HINOKI = [0x2b4a2c, 0x30502f, 0x355433];
const BROAD = [0x3d5a34, 0x46633a, 0x4f6b3c, 0x38552f, 0x587040];

/** 杉（細長い円錐 2 段）。y = 根元 */
function sugi(b: GeoBatch, rnd: Rng, x: number, y: number, z: number, h: number): void {
  const col = SUGI[Math.floor(rnd() * SUGI.length)], w = h * (.26 + rnd() * .06);
  b.add('body', TRUNK, M(x, y + h * .2, z, 0, h * .045, h * .4, h * .045), 0x4e3c2e);
  b.add('body', CONE, M(x, y + h * .58, z, rnd() * 6, w, h * .72, w), col);
  b.add('body', CONE, M(x, y + h * .86, z, rnd() * 6, w * .62, h * .3, w * .62), col);
}
/** 檜（やや丸い円錐） */
function hinoki(b: GeoBatch, rnd: Rng, x: number, y: number, z: number, h: number): void {
  const col = HINOKI[Math.floor(rnd() * HINOKI.length)], w = h * (.34 + rnd() * .06);
  b.add('body', TRUNK, M(x, y + h * .15, z, 0, h * .045, h * .3, h * .045), 0x5a4232);
  b.add('body', CONE, M(x, y + h * .55, z, rnd() * 6, w, h * .8, w), col);
}
/** 広葉樹（塊 2 個） */
function broad(b: GeoBatch, rnd: Rng, x: number, y: number, z: number, h: number): void {
  const col = BROAD[Math.floor(rnd() * BROAD.length)], R = h * .33;
  b.add('body', TRUNK, M(x, y + h * .25, z, 0, h * .07, h * .5, h * .07), 0x4a3c30);
  b.add('body', BLOB, M(x, y + h * .58, z, rnd() * 6, R * 2, R * 1.7, R * 2), col);
  const a = rnd() * 6.28;
  b.add('body', BLOB, M(x + Math.cos(a) * R * .6, y + h * .78, z + Math.sin(a) * R * .6, rnd() * 6, R * 1.4, R * 1.1, R * 1.4), new THREE.Color(col).multiplyScalar(1.12).getHex());
}

export function buildMountainScenery(ctx: GameContext, T: MountainTerrain, approaches: RoadApproaches, H: TownHooks): void {
  const { track, route } = ctx, rnd = createRng(77031);
  const S0 = route.extent.from - 300, S1 = route.extent.to + 300;
  const tag = { tag: Tag.Forest };
  const tunnels = (route.structures ?? []).filter(s => s.kind === 'tunnel');
  const yardAt = (s: number, lat: number, m: number) => T.yards.some(y => s > y.from - 40 && s < y.to + 40 && lat > -y.left - m && lat < y.right + m);
  const portalNear = (s: number, lat: number) => tunnels.some(t => (Math.abs(s - t.from) < 14 || Math.abs(s - t.to) < 14) && Math.abs(lat) < 14);
  const world = (s: number, lat: number) => { const t = track.trackAt(s); return { x: t.x + t.rx * lat, z: t.z + t.rz * lat }; };

  kamiyaLane(ctx, T, H, approaches);
  buildVillages(ctx, T, H, createRng(18401));

  // ---- 山林（線路際〜中景は木、遠景は地面の色） ----
  const tree = (s: number, lat: number, far: boolean) => {
    const y = T.sample(s, lat, tag);
    if (tag.tag === Tag.Shelf || tag.tag === Tag.RiverBed || tag.tag === Tag.Field || tag.tag === Tag.Cut) return;
    if (tag.tag === Tag.Fill && rnd() < .6) return;
    if ((T.flat(s) > .6 && y - T.trackY(s) < 3) || yardAt(s, lat, 6) || portalNear(s, lat) || T.nearCrossing(s, 6)) return;
    if (T.bridgeW(s) > 0 && Math.abs(lat) < 10) return;
    if (Math.abs(lat - T.riverLat(s)) < T.riverHalf(s) + 4) return;
    const b = H.chunks.at(s); b.parent = null;
    const p = world(s, lat), cs = T.canon(s);
    // 植林（杉・檜）と雑木林の斑。谷筋・川沿いは広葉樹が多い
    const plant = hash(Math.floor(cs / 140), Math.floor(lat * T.latSign / 90)) < .62;
    const nearRiver = Math.abs(lat - T.riverLat(s)) < 30;
    const h = (far ? 15 : 13) * (.8 + rnd() * .45);
    if (onPavement(ctx, p, h * .36 + .25)) return;
    if (far) {
      // Opposite bank. Use crossed foliage, keeping distant ridges batched.
      const pine=plant||rnd()<.4;
      if(Math.abs(lat)<170 && Math.abs(lat*T.curvature(s))<.78
        && koyaPiece(ctx,pine?'Fir':'Oak',s,p.x,y,p.z,hash(cs,lat*T.latSign)*6,h,h,h)){
        rnd();rnd();return;
      }
      if (pine) b.add('body', CONE, M(p.x, y + h * .5, p.z, rnd() * 6, h * .34, h, h * .34), SUGI[Math.floor(rnd() * SUGI.length)]);
      else b.add('body', BLOB, M(p.x, y + h * .45, p.z, rnd() * 6, h * .55, h * .5, h * .55), BROAD[Math.floor(rnd() * BROAD.length)]);
      return;
    }
    const species=plant&&!nearRiver?(rnd()<.7?sugi:hinoki):(rnd()<.3?sugi:broad);
    const height=h*(plant&&!nearRiver?1.15:species===broad?.8:1);
    const width=height*(species===broad?.425:species===sugi?.236:.302);
    const close=Math.abs(lat)<24 && !T.structureAt(s,6);
    const yaw=hash(cs,lat*T.latSign)*6;
    const oak=species===broad;
    // Retain the narrow safety envelope even at the inside of a bend.
    // Do not substitute a *wider* solid crown at those sites.
    const span=Math.min(width,Math.max(0,(Math.abs(lat)-4)/.85));
    if(span>.2 && (close
       ? koyaPiece(ctx,oak?'Tree':'Spire',s,p.x,y-.51,p.z,yaw,span,height/(oak?2.15:2.29),span)
       : koyaPiece(ctx,oak?'Oak':'Fir',s,p.x,y,p.z,yaw,height,height,height))){
      // Preserve the exact downstream RNG sequence, including fallback trees.
      for(let j=0;j<(species===hinoki?3:4);j++)rnd();
    } else if(span>.2) species(b,rnd,p.x,y-.3,p.z,height);
    else for(let j=0;j<(species===hinoki?3:4);j++)rnd();
  };
  for (let s = S0; s < S1; s += 4.5 + rnd() * 3) {
    for (const sd of [-1, 1]) {
      const W = T.shelf(s, sd);
      for (let d = W + 3 + rnd() * 3; d < 46; d += 3.8 + rnd() * 4.5) tree(s + (rnd() - .5) * 4, sd * d, false);
    }
  }
  for (let s = S0 - 300; s < S1 + 300; s += 9 + rnd() * 6) {
    for (const sd of [-1, 1]) for (let d = 46 + rnd() * 8; d < 250; d += 9 + rnd() * 9) {
      if (hash(Math.floor(T.canon(s) / 60), Math.floor(d / 50) + sd) < .12) continue; // 伐採跡・岩場の切れ間
      tree(s + (rnd() - .5) * 8, sd * d, true);
    }
  }
  // 素材の木（広葉樹）を線路際に少し
  for (let s = S0; s < S1; s += 30 + rnd() * 40) {
    const sd = rnd() < .5 ? -1 : 1, lat = sd * (T.shelf(s, sd) + 4 + rnd() * 10);
    const y = T.sample(s, lat, tag);
    if (tag.tag !== Tag.Forest && tag.tag !== Tag.Hill && tag.tag !== Tag.Fill) continue;
    if (T.flat(s) > .6 || yardAt(s, lat, 4) || portalNear(s, lat) || (T.bridgeW(s) > 0 && Math.abs(lat) < 10)) continue;
    // The sparse second pass formerly put a solid imported crown over
    // the new treeline at the portal. Use the same forked tree at its root.
    const k=.9+rnd()*.5,p=world(s,lat),r=Math.min(3.3*k,Math.abs(lat)-4);
    const fieldPlanted=r>1&&!T.nearCrossing(s,8)&&!onPavement(ctx,p,r+.5)&&
      koyaPiece(ctx,'Tree',s,p.x,y-.37,p.z,hash(T.canon(s),lat*T.latSign)*6,r,k*4.8,r);
    H.trees.push({s,lat,y:y-.2,k,fieldPlanted});
  }

  // ---- 谷川の岩 ----
  for (let s = S0; s < S1; s += 5 + rnd() * 9) {
    if (T.flat(s) > .5) continue;
    const r = T.riverLat(s), hw = T.riverHalf(s), lat = r + (rnd() * 2 - 1) * (hw + 3);
    const p = world(s, lat), y = T.riverY(s), sz = .8 + rnd() * rnd() * 3.2;
    const b = H.chunks.at(s); b.parent = null;
    b.add('body', BLOB, M(p.x, y - sz * .15, p.z, rnd() * 6, sz * 1.4, sz * .8, sz * 1.2), [0x8d8a80, 0x7a776e, 0x9a968a, 0x6e6c66][Math.floor(rnd() * 4)]);
  }

  const shrubTag={tag:Tag.Forest};
  // Broken belts of understory, excluded from railway fixtures and road approaches.
  for(let s=S0;s<S1;s+=3.6)for(const side of [-1,1]){
    if(T.nearStation(s,30)||T.structureAt(s,14)||T.nearCrossing(s,17)||T.bridgeW(s)>0)continue;
    const cs=T.canon(s),seed=hash(cs,side*T.latSign);
    if(hash(Math.floor(cs/21),side*T.latSign)<.29)continue;
    const lat=side*(Math.max(T.shelf(s,side),5.3)+.7+seed*2.8);
    const p=world(s,lat),y=T.sample(s,lat,tag);
    if(onPavement(ctx,p,2.4)||tag.tag===Tag.RiverBed||tag.tag===Tag.Shelf||yardAt(s,lat,4))continue;
    if(Math.abs(T.sample(s,lat+.6)-T.sample(s,lat-.6))>1.2)continue;
    const k=1.1+seed*.94;
    // Break up the edge without repeating a single row of equal intervals.
    for(let j=0;j<1+Math.floor(seed*3);j++){
      const q=s+(hash(cs,j+9)-.5)*2.05+j*.67,l=lat+side*(hash(cs,j+14)-.25)*1.74;
      if(T.structureAt(q,14)||T.nearCrossing(q,17)||yardAt(q,l,4))continue;
      const a=world(q,l),level=T.sample(q,l,shrubTag),size=k*(1-j*.14);
      if(shrubTag.tag===Tag.Cut||shrubTag.tag===Tag.Shelf||shrubTag.tag===Tag.RiverBed||
         Math.abs(l)<5.35+.74*size||Math.abs(T.sample(q,l+.5)-T.sample(q,l-.5))>.73)continue;
      if(Math.abs(level-y)<.48&&!onPavement(ctx,a,1.3))
        koyaPiece(ctx,'Bush',q,a.x,level-.14,a.z,hash(cs,j+5)*6,size*1.16,size*(.65+.46*hash(cs,j+2)),size);
    }
  }
  buildSlopeWorks(ctx, T, H.chunks);

}

/** 切土法面: 法枠・落石防護網と、法肩の落石防護柵 */
function buildSlopeWorks(ctx: GameContext, T: MountainTerrain, chunks: ChunkedBatch): void {
  const { track, route } = ctx;
  const STEP = 5;
  // 山側の切土の高さ（法肩までの横距離 dx と高さ h）
  const cutAt = (s: number, sd: number): { W: number; dx: number; h: number } | null => {
    const W = T.shelf(s, sd), y0 = T.trackY(s), tag = { tag: Tag.Forest };
    let dx = 0, h = 0;
    for (let k = 1; k <= 14; k++) {
      const lat = sd * (W + k);
      const y = T.sample(s, lat, tag, false);
      if (tag.tag !== Tag.Cut) break;
      dx = k; h = y - y0;
    }
    return h > 3 ? { W, dx, h } : null;
  };
  const pt = (s: number, lat: number, y: number) => { const t = track.trackAt(s); return [t.x + t.rx * lat, y, t.z + t.rz * lat]; };
  for (let s = route.extent.from; s < route.extent.to; s += STEP) {
    if (T.structureAt(s, 2) || T.flat(s) > .3 || T.nearStation(s, 60)) continue;
    for (const sd of [-1, 1]) {
      const c0 = cutAt(s, sd), c1 = cutAt(s + STEP, sd);
      if (!c0 || !c1 || c0.h / c0.dx < 1.2 || c1.h / c1.dx < 1.2) continue;
      const cs = T.canon(s), kind = hash(Math.floor(cs / 90), sd * T.latSign + 3);
      const b = chunks.at(s); b.parent = null;
      const y0a = T.trackY(s), y0b = T.trackY(s + STEP);
      // 法面の上に沿う四角形（オフセット off）を帯で張る
      const quad = (key: string, a0: number, a1: number, off: number, col: number) => {
        const A = pt(s, sd * (c0.W + c0.dx * a0 - off), y0a + c0.h * a0 + off * .6), B = pt(s, sd * (c0.W + c0.dx * a1 - off), y0a + c0.h * a1 + off * .6);
        const C = pt(s + STEP, sd * (c1.W + c1.dx * a0 - off), y0b + c1.h * a0 + off * .6), D = pt(s + STEP, sd * (c1.W + c1.dx * a1 - off), y0b + c1.h * a1 + off * .6);
        const tri = sd < 0 ? [...A, ...B, ...C, ...C, ...B, ...D] : [...A, ...C, ...B, ...B, ...C, ...D];
        b.addTris(key, tri, col);
      };
      if (kind < .55) {
        // 落石防護網（斜面に掛けた金網）
        quad('fence', .05, 1, .08, 0x4a4f52);
      }
      // 法肩の落石防護柵（H 鋼の支柱＋金網）
      if (kind > .3) {
        const top = (q: number, c: { W: number; dx: number; h: number }) => ({ lat: sd * (c.W + c.dx + .8), y: T.trackY(q) + c.h });
        const a = top(s, c0), e = top(s + STEP, c1);
        const pa = pt(s, a.lat, a.y), pe = pt(s + STEP, e.lat, e.y);
        const t = track.trackAt(s);
        b.add('body', P.box, M(pa[0], a.y + 1.5, pa[2], -t.phi, .2, 3.2, .2), 0x6d7378);
        b.addTris('fence', [...pa.slice(0, 1), a.y + .1, pa[2], ...pe.slice(0, 1), e.y + .1, pe[2], pa[0], a.y + 3, pa[2],
          pa[0], a.y + 3, pa[2], pe[0], e.y + .1, pe[2], pe[0], e.y + 3, pe[2]], 0x5a6064);
        b.add('body', P.box, M((pa[0] + pe[0]) / 2, (a.y + e.y) / 2 + 3, (pa[2] + pe[2]) / 2, -t.phi, .06, .06, STEP), 0x6d7378);
      }
    }
  }
}

/** 山の集落: 交換駅・棒線駅の近くの斜面に数軒（石垣で平場を作った上に家） */
function buildVillages(ctx: GameContext, T: MountainTerrain, H: TownHooks, rnd: Rng): void {
  const { track } = ctx;
  const point = (s: number, l: number) => {
    const p = track.at(s, l, 0); p.y = T.sample(s, l) + .09; return p;
  };
  for (const y of T.yards) {
    if (y.kind !== 'loop' && y.kind !== 'halt' && y.kind !== 'terminal') continue;
    const center = (y.from + y.to) / 2;
    const safe = (s:number,l:number) => !T.structureAt(s, 12) &&
      Math.abs(l-T.riverLat(s)) > T.riverHalf(s)+7 &&
      !T.nearCrossing(s, 15) && !onPavement(ctx,point(s,l),3);
    for (const side of [y.side, -y.side]) {
      const edge = side < 0 ? y.left : y.right;
      const street = side * (edge + 8);
      const lots: {s:number,l:number,w:number,d:number,h:number,low:number}[] = [];
      const road: [number,number][] = [];
      for (let dx=-42;dx<=42;dx+=6) {
        const s = center+dx;
        if (!safe(s,street)) break;
        if (road.length) {
          const [ps,pl]=road.at(-1)!;
          if (Math.abs(T.sample(s,street)-T.sample(ps,pl))>1.35) break;
        }
        road.push([s,street]);
      }
      if (road.length < 7) continue;
      for (let j=2;j<road.length-2;j+=3) {
        const [s] = road[j], l = street + side*12, w = 8+rnd()*2, d = 7+rnd()*2;
        const corners = [-1,1].flatMap(a => [-1,1].map(b => [s+a*(w+3)/2,l+b*(d+4)/2] as const));
        if (!corners.every(([q,p]) => safe(q,p))) continue;
        const heights = corners.map(([q,p]) => T.sample(q,p));
        const h = Math.max(...heights), low = Math.min(...heights);
        if (h-low > 3 || Math.abs(h-T.sample(s,street))>2.55) continue;
        lots.push({s,l,w,d,h,low});
      }
      if (!lots.length) continue;
      // 最後は造成した転回スペース。山腹へ道路を無理に延長しない。
      const b=H.chunks.at(center); b.parent=null;
      const path=road.map(([s,l])=>point(s,l));
      const envelope=paveRoad(b,path,road,3.8,3,()=>0,4.8,5.1);
      reserveRoad(ctx,path,envelope);
      if (ctx.route.stations[y.index].name === '九度山') kudoyamaCourt(ctx,T,H,center,street,road);
      for (const {s,l,w,d,h,low} of lots) {
        const t=track.trackAt(s), p=point(s,l);
        b.parent=new THREE.Matrix4().compose(new THREE.Vector3(p.x,h+.10,p.z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-t.phi+(side < 0 ? -Math.PI/2 : Math.PI/2)),
          new THREE.Vector3(1,1,1));
        const k=H.kit(b,rnd), height=h-low+.8;
        k.box(0,-height/2,0,w+3,height,d+4,0x817d74);
        k.box(0,.035,0,w+3,.07,d+4,0x797b60);
        if (rnd()<.75) H.house(k,w,d); else H.farmhouse(k,w,d);
        b.parent=null;
        const near=street+side*1.75, far=l-side*(d/2+1.75);
        const driveway: [number,number][]=[[s,near],[s,far]];
        const a=point(s,near), q=point(s,far); a.y+=.045; q.y=h+.16;
        reserveRoad(ctx,[a,q],paveRoad(b,[a,q],driveway,2.2,4,()=>0));
        const gardenLat=l+side*(d/2+1.4);
        H.trees.push({s:s+w*.35,lat:gardenLat,y:h+.08,k:1,gardenHeight:2.6});
      }
      break;
    }
  }
}

// 九度山の市街は平坦で、駅の両端から線路に沿って街路が続く。
// 村の一街区の両端をその側道に納め、ホーム端の階段まで横断歩道をつなぐ。
function kudoyamaCourt(ctx: GameContext, T: MountainTerrain, H: TownHooks, center: number,
  street: number, road:[number,number][]): void {
  const sign = Math.sign(street), local = (d:number,l:number) => {
    const s = center+d, lat = l*sign, p = ctx.track.at(s,lat,0);
    p.y = T.sample(s,lat);
    return p;
  };
  const b = H.chunks.at(center); b.parent = null;
  const box = (d:number,l:number,y:number,w:number,h:number,len:number,c:number) => {
    const p = local(d,l);
    b.add('body', P.box, M(p.x,p.y+y,p.z,-ctx.track.trackAt(center+d).phi,w,h,len),c);
  };
  const cross = (d:number,lo:number,hi:number,width:number,foot=false) => {
    const section: [number,number][] = [[center+d,lo*sign],[center+d,hi*sign]];
    const path = [local(d,lo),local(d,hi)];
    for (const p of path) p.y += foot ? .115 : .101;
    reserveRoad(ctx,path,paveRoad(b,path,section,width,foot ? 4 : 3,()=>0));
  };
  for (const [s] of [road[0],road.at(-1)!]) {
    cross(s-center,14.6,Math.abs(street)+1.88,4.05);
  }
  // 階段は進行方向から見てホームの手前。反対コースの駅でも入口の位置を取り違えない。
  cross(-51,4.22,10.63,2.7,true);
  cross(-51,15.37,Math.abs(street),2.7,true);
  const walk: [number,number][] = [[center-51,street],[center-41,street]];
  const link = [local(-51,Math.abs(street)),local(-41,Math.abs(street))];
  for (const p of link) p.y+=.098;
  reserveRoad(ctx,link,paveRoad(b,link,walk,2.7,4,()=>0));
  for (let k=-3; k<=3; k++) box(-51,13+k*.62,.13,.32,.018,2.5,0xe7e3d5);
  // 両側道の間に、歩行者が立てる待合だけを置く。線路寄りには建物を置かない。
  box(0,17.26,.11,2.88,.18,9.2,0xb9b6a4);
  for (const d of [-3.8,3.8]) box(d,17.65,1.53,.15,2.72,.15,0x5d594c);
  box(0,17.25,2.92,3.02,.17,9.6,0x446060);
  box(0,17.69,.54,.62,.63,5.6,0x795b3b);
  const rnd=createRng(2465);
  for (const d of [-34,-24,-14,14,24,34]) {
    box(d,17.28,.17,1.9,.28,7.7,0x8d9f65);
    const p=local(d,17.28);
    broad(b,rnd,p.x,p.y+.28,p.z,3.15+rnd()*.5);
    // 反対側の道路沿いも緑地を小さな区画に分ける。
    const q=local(d,-19);
    broad(b,rnd,q.x,q.y,q.z,4+rnd()*1.7);
  }
}

// 紀伊神谷の踏切から駅へ続く生活道。実在する建物の再現ではなく、路線に合わせた山村の情景。
// 座標は登り方向で共通化。踏切の外端までは crossings.ts、それより先を地形の平場に載せる。
function kamiyaLane(ctx: GameContext, T: MountainTerrain, H: TownHooks, approaches: RoadApproaches): void {
  const gate = ctx.route.crossings?.find(c => c.id.endsWith('x6620'));
  if (!gate) return;
  const sign = T.latSign, S = (d: number) => gate.s + d * sign;
  const at = (d: number, l: number, y: number) => ctx.track.at(S(d), l * sign, y);
  const box = (d: number, l: number, y: number, w: number, h: number, len: number, color: number, pitch = 0) => {
    const p = at(d,l,y), b = H.chunks.at(S(d)); b.parent = null;
    b.add('body', P.box, M(p.x,p.y,p.z,-ctx.track.trackAt(S(d)).phi,w,h,len,sign*pitch),color);
  };
  const lane = (points: [number,number][], width: number, head = width, tail = width, walk = false) => {
    const sl = points.map(([d,l]): [number,number] => [S(d),l*sign]);
    const path = points.map(([d,l]) => at(d,l,walk ? .069 : .045));
    const b = H.chunks.at(S(points[0][0])); b.parent = null;
    const edge = (i:number, nx:number, nz:number) => {
      const s = sl[i][0], t = ctx.track.trackAt(s);
      return ctx.track.gradeAt(s)/1000 * (nx*t.rz - nz*t.rx);
    };
    const envelope = paveRoad(b,path,sl,width,walk ? 4 : 3,edge,head,tail);
    // 転回場の幅を細い林道の全長に適用すると樹木が消える。起点と末端で分ける。
    if (tail > head) {
      reserveRoad(ctx,path,Math.max(width,head)*1.06);
      reserveRoad(ctx,path.slice(-3),envelope);
    } else reserveRoad(ctx,path,envelope);
  };
  const bend: [number,number][] = [[0,CROSSING_END-.035],[0,10.2],[.42,12.15],[1.5,13.75],[3.25,14.72],[5.1,15]];
  // 山側。ホーム両端にある出入口までの歩道を、線路側の柵よりも駅寄りで分ける。
  const village: [number,number][] = [...bend,[10,15.4],[18,15.5],[26,15.3],[30,15],[36,14.5],[45,14],
    [60,14.2],[75,14.8],[90,15.6],[108,16],[122,15.8],[134,15.1],[150,14.6],
    [174,14],[196,14],[218,14.4],[228,15],[236,15],[242,15]];
  lane(village,3.8,4,7.4);
  const halt = ctx.route.stations.find(st => st.name === '紀伊神谷');
  if (halt) {
    const stairs = (halt.platform.from - 6 - gate.s) * sign;
    lane([[stairs,14.8],[stairs,4.2]],1.95,2.6,2,true);
    // 改札口側の小さな待合と木のベンチ。構内へ車道を入れない。
    box(stairs+4*sign,10,.025,4.1,.13,5.7,0xb9b6a8);
    for (const dx of [-1,1]) for (const dl of [-1,1])
      box(stairs+4*sign+dx*2.2,10+dl*1.45,1.24,.16,2.42,.16,0x614635);
    box(stairs+4*sign,10,2.52,3.92,.18,5.55,0x485957,.085);
    box(stairs+4*sign,8.72,.43,.52,.72,4,0x7f5936);
    box(stairs+4*sign,8.55,1.17,.14,.82,4,0xb59d7b);
  }
  // 谷側は一車線の林道。谷に突き出す踏切板で終わらせず、石積みの転回場と休憩所へ。
  lane([...bend.map(([d,l]): [number,number] => [-d,-l]),[-11,-15],[-22,-14.2],[-34,-13.7],
    [-44,-13.8],[-52,-14],[-59,-14]],3.8,4,7.8);
  approaches.set(gate.id,[true,true]);

  // 山里の小さな宅地。玄関を道へ向け、石垣の間の出入口を実際に舗装までつなぐ。
  const rnd = createRng(6620);
  for (const [d,l,w,street] of [[59,24,9.1,14.2],[109,25.8,8,16],[182,24.2,8.8,14]]) {
    const p = at(d,l,.1), b = H.chunks.at(S(d));
    box(d,l,-.11,12,.4,w+5,0x908a76);
    b.parent = new THREE.Matrix4().makeRotationY(-ctx.track.trackAt(S(d)).phi + sign*Math.PI/2).setPosition(p);
    H.house(H.kit(b,rnd),w,7.6);
    b.parent = null;
    lane([[d,street+1.5],[d,l-5.7]],2.7,3.2,2.7,true);
    for (const side of [-1,1]) {
      const edge = (w+5)/2;
      box(d+side*(edge+1.8)/2,l-5.85,.34,.36,.55,edge-1.8,0x78786c);
      box(d+side*(edge+1.8)/2,l-5.85,.65,.44,.09,edge-1.78,0xada899);
      H.trees.push({s:S(d+side*(edge-1)),lat:sign*(l-4.2),y:p.y,k:.8,gardenHeight:3.1});
    }
  }

  // 駅の先は小さな集荷場。山の手入れで切り出した材を積む。
  box(247,15,-.12,8.1,.36,10.08,0x9e9886);
  for (let i=0; i<4; i++) {
    box(249.8,15,.24+i*.34,6.6,.3,2.4,i%2 ? 0x88613d : 0x9c764b);
    for (let j=-2;j<=2;j++) box(249.8,15+j*1.3,.24+i*.34,.034,.32,2.42,0x4b4538);
  }
  for (const d of [35,39,44,73,77,85,91,96,124,129,149,156,164,198,202,207,221,225,232]) {
    const l = 20.4 + rnd()*2.6, p = at(d,l,0), batch = H.chunks.at(S(d)); batch.parent = null;
    const h = T.sample(S(d),l*sign)-.12;
    broad(batch,rnd,p.x,h,p.z,3.5+rnd()*3.6);
    for (let j=0;j<3;j++) {
      const q = at(d+j, l-1.4, .67);
      batch.add('body',BLOB,M(q.x,q.y,q.z,.5*j,1.5,1.3,1.7),[0x637e3b,0x6e883b,0x556738][j]);
    }
  }
  // 木造のあずまや、ベンチ、白い防護柵と反射板。傾斜地のため土台は山側まで埋め込む。
  box(-64,-14,-.11,8,.65,10.2,0x938e81);
  for (const i of [-1,1]) {
    for (const j of [-1,1]) box(-64+i*2.5,-14+j*2,.98,.19,2.7,.19,0x6b4b34);
    box(-64,-14+i*1.53,.64,.64,.14,4.35,0x87684b);
    for (const j of [-1,1]) box(-64+j*1.75,-14+i*1.53,.41,.5,.44,.23,0x5f503d);
  }
  const p = at(-64,-14,2.29), b = H.chunks.at(S(-64)); b.parent = null;
  b.add('body',P.gable,M(p.x,p.y,p.z,-ctx.track.trackAt(S(-64)).phi,5.8,1.45,6.6),0x374954);
  for (let d=-70;d<=2;d+=3) {
    box(d,-18.86,.44,.13,.96,.14,0x898d88);
    if (d < 2) box(d+1.5,-18.86,.68,.11,.24,3.05,0xd6d5c9,.05);
    if ((d+70)%12 === 0) box(d,-18.78,.91,.08,.14,.12,0xe0a239);
  }
}
