import { islandSoil } from './field/rinku-ground';
import { hasForest, meadowMaterial } from './field/vegetation';
import { koyaAtlas,koyaHomes } from './field/koya';
import {midRange} from './field/senshu-mid';
import { groundFinish, applyGroundUv } from './ground-finish';
import { minatoFrame } from './field/minato-spans';
import { fieldSkin } from './field/south-finish';
import { passExtent,releaseRanges } from './field/south-scope';
import { allSouth,southAtlas,southFixtures } from './field/south';
import { rearJoinery, southHomes } from './south-houses';
import { southVerge } from './south-verge';
import { addSenshuBounce, houseFinish, ridgeDetail, senshuRange } from './field/senshu';
import { houseJamb, houseSiding, houseTrim, houseLower, houseUpper } from './house-relief';
import { routeArchitecture, massTile, photoTile } from '../render/suwa-materials';
// 日本の街並み（手続き生成）: 住宅・アパート・マンション・商店・コンビニ・自販機・ブロック塀・電柱と電線・
// 線路沿いの道路・田畑・竹林・農家。チャンク単位でジオメトリを結合して描画コールを抑える
import { stationVerge } from './field/station-entries';
import * as THREE from 'three';
import { FONT } from '../core/config';
import { mobileDisplay, loadSettings } from '../env/settings';
import { onPavement, reserveRoad } from './road-verge';
import type { GameContext } from '../core/context';
import { createRng, type Rng } from '../core/rng';
import { ChunkedBatch, GeoBatch, M, P, basePart, onLight, type BasePart } from './batch';
import { cullByDistance } from './cull';
import { balconyProfile, gallerySupports, representativeBalcony } from './scenery-balcony';
import { loopZone, seaSideOf, trackSpan } from '../route/service';
import { coastalThirdTracks } from './coastal-stations';
import { towerZones } from './coastal-tower';
import { tramBlocks } from './hankai-tram';
import { getTerrain, hash } from './terrain';
import { isMountain } from './mountain-terrain';
import { buildMountainScenery } from './mountain-scenery';
import { buildOsmTown, osmSceneryFor } from './osm-town';
import type { RoadApproaches } from './crossing-roads';
import { registerPilotRoad } from './scenery-pilot-motion';
import { collectPanes } from './scenery-pilot-static-windows';
import { paveRoad } from './road-profile';

/** 木を置く位置（素材読込後に scenery.ts が配置） */
export interface TreeSpot { s: number; lat: number; y: number; k: number; small?: boolean; fieldPlanted?: boolean; gardenHeight?: number; gardenYaw?: number; grove?: 0|1; pine?: boolean; crown?: number; height?: number }
export interface TownResult { trees: TreeSpot[]; approaches: RoadApproaches }

const WALLS = [0xe9e2cf, 0xf0efe9, 0xd9c9a8, 0xcfcfca, 0xb39673, 0xbfc6cc, 0xe3d3bb, 0xd8d0c4, 0xa7aeb3, 0xeee6d6];
const ROOFS = [0x3c3f45, 0x4a5561, 0x5e4436, 0x3b4c62, 0x8e5a42, 0x46564a, 0x555555, 0x6b6e73];
const MANSION = [0x9c7b62, 0xd6c8ae, 0xe9e6dd, 0xa9a49c, 0xc9b49a, 0xbac0c4];
const GLASS = 0x2b343d;
/** 頂点を少し揺らした形状（同じ位置の頂点は同じだけ動かして割れを防ぐ） */
function jitter(geo: THREE.BufferGeometry, amt: number, seed: number, keepBottom = false): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = (k: number) => { const v = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 11.3 + k * 4.1) * 43758.55; return (v - Math.floor(v)) * 2 - 1; };
    if (keepBottom && y < -.49) continue;
    p.setXYZ(i, x + h(1) * amt, y + h(2) * amt * .6, z + h(3) * amt);
  }
  g.computeVertexNormals();
  return g;
}
/** 広葉樹の葉の塊（細分した球を揺らす。3種） */
const BLOBS = [0, 1, 2].map(k => basePart(jitter(new THREE.IcosahedronGeometry(.5, 1), .07, k)));
/** 針葉樹（杉）の段（裾が垂れた円錐。3種） */
const TIERS = [0, 1, 2].map(k => {
  const g = new THREE.ConeGeometry(.5, 1, 11, 2, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -.49) p.setY(i, -.5 - .08 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + k)); // 裾のぎざぎざ
  return basePart(jitter(g, .04, k + 5));
});
const TRUNK = basePart(new THREE.CylinderGeometry(.35, .5, 1, 5, 1, true));

// ---- アトラス（看板・自販機・店内） ----
type Rect = readonly [number, number, number, number];
interface Atlas { tex: THREE.CanvasTexture; signs: Rect[]; conbini: Rect; vend: Rect[]; shop: Rect[]; pole: Rect; pane?: ReturnType<typeof collectPanes> }
export const SHOPS: [string, string, string][] = [
  ['ベーカリー 麦の穂', '#7a4a2a', '#fff4e0'], ['くすり', '#1c6fb8', '#fff'], ['そば処 さくら', '#2b2b2b', '#f5e6c8'],
  ['理容 ミナト', '#ffffff', '#c02020'], ['クリーニング', '#2a9a5a', '#fff'], ['不動産', '#f2f2f2', '#1d3d7a'],
  ['書店', '#5a3a7a', '#fff'], ['喫茶 汐風', '#3a2a20', '#f0d090'], ['居酒屋 波', '#8a1a1a', '#fff'], ['歯科', '#ffffff', '#2a7a9a'],
  ['生花', '#e0f0e0', '#2a6a2a'], ['精肉', '#c8382a', '#fff'],
];

function buildAtlas(): Atlas {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const R = (x: number, y: number, w: number, h: number): Rect => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
  g.fillStyle = '#222'; g.fillRect(0, 0, W, H);
  const signs: Rect[] = [];
  SHOPS.forEach(([t, bg, fg], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 96;
    g.fillStyle = bg; g.fillRect(x, y, 512, 96);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, 500, 84);
    g.fillStyle = fg; g.font = `800 58px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 256, y + 50, 480);
    signs.push(R(x, y, 512, 96));
  });
  // コンビニ（架空）帯
  {
    const y = 576; g.fillStyle = '#fff'; g.fillRect(0, y, 1024, 96);
    g.fillStyle = '#18a39c'; g.fillRect(0, y + 8, 1024, 26); g.fillStyle = '#e8508a'; g.fillRect(0, y + 62, 1024, 26);
    g.fillStyle = '#18a39c'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('サクラマート', 512, y + 49);
  }
  const conbini = R(0, 576, 1024, 96);
  // 自販機の前面
  const vend: Rect[] = [];
  const vcols = ['#c8282a', '#2a5fb0', '#eeeeee', '#2a8a4a'];
  vcols.forEach((col, i) => {
    const x = i * 128, y = 672;
    g.fillStyle = col; g.fillRect(x, y, 128, 256);
    g.fillStyle = '#e8f0f4'; g.fillRect(x + 10, y + 12, 108, 120);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
      g.fillStyle = ['#d03030', '#f0c020', '#3070d0', '#30a050', '#f08020', '#888'][(k + r + i) % 6];
      g.fillRect(x + 14 + k * 17, y + 18 + r * 38, 12, 24);
      g.fillStyle = '#20c040'; g.fillRect(x + 15 + k * 17, y + 44 + r * 38, 10, 4);
    }
    g.fillStyle = '#222'; g.fillRect(x + 20, y + 150, 30, 40); g.fillRect(x + 20, y + 210, 88, 30);
    g.fillStyle = '#aaa'; g.fillRect(x + 80, y + 150, 30, 20);
    vend.push(R(x, y, 128, 256));
  });
  // 店内（ガラス越し、明るい棚）
  const shop: Rect[] = [];
  for (let i = 0; i < 2; i++) {
    const x = 512 + i * 256, y = 672;
    g.fillStyle = i ? '#f4efe0' : '#eef4f6'; g.fillRect(x, y, 256, 128);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 14; k++) {
      g.fillStyle = `hsl(${(k * 47 + r * 90 + i * 30) % 360},55%,${50 + (k % 3) * 8}%)`;
      g.fillRect(x + 6 + k * 18, y + 40 + r * 28, 14, 20);
    }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, 256, 30);
    shop.push(R(x, y, 256, 128));
  }
  // ポール看板
  g.fillStyle = '#fff'; g.fillRect(0, 928, 192, 96); g.fillStyle = '#18a39c'; g.fillRect(0, 928, 192, 30); g.fillStyle = '#e8508a'; g.fillRect(0, 994, 192, 30);
  g.fillStyle = '#18a39c'; g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.fillText('24h', 96, 978);
  const pole = R(0, 928, 192, 96);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, signs, conbini, vend, shop, pole };
}

// ---- 部品ヘルパ（ローカル座標: 正面 = -Z、幅 = X、底面 = y0） ----
export class Kit {
  constructor(public b: GeoBatch, public rnd: Rng, public atlas: Atlas, readonly sillDetail = false, readonly photoDetail = false, readonly residentialBalcony = false, readonly reliefFace = -1, readonly deepWindow = false, readonly senshu = false, readonly rearBays = false, readonly southTone?: number) {}
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rnd() * a.length)]; }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, ry = 0) { this.b.add('body', P.box, M(x, y, z, ry, w, h, d), col); }
  /** 近景だけ、外壁・屋根とその他の部品を区別する。結合先・面数・元の色は不変。 */
  shell(kind: 'wall' | 'roof', shape: BasePart, matrix: THREE.Matrix4, color: number) {
    this.b.add('body', shape, matrix, color, undefined, this.atlas.pane ? kind : undefined);
  }
  /** 窓（正面向き = face 'f'、背面 'b'、左 'l'、右 'r'）。lit 確率で夜に点灯 */
  win(x: number, y: number, z: number, w: number, h: number, face: 'f' | 'b' | 'l' | 'r', litP = .45, balcony = false) {
    const ry = face === 'f' ? Math.PI : face === 'b' ? 0 : face === 'l' ? -Math.PI / 2 : Math.PI / 2;
    // ガラス面の外周に細い影色の枠を置き、平面の窓でも外壁から一段奥まって見せる。
    const frame = face === 'f' ? [x, y, z + .006] : face === 'b' ? [x, y, z - .006] : face === 'l' ? [x + .006, y, z] : [x - .006, y, z];
    this.b.add('body', P.plane, M(frame[0], frame[1], frame[2], ry, w + .12, h + .12, 1), 0x4d5558);
    if(this.deepWindow && !balcony && w>=.8 && w<1.8 && h<2.0)
      this.b.add('body',houseJamb,M(x,y,z,ry,w+.12,h+.12,1),0x919292);
    const lit = this.rnd() < litP;
    const col = lit ? this.pick([0xffd696, 0xfff0d0, 0xffc890, 0xe8f0ff]) : GLASS;
    const pane = M(x, y, z, ry, w, h, 1);
    if (this.photoDetail && !lit) {
      this.b.add('photoFacade',P.plane,pane,0xf7f7f8,photoTile(11,face==='l'||face==='r'));
    } else {
      this.b.add(lit ? 'lit' : 'body', P.plane, pane, col);
      this.atlas.pane?.(this.b.parent, pane, lit ? col : 0, balcony);
    }
    if (this.senshu && !balcony && w>=.86) {
      const nx=Math.sin(ry),nz=Math.cos(ry);
      this.b.add('body',P.plane,M(x+nx*.012,y,z+nz*.012,ry,.048,h,1),0xa9aba6);
      if (this.deepWindow) {
        this.box(x+nx*.117,y+h*.5+.071,z+nz*.117,w+.205,.069,.254,0x676869,ry);
        this.b.add('body',P.plane,M(x+nx*.016,y+h*.5-.076,z+nz*.016,ry,w,.152,1),0x374043);
        this.b.add('body',P.plane,M(x+nx*.063,y-h*.5-.034,z+nz*.063,ry,w+.14,.074,1),0xc2beb5);
      }
    }
    // 軒・サッシが映像の遠景で平板にならないよう、窓下の薄い水切りだけを実形状化する。
    if (this.sillDetail && !balcony) {
      const nx = Math.sin(ry), nz = Math.cos(ry);
      this.box(x + .024*nx, y - h/2 - .056, z + .024*nz, w + .13, .044, .092, 0xb4b2a6, ry);
    }
  }
  sign(rect: Rect, x: number, y: number, z: number, w: number, h: number, ry = Math.PI) {
    this.b.add('sign', P.plane, M(x, y, z, ry, w, h, 1), 0xffffff, rect);
  }
  vend(x: number, z: number, ry: number) {
    const v = Math.floor(this.rnd() * this.atlas.vend.length);
    const cols = [0xc8282a, 0x2a5fb0, 0xe8e8e8, 0x2a8a4a];
    this.b.add('body', P.boxB, M(x, 0, z, ry, .95, 1.83, .72), cols[v]);
    const fx = x - Math.sin(ry) * .37, fz = z - Math.cos(ry) * .37;
    this.b.add('sign', P.plane, M(fx, .92, fz, ry + Math.PI, .9, 1.78, 1), 0xffffff, this.atlas.vend[v]);
  }
}

/** 正面外壁にだけ置く細い影。建物の占有寸法や配置判定は変えない。 */
function facadeShade(k: Kit, x: number, y: number, z: number, w: number, h: number, col = 0x8d877d): void {
  k.b.add('body', P.plane, M(x, y, z, Math.PI, w, h, 1), col);
}

/** 2階建て戸建て（切妻 / 寄棟 / 片流れ風） */
function house(k: Kit, w: number, d: number): void {
  const { rnd } = k, fh = 2.75, floors = rnd() < .85 ? 2 : 1, base = .35, H = base + floors * fh;
  const wall = k.pick(WALLS), roof = k.pick(ROOFS);
  k.box(0, base / 2, 0, w + .1, base, d + .1, 0x9d998f);
  if (!k.photoDetail) k.shell('wall', P.box, M(0, base+(H-base)/2,0,0,w,H-base,d), wall);
  facadeShade(k, 0, H - .16, -d / 2 - .006, w - .18, .10, 0x8f8b83);
  // 屋根
  const o = .45, rt = rnd(), ridgeX = w >= d || rnd() < .7;
  const span = (ridgeX ? d : w) + o * 2, len = (ridgeX ? w : d) + o * 2, rh = span / 2 * (.38 + rnd() * .12);
  const rRoof = (roof >> 16) & 255, bRoof = roof & 255;
  const roofTile = rRoof-bRoof>9 ? 9 : bRoof-rRoof>9 ? 7 : 6;
  // 中性化した屋根テクスチャを旧版の塗装色に掛ける。
  const shellTag=k.senshu?'senshu-shell':undefined;
  const roofTone = new THREE.Color(roof).multiplyScalar(1.43).getHex();
  const roofPart = (part: BasePart, transform: THREE.Matrix4) => k.photoDetail
    ? k.b.add('photoRoof',part,transform,roofTone,photoTile(roofTile),shellTag)
    : k.shell('roof',part,transform,roof);
  const hipAxis = rt>=.5 && k.senshu ? w>=d : ridgeX;
  const hip = k.senshu ? ridgeDetail(k.b,w,d,H,rh,hipAxis,rt>=.5,roof,k.deepWindow) : undefined;
  if (k.senshu) houseFinish(k.b,w,d,H,rh,hipAxis,rt<.5,k.deepWindow);
  if (rt < .5) {
    // 切妻: 屋根板2枚＋妻壁
    const a = Math.atan2(rh, span / 2), sl = Math.hypot(rh, span / 2) + .1;
    for (const sg of [-1, 1]) {
      if (ridgeX) roofPart(P.box, M(0, H + rh / 2, sg * span / 4, 0, len, .16, sl, sg * a));
      else roofPart(P.box, M(sg * span / 4, H + rh / 2, 0, 0, sl, .16, len, 0, -sg * a));
    }
    k.shell('wall', P.gable, M(0, H - .02, 0, ridgeX ? Math.PI / 2 : 0, span - o * 2, rh * .93, len - o * 2 - .05), wall); // 妻壁
  } else {
    if (hip) roofPart(hip.part,M(0,H,0,hipAxis?0:Math.PI/2,Math.max(w,d)+2*o,rh,Math.min(w,d)+2*o));
    else roofPart(P.cone4, M(0,H+rh/2,0,0,w+o*2,rh,d+o*2));
  }
  // 窓・ドア（正面）
  const zf = -d / 2 - .02, n = Math.max(1, Math.floor(w / 2.7));
  const doorI = Math.floor(rnd() * n);
  let occupiedSides = 0;
  for (let f = 0; f < floors; f++) {
    const y0 = base + f * fh;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (w / n);
      if (f === 0 && i === doorI) {
        k.b.add('body', P.plane, M(x, y0 + 1.0, zf, Math.PI, .95, 2.0, 1), k.pick([0x6b4a32, 0x8a7a66, 0x4a3a2e, 0xb0a490]));
        k.box(x, y0 + 2.2, zf - .35, 1.4, .08, .7, 0x6a6a6a); // 庇
        if(k.senshu) {
          k.box(x,.161,zf-.148,1.135,.32,.32,0xa39e94);
          if(k.deepWindow) k.box(x,.078,zf-.35,1.155,.152,.135,0x8e8b86);
          facadeShade(k,x-.23,y0+1.26,zf-.014,.185,1.22,0x404548);
          facadeShade(k,x+.34,y0+1.02,zf-.022,.051,.48,0xd5cfc0);
          facadeShade(k,x,y0+2.067,zf-.01,1.19,.134,0x524e49);
        }
        continue;
      }
      const tall = f === 0 && rnd() < .4;
      k.win(x, y0 + (tall ? 1.05 : 1.55), zf, 1.2 + rnd() * .5, tall ? 1.8 : 1.05, 'f', .4);
      if (rnd() < .25) k.box(x, y0 + (tall ? 2.05 : 2.2), zf - .08, 1.8, .12, .16, 0x777777);
    }
    // 側面窓
    for (const sx of [-1, 1]) if (rnd() < .7) {
      occupiedSides |= sx < 0 ? 1 : 2;
      k.win(sx * (w / 2 + .02), y0 + 1.6, (rnd() - .5) * d * .5, .9, .9, sx < 0 ? 'l' : 'r', .35);
    }
  }
  if (k.photoDetail) {
    // 前は玄関・建具の既存メッシュを残す。側面も建具がある面には建具なしの壁材。
    // 面そのものを置き換えるため、元の箱と重ねずに収める。
    const neutral = (doorI+Math.floor(d*1.9))%3 ? 10 : 8, h=H-base, center=base+h/2;
    const tint = new THREE.Color(wall).multiplyScalar(neutral===8?1.25:1.42).getHex();
    // 従来の開口を位置まで保存。無地面にも窓の描き込みを貼らない。
    for (const face of [0,1,2,3]) {
      const side=face%2===1, sg=face<2?-1:1;
      const uv=photoTile(neutral,face%2===1);
      const tx=side?sg*w/2:0, tz=side?0:sg*d/2, ry=side?sg*Math.PI/2:sg<0?Math.PI:0, span=side?d:w;
      if(floors===2 && Math.floor(w*13+d*19+doorI*11)%4!==0){
        // The texture and existing openings continue through the split.
        const split=(2.96-base)/h,v=uv[1]+(uv[3]-uv[1])*split;
        const lower=new THREE.Color(tint).multiply(new THREE.Color(neutral===8?0x89766b:0x888f94));
        k.b.add('photoFacade',houseLower,M(tx,base+h*split/2,tz,ry,span,h*split,1),lower,[uv[0],uv[1],uv[2],v],shellTag);
        k.b.add('photoFacade',houseUpper,M(tx,2.96+h*(1-split)/2,tz,ry,span,h*(1-split),1),tint,[uv[0],v,uv[2],uv[3]],shellTag);
      }else{
        k.b.add('photoFacade',houseSiding,M(tx,center,tz,ry,span,h,1),tint,uv,shellTag);
      }
    }
    houseTrim(k.b,w,d,wall,floors===2,k.rearBays);
    if(k.southTone) rearJoinery(k.b,w,d,floors,k.southTone,k.deepWindow);
    // 実際の屋根裏位置に沿う樋。元の雨樋は後で重複を避ける。
    if (ridgeX || rt >= .5) {
      k.box(0,H-.067,d/2+.32,w+.47,.11,.12,0x363b3a);
      k.box(0,H-.067,-d/2-.32,w+.47,.11,.12,0x363b3a);
    }
    k.box(w*.45,H*.51,d/2+.061,.066,H*.90,.079,0x71766f);
  } else if (k.sillDetail) {
    // 開口が一つでもある側は既存形状を一切上書きしない。
    for (const sx of [-1, 1]) {
      if (occupiedSides & (sx < 0 ? 1 : 2)) continue;
      const x = sx * (w / 2 + .017), z = -d * .12, ry = sx * Math.PI / 2;
      const y = base + (floors-1) * fh + 1.54;
      k.b.add('body', P.plane, M(x, y, z, ry, 1.19, 1.01, 1), 0x3b4248);
      k.b.add('body', P.plane, M(x + sx*.003, y+.012, z, ry, .99, .80, 1), 0x697f89);
      k.b.add('body', P.plane, M(x + sx*.005, y+.52, z, ry, 1.35, .055, 1), 0x908d7f);
    }
    // 裏は無地面なので、軒から基礎までのまとまった外壁材を選ぶ。
    const tile = floors > 1 ? 1 : ((doorI + Math.floor(w*2)) % 3 === 1 ? 3 : 0);
    const tx = (tile % 2) * .5, ty = tile < 2 ? .5 : 0, pad = .004;
    k.b.add('facade', P.plane, M(0,base+(H-base)*.5,d/2+.012,0,w-.08,H-base-.03,1),
      (doorI+Math.floor(d))%2 ? 0xf3f0e5 : 0xe5e7e8, [tx+pad,ty+pad,tx+.5-pad,ty+.5-pad]);
    // 後壁から出ない軒裏・破風と樋。地面や道路に部品を追加しない。
    if (ridgeX || rt >= .5) k.box(0,H-.066,d/2+.30,w+.36,.094,.10,0x424740);
    else for (const sx of [-1,1]) {
      const a = Math.atan2(rh,span/2), run = Math.hypot(rh,span/2);
      k.b.add('body',P.box,M(sx*span/4,H+rh/2,d/2+.30,0,run,.095,.105,0,-sx*a),0x565246);
    }
    k.box(w*.44,H*.52,d/2+.052,.059,H*.91,.067,0x74766e);

  }

  // 2階バルコニー＋室外機・物干し
  if (floors === 2 && rnd() < .65) {
    const bw = Math.min(w - .4, 3 + rnd() * 3), bx = (rnd() - .5) * (w - bw), y = base + fh;
    k.box(bx, y + .05, zf - .55, bw, .14, 1.1, 0xd0d0c8);
    k.box(bx, y + .6, zf - 1.08, bw, .95, .06, k.pick([0xf2f2f2, 0x8a8f94, 0x5a4a3a, 0xd8d0c0]));
    k.box(bx + bw / 2 - .5, y + .42, zf - .5, .78, .56, .28, 0xe4e2da);
    if (rnd() < .5) k.box(bx, y + 1.55, zf - .75, bw * .9, .03, .03, 0xc0c0c0);
  }
  if (rnd() < .6) k.box((rnd() < .5 ? -1 : 1) * (w / 2 + .2), .3 + .28, d * .2, .3, .56, .78, 0xe4e2da); // 地上の室外機
  if (rnd() < .3 && !k.sillDetail) k.box(0, H * .55, d / 2 + .02, .12, H * .9, .12, 0x9a9a9a); // 雨どい
}

/** 2階建てアパート（外廊下・外階段） */
function apartment(k: Kit, w: number, d: number): void {
  const { rnd } = k, fh = 2.8, floors = rnd() < .75 ? 2 : 3, H = .3 + floors * fh;
  const wall = k.pick([0xe9e6dd, 0xd6c8ae, 0xc9b49a, 0xbfc6cc, 0xe3d3bb]), rail = k.pick([0x7a5a42, 0x8a8f94, 0xe8e8e8, 0x44505a]);
  k.shell('wall', P.box, M(0, H / 2, 0, 0, w, H, d), wall);
  facadeShade(k, 0, .3 + fh - .12, -d / 2 - .006, w - .12, .10, 0xaaa59c);
  if (rnd() < .5) k.shell('roof', P.gable, M(0, H, 0, Math.PI / 2, d + .6, 1.2, w + .6), k.pick(ROOFS));
  else k.shell('wall', P.box, M(0, H + .2, 0, 0, w + .1, .4, d + .1), 0xbdb9b0);
  const zf = -d / 2, units = Math.max(2, Math.floor(w / 4.2));
  for (let f = 0; f < floors; f++) {
    const y0 = .3 + f * fh;
    if (f > 0) { // 外廊下
      k.box(0, y0 - .05, zf - .7, w, .18, 1.4, 0xb0aca4);
      k.box(0, y0 + .5, zf - 1.37, w, .95, .07, rail);
      if(k.residentialBalcony) gallerySupports(k.b,zf,y0,w,units,rail);
    }
    for (let u = 0; u < units; u++) {
      const x = (u + .5) * w / units - w / 2;
      k.b.add('body', P.plane, M(x - .6, y0 + 1.0, zf - .02, Math.PI, .85, 1.95, 1), 0x8f8270);
      k.win(x + .6, y0 + 1.5, zf - .02, .9, .6, 'f', .5);
      k.box(x + .1, y0 + 2.15, zf - .08, .32, .32, .16, 0xdedcd4); // メーターボックス風
    }
  }
  // 外階段
  const sx = w / 2 + .6;
  for (let f = 0; f < floors - 1; f++) {
    const len = Math.hypot(fh, d * .7), ang = Math.atan2(fh, d * .7);
    k.b.add('body', P.box, M(sx, .3 + f * fh + fh / 2, zf + d * .35 - (f % 2 ? 0 : 0), 0, 1.0, .12, len, f % 2 ? ang : -ang), 0x8a8f94);
  }
  k.box(sx, H / 2, zf + .2, .06, H, .06, 0x6a6a6a);
  // 駐輪場の屋根
  if (rnd() < .5) { k.box(-w / 2 - 1.5, 2.2, zf + 1, 2.6, .06, 3, 0x9aa4ae); k.box(-w / 2 - 2.7, 1.1, zf + 1, .08, 2.2, .08, 0x777777); }
}

/** マンション（中高層、バルコニー付き） */
function mansion(k: Kit, w: number, d: number, floors: number): void {
  const { rnd } = k, fh = 2.95, H = .4 + floors * fh, wall = k.pick(MANSION);

  if (k.reliefFace>0) {
    for(let f=0;f<4;f++){
      if(f===k.reliefFace){ representativeBalcony(k.b,f,w,d,H,floors,wall,Math.floor(w*31+d*17)); continue; }
      const side=f%2===1, sg=f<2?-1:1;
      k.b.add('buildingMass',P.plane,M(side?sg*w/2:0,H/2,side?0:sg*d/2,
        side?sg*Math.PI/2:sg<0?Math.PI:0,side?d:w,H,1),new THREE.Color(wall).multiplyScalar(1.62).getHex(),massTile(2));
    }
  } else if (k.photoDetail)
    k.b.add('buildingMass',P.box,M(0,H/2,0,0,w,H,d),new THREE.Color(wall).multiplyScalar(1.58).getHex(),massTile(2));
  else k.shell('wall',P.box,M(0,H/2,0,0,w,H,d),wall);
  k.shell('wall', P.box, M(0, H + .5, 0, 0, w + .1, 1.0, d + .1), wall); // パラペット
  facadeShade(k, 0, H - .16, -d / 2 - .006, w - .15, .10, 0x8f8a82);
  k.box(w * .25, H + 1.6, d * .1, 3, 2.4, 3, 0xc8c8c4); // 塔屋
  if (rnd() < .5) k.box(-w * .25, H + 1.3, 0, 2.2, 1.6, 2.2, 0x9ab0c0); // 受水槽
  const zf = -d / 2, units = Math.max(2, Math.floor(w / 5));
  const panel = k.pick([0xf0f0ec, 0xd8d4cc, 0x9aa6b0, 0xe8e0d0]);
  for (let f = 0; f < floors; f++) {
    const y0 = .4 + f * fh;
    if (f === 0) {
      k.win(0, 1.3, zf - .02, Math.min(4, w * .3), 2.2, 'f', .9); // エントランス
      continue;
    }
    if (k.residentialBalcony && floors<=12) {
      balconyProfile(k.b,zf,y0,w,units,panel,wall);
    } else {
      k.box(0, y0 + .05, zf - .65, w, .16, 1.3, 0xd8d8d4);
      k.box(0, y0 + .58, zf - 1.28, w, 1.0, .08, panel);
    }
    for (let u = 0; u < units; u++) {
      const x = (u + .5) * w / units - w / 2;
      k.win(x, y0 + 1.15, zf - .02, w / units * .62, 1.9, 'f', .42, true);
      if (u > 0) k.box(x - w / units / 2, y0 + 1.2, zf - .65, .08, 2.1, 1.25, 0xcfcfcb);
      if (rnd() < .5) k.box(x + w / units * .33, y0 + .45, zf - .45, .75, .55, .28, 0xe4e2da);
    }
    // 側面窓
    for(const sx of [-1,1]){
      const z=(rnd()-.5)*d*.4;
      if(k.reliefFace===(sx<0?1:3)){if(rnd()<.35)rnd();} // 元の乱数列と夜灯の選択を維持。
      else k.win(sx*(w/2+.02),y0+1.5,z,1,1.1,sx<0?'l':'r',.35);
    }
  }
}

/** 商店（1階店舗＋上階住居） */
function shop(k: Kit, w: number, d: number): void {
  const { rnd } = k, floors = rnd() < .6 ? 2 : 3, fh = 2.9, H = .2 + floors * fh;
  const wall = k.pick([...WALLS, 0xc8b8a0, 0x9a8a7a]);
  k.shell('wall', P.box, M(0, H / 2, 0, 0, w, H, d), wall);
  facadeShade(k, 0, H - .15, -d / 2 - .006, w - .18, .10, 0x86796f);
  if (rnd() < .4) k.shell('roof', P.gable, M(0, H, 0, Math.PI / 2, d + .6, 1.3, w + .4), k.pick(ROOFS));
  else k.box(0, H + .3, -d / 2 + .1, w, .6, .2, wall);
  const zf = -d / 2 - .02;
  // 店頭ガラス（店内テクスチャ）
  k.sign(k.pick(k.atlas.shop), 0, 1.35, zf, w - .6, 2.2);
  k.box(0, 2.7, zf - .6, w, .08, 1.2, k.pick([0x2a6a9a, 0x9a2a2a, 0x2a7a4a, 0x6a4a2a, 0x555555])); // 日よけ
  k.sign(k.pick(k.atlas.signs), 0, 3.35, zf - .02, Math.min(w - .3, 5.5), 1.0);
  for (let f = 1; f < floors; f++) {
    const n = Math.max(1, Math.floor(w / 2.8));
    for (let i = 0; i < n; i++) k.win((i - (n - 1) / 2) * w / n, .2 + f * fh + 1.5, zf, 1.3, 1.1, 'f', .45);
  }
  if (rnd() < .35) k.vend(-w / 2 + .6, zf - .45, 0);
}

/** コンビニ（架空チェーン）＋駐車場 */
function conbini(k: Kit, w: number, d: number): void {
  const H = 4.4, zf = -d / 2 - .02;
  k.box(0, H / 2, 0, w, H, d, 0xf4f4f2);
  k.box(0, H + .25, 0, w + .2, .5, d + .2, 0xe6e6e4);
  facadeShade(k, 0, H - .12, -d / 2 - .006, w - .12, .08, 0xb5b5b0);
  k.sign(k.atlas.conbini, 0, 3.7, zf - .01, w, .95);
  k.sign(k.atlas.shop[0], -w * .12, 1.45, zf, w * .7, 2.5);
  k.b.add('body', P.plane, M(w * .32, 1.2, zf - .01, Math.PI, 1.8, 2.3, 1), 0x9ab0b8); // 自動ドア
  k.b.add('lit', P.plane, M(w * .32, 1.2, zf - .015, Math.PI, 1.7, 2.2, 1), 0xf4f8ff);
  // 駐車場（前面）
  k.b.add('body', P.plane, M(0, .03, zf - 5, 0, w, 10, 1, -Math.PI / 2), 0x5c5e62);
  for (let i = -2; i <= 2; i++) k.b.add('body', P.plane, M(i * 2.6, .045, zf - 3.2, 0, .12, 5, 1, -Math.PI / 2), 0xeeeeee);
  k.box(w / 2 - .5, 3.0, zf - 9, .25, 6, .25, 0x8a8f94);
  k.sign(k.atlas.pole, w / 2 - .5, 6.2, zf - 9.15, 2.4, 1.2);
  k.sign(k.atlas.pole, w / 2 - .5, 6.2, zf - 8.85, 2.4, 1.2, 0);
  k.vend(-w / 2 - .7, zf + 1, -Math.PI / 2 + Math.PI);
  k.vend(-w / 2 - .7, zf + 2, -Math.PI / 2 + Math.PI);
}

/** 農家（大きな寄棟＋蔵） */
function farmhouse(k: Kit, w: number, d: number): void {
  const { rnd } = k, H = .4 + 2.9 * (rnd() < .5 ? 1 : 2);
  k.box(0, H / 2, 0, w, H, d, k.pick([0xd8cfbc, 0xb8a68a, 0xe8e2d4]));
  k.b.add('body', P.cone4, M(0, H + 1.7, 0, 0, w + 1.6, 3.4, d + 1.6), k.pick([0x3a3c40, 0x4a4e56, 0x5a4a40]));
  for (let i = -1; i <= 1; i++) k.win(i * w / 3.2, 1.4, -d / 2 - .02, 1.8, 1.6, 'f', .4);
  // 蔵
  const kx = w / 2 + 4;
  k.box(kx, .5, d * .1, 4.2, 1.0, 5.2, 0x3a3a3a);
  k.box(kx, 2.75, d * .1, 4, 3.5, 5, 0xf4f2ea);
  k.b.add('body', P.gable, M(kx, 4.5, d * .1, 0, 5, 1.6, 6), 0x3a3c40);
}

/** 田（水田・畦）や畑 */
function field(b: GeoBatch, rnd: Rng, Lw: number, Ls: number, textured=false): boolean {
  const t = rnd();
  const col = t < .55 ? [0x7aa24e, 0x6d9a45, 0x86ad55, 0x5f8f3e][Math.floor(rnd() * 4)] : t < .7 ? 0x7d9a8a : t < .92 ? 0x8b7a55 : 0xa69a60;
  b.add(textured?'grass-look':'body', P.plane, M(0, .07, 0, 0, Lw - .6, Ls - .6, 1, -Math.PI / 2), col);
  b.add('body', P.box, M(0, .1, Ls / 2 - .25, 0, Lw, .22, .5), 0x7a8a4a);
  b.add('body', P.box, M(Lw / 2 - .25, .1, 0, 0, .5, .22, Ls), 0x7a8a4a);
  if (t >= .7 && t < .92) for (let i = -2; i <= 2; i++) b.add('body', P.box, M(i * Lw / 6, .18, 0, 0, .5, .25, Ls - 2), 0x5d8a3a); // 畝
  if (t >= .92) { // ビニールハウス
    b.add('body', P.boxB, M(0, 0, 0, 0, Lw * .5, 2.0, Ls * .7), 0xdfe8ea);
    b.add('body', P.gable, M(0, 2.0, 0, 0, Lw * .5, 1.1, Ls * .7), 0xe8eef0);
  }
  return t<.55;
}

function bamboo(b: GeoBatch, rnd: Rng, r: number): void {
  for (let i = 0; i < 22; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r, h = 8 + rnd() * 5;
    b.add('body', P.cyl6, M(Math.cos(a) * d, h / 2, Math.sin(a) * d, 0, .12, h, .12, (rnd() - .5) * .1, (rnd() - .5) * .1), 0x86a050);
  }
  for (let i = 0; i < 7; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r * .8;
    b.add('body', BLOBS[i % 3], M(Math.cos(a) * d, 8 + rnd() * 3.5, Math.sin(a) * d, rnd() * 3, r * .9 + rnd() * 2, 3.5 + rnd() * 2, r * .9 + rnd() * 2), [0x6f9a40, 0x7aa548, 0x648f3a][i % 3]);
  }
}

/** 沿岸公園の低い松。既存の軽量針葉樹パーツを扁平な樹冠に使う。 */
function coastalParkTile(b: GeoBatch, rnd: Rng, w: number, d: number, path: boolean, plant: boolean): void {
  // parentAt のローカルXは線路方向、Zは線路から離れる方向。
  b.add('body', P.plane, M(0, .075, 0, 0, d + .05, w + .05, 1, -Math.PI / 2), 0x82916c);
  if (path) {
    b.add('body', P.box, M(0, .1, 0, 0, d + .06, .055, 3.2), 0xc4bba3);
    if (rnd() < .12) {
      b.add('body', P.box, M(0, .48, 3, 0, 2.1, .08, .6), 0x866548);
      b.add('body', P.box, M(0, .78, 3.3, 0, 2.1, .5, .08), 0x866548);
      for (const x of [-.75, .75]) b.add('body', P.box, M(x, .23, 3, 0, .08, .45, .45), 0x606965);
    }
  }
  if (!plant || path) return;
  const x = (rnd() - .5) * d * .45, z = (rnd() - .5) * w * .6, height = 5.5 + rnd() * 2;
  b.add('body', TRUNK, M(x, height / 2, z, 0, .38, height, .38), 0x665440);
  for (let i = 0; i < 3; i++) {
    const spread = 4.5 - i * .8;
    b.add('body', TIERS[i], M(x + (i - 1) * .65, height - .6 + i * .45, z + (i % 2 ? .55 : -.3), i, spread, 1.55, spread), [0x344e3d, 0x3e6046, 0x486b4b][i]);
  }
}

/** 街並みを構築（同期）。木の位置を返す */
export function buildTown(ctx: GameContext): TownResult {
  const { track, route, scene } = ctx, T = getTerrain(ctx);
  const rnd = createRng(20240917);
  const atlas = buildAtlas();
  atlas.pane = collectPanes(ctx);
  const chunks = new ChunkedBatch(300, new Set(['mapped-grass','sign','wireMesh','photoFacade','photoRoof','buildingMass','grass-look']));
  const shadowChunks = new ChunkedBatch(300, new Set(['shadow']));
  // 建物の接地影。地面に貼るだけなので低画質でも足元の浮きを抑えられる。
  const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 64;
  const sg = shadowCanvas.getContext('2d')!;
  const fade = sg.createRadialGradient(32, 32, 8, 32, 32, 32);
  fade.addColorStop(0, '#ffffff'); fade.addColorStop(.55, '#aaaaaa'); fade.addColorStop(1, '#000000');
  sg.fillStyle = fade; sg.fillRect(0, 0, 64, 64);
  const shadowMat = new THREE.MeshBasicMaterial({ name: 'town-contact-shadow', color: 0x18283b, alphaMap: new THREE.CanvasTexture(shadowCanvas),
    transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  shadowMat.userData.illustrationShadow = true;
  const trees: TreeSpot[] = [];
  const bridge = route.airportBridge;
  const S0 = bridge?.islandAtStart ? bridge.to : route.extent.from;
  const S1 = bridge && !bridge.islandAtStart ? bridge.from : route.extent.to;
  const L0 = Math.min(...route.tracks), L1 = Math.max(...route.tracks);
  const latOf = (sd: number, d: number) => sd < 0 ? L0 - d : L1 + d;
  // 山岳線: 町並み・田畑・道路は平地（川沿いの町・平野）で、地面が線路と同じ高さの所だけ
  const MT = isMountain(T) ? T : null;
  const coastal = !!route.coastalLandmarks?.length && route.coastalScenery !== false && !MT;
  const parkSide = seaSideOf(route);
  const parkAt = (sd: number, s: number) => coastal && sd === parkSide && !T.isCity(s);
  const overpasses = (route.coastalLandmarks ?? []).filter(l => l.kind === 'road-overpass');
  // 斜交する床版の線路方向投影と建物の奥行きに、余裕を含める。
  const blockedBuilding = (from: number, to: number) => overpasses.some(l => from < l.s + 45 && to > l.s - 45);
  // 駅直結タワー（低層棟・歩廊）の敷地。その側の道路・住宅は置かない。
  const towers = towerZones(route);
  const towerNear = (sd: number, from: number, to: number) => towers.some(t => t.side === sd && from < t.to && to > t.from);
  const kudoyama = MT && route.stations.find(st => st.name === '九度山')?.platform;
  const flatOk = (s: number) => !MT || MT.flat(s) > .97;
  const levelAt = (s: number, lat: number) => !MT || Math.abs(MT.terrainY(s, lat) - MT.groundY(s)) < .9;
  const wires = new Map<number, number[]>();
  /** 建物の占有区間（田畑との重なり防止） */
  const occ: { sd: number; a: number; b: number; d: number }[] = [];

  // 菱形金網は一枚の模様を繰り返し、網目から沿線が見えるようにする。
  const meshTile = document.createElement('canvas');
  meshTile.width = meshTile.height = 32;
  const pen = meshTile.getContext('2d')!;
  pen.strokeStyle = '#ffffff'; pen.lineWidth = 3.5;
  pen.beginPath();
  pen.moveTo(0, 0); pen.lineTo(32, 32);
  pen.moveTo(32, 0); pen.lineTo(0, 32);
  pen.stroke();
  const meshMap = new THREE.CanvasTexture(meshTile);
  meshMap.wrapS = meshMap.wrapT = THREE.RepeatWrapping;
  meshMap.repeat.set(40, 9);

  const mats: Record<string, THREE.Material> = {
    'mapped-grass':meadowMaterial(),
    body: new THREE.MeshLambertMaterial({ vertexColors: true }),
    lit: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x3a434c }),
    sign: new THREE.MeshLambertMaterial({ name: 'town-retail', map: atlas.tex, emissiveMap: atlas.tex, emissive: 0xffffff, emissiveIntensity: .05 }),
    road: new THREE.MeshLambertMaterial({ name: 'town-pavement', vertexColors: true }),
    wireMesh: new THREE.MeshLambertMaterial({ map: meshMap, vertexColors: true, transparent: true, opacity: .48, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),
    fence: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide }),
  };
  if(route.stations.some(st=>st.name==='なんば')){
    mats.lanePaint=new THREE.MeshLambertMaterial({name:'north-lane-paint',vertexColors:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  }
  islandSoil(ctx,mats['mapped-grass'],true);
  const atlasSouth=southAtlas(ctx)??koyaAtlas(ctx), pass=passExtent(ctx.route);
  if(atlasSouth)fieldSkin(ctx,mats.road,atlasSouth,'street');
  const platSide = (_sd: number, s: number, m: number) => route.stations.some(st => s > st.platform.from - m && s < st.platform.to + m); // ホームは両側（相対式・島式）
  /** 2面4線駅の待避線区間（両側。対向側ホーム・分岐器・門型架線柱の分） */
  const loopNear = (s: number, m: number) => route.stations.some(st => { const z = loopZone(st); return !!z && s > z.inFrom - m && s < z.outTo + m; });
  const thirds = route.stations.flatMap(st => coastalThirdTracks(route, st));
  const thirdNear = (sd: number, s: number, m: number) => thirds.some(t => Math.sign(t.outer - t.main) === sd && s > t.from - m && s < t.to + m);
  const valley=route.id==='sakuragaoka'&&!!atlasSouth;
  if (valley||routeArchitecture(ctx)) {
    const map = new THREE.TextureLoader().load(new URL('./suwa-look-assets/architecture-photo-v5.webp', import.meta.url).href);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    mats['grass-look'] = new THREE.MeshLambertMaterial({name:'town-grass',vertexColors:true});
    if(valley)fieldSkin(ctx,mats['grass-look'],atlasSouth,'earth');
    mats.photoFacade = new THREE.MeshLambertMaterial({ name:'town-architectural-facade', map, vertexColors:true });
    const mobileMaterials = mobileDisplay();
    if (mobileMaterials) mats.photoRoof = new THREE.MeshLambertMaterial({name:'town-photo-roof',map,vertexColors:true});
    else {
      const n = new THREE.TextureLoader().load(new URL('./suwa-look-assets/architecture-normal-v8.webp', import.meta.url).href);
      n.colorSpace = THREE.NoColorSpace; n.anisotropy = 4;
      mats.photoRoof = new THREE.MeshStandardMaterial({name:'town-photo-roof',map,normalMap:n,
        normalScale:new THREE.Vector2(.48,.48),roughness:.79,metalness:.015,vertexColors:true});
    }

    const mass = new THREE.TextureLoader().load(new URL('./suwa-look-assets/building-mass-original.webp', import.meta.url).href);
    mass.colorSpace=THREE.SRGBColorSpace;mass.anisotropy=4;
    if (mobileMaterials) mats.buildingMass = new THREE.MeshLambertMaterial({name:'town-mass-wall',map:mass,vertexColors:true});
    else {
      const n = new THREE.TextureLoader().load(new URL('./suwa-look-assets/building-mass-normal-v8.webp', import.meta.url).href);
      n.colorSpace=THREE.NoColorSpace; n.anisotropy=4;
      mats.buildingMass = new THREE.MeshStandardMaterial({name:'town-mass-wall',map:mass,normalMap:n,
        normalScale:new THREE.Vector2(.38,.38),roughness:.87,metalness:0,vertexColors:true});
    }

  }

  // 柵の6mパネル全体が副線の外側になる位置を選ぶ。
  const fenceLat = (sd: number, s: number, margin: number) => {
    const [lo, hi] = trackSpan(route, s, 30);
    let edge = sd < 0 ? lo : hi;
    for (const t of thirds) {
      if (s + 3 < t.from || s - 3 > t.to) continue;
      for (const q of [s - 3, s, s + 3]) {
        const lat = t.lat(Math.max(t.from, Math.min(t.to, q)));
        edge = sd < 0 ? Math.min(edge, lat) : Math.max(edge, lat);
      }
    }
    return edge + sd * margin;
  };
  /** 待避線駅は駅舎が待避線の分だけ外へずれる */
  const stationDepth = (s: number) => route.stations.some(st => st.loop && s > st.platform.from - 25 && s < st.platform.to + 25) ? 54 : 32;
  const tunnelNear = (s: number, m: number) => T.structureAt(s, m)?.kind === 'tunnel';
  const zone = (s: number): 'city' | 'suburb' | 'rural' => {
    if (T.isCity(s)) return 'city';
    if (coastal) return 'suburb'; // 海浜公園周辺も市街地。田園・農家に切り替えない。
    let dc = Infinity;
    for (const z of route.scenery.cityZones) dc = Math.min(dc, Math.abs(s - z.from), Math.abs(s - z.to));
    return dc < 450 || hash(Math.floor(s / 350), 7) > .6 ? 'suburb' : 'rural';
  };
  /** 区画が使えるか（踏切道路・トンネル・川・ホーム側駅前を避ける） */
  const lotFree = (sd: number, a: number, b: number, d: number) => {
    if (valley&&a<1880&&b>1680&&d<33)return false;
    if (towerNear(sd, a, b)) return false;
    if (tramBlocks(route, a - 1, b + 1, latOf(sd, d - 1), latOf(sd, d + 23))) return false; // 阪堺線・高師浜線の高架の通り道
    for (let s = a; s <= b; s += 3) {
      if (T.riverNear(s, latOf(sd, d + 11), 12)) return false;
      if (!flatOk(s) || !levelAt(s, latOf(sd, d)) || !levelAt(s, latOf(sd, d + 14))) return false;
      if (T.nearCrossing(s, 4) || tunnelNear(s, 80) || T.low(s)) return false;
      if (d < stationDepth(s) && (platSide(sd, s, 25) || thirdNear(sd, s, 25))) return false;
    }
    return true;
  };

  // ローカル座標で置くための親行列（正面 = 線路側）
  const parentAt = (s: number, lat: number, sd: number, y?: number) => {
    const t = track.trackAt(s);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(t.x + t.rx * lat, y ?? T.groundY(s), t.z + t.rz * lat),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -t.phi + (sd < 0 ? -Math.PI / 2 : Math.PI / 2)),
      new THREE.Vector3(1, 1, 1));
  };
  const kitAt = (s: number, lat: number, sd: number) => {
    const b = chunks.at(s); b.parent = parentAt(s, lat, sd);
    if(valley&&Math.abs(lat)<47)
      return new Kit(b,rnd,atlas,true,true,true,-1,!mobileDisplay(),true,false,0x817369);
    return new Kit(b, rnd, atlas);
  };

  // 低ポリの木（山林・屋敷林・河畔林。素材の木より軽い）: 針葉樹（杉）と広葉樹
  const coastalRange=releaseRanges(route)[1];
  const ptree = (s: number, lat: number, y: number, k: number, conifer = rnd() < .55) => {
    const radius = (conifer ? 2.2 : 4.3) * k;
    if (T.riverNear(s, lat, 2 * k) || T.nearCrossing(s, radius + 1) || onPavement(ctx, track.at(s, lat, 0), radius)) return;
    const t = track.trackAt(s), b = chunks.at(s); b.parent = null;
    const x = t.x + t.rx * lat, z = t.z + t.rz * lat, h = (conifer ? 11 : 8) * k * (.85 + rnd() * .3);
    if(hasForest(ctx.scene)||atlasSouth&&(valley||allSouth(ctx)||(pass&&s>=pass.from&&s<pass.to&&Math.abs(lat)<90)||(coastalRange&&s>=coastalRange.from&&s<=coastalRange.to))){
      // Keep exactly the same town RNG sequence for later buildings and furniture.
      if(conifer){for(let i=0;i<9;i++)rnd();}
      else {rnd();rnd();const count=5+Math.floor(rnd()*3);for(let i=0;i<count*6;i++)rnd();}
      const groveScale=h/(conifer?2.088:2.147);
      trees.push({s,lat,y,k:groveScale,grove:conifer?1:0,crown:radius,height:h});
      return;
    }
    b.add('body', TRUNK, M(x, y + h * .2, z, 0, .4 * k, h * .4, .4 * k), 0x5a4636);
    if (conifer) {
      // 段を重ねた樹冠（下ほど広く暗い）
      const pal = [[0x223d25, 0x2b4a2d, 0x335834, 0x3b623b], [0x263f22, 0x2f4b2a, 0x385732, 0x41633a]][Math.floor(rnd() * 2)];
      const n = 4, top = h, base = h * .28;
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), w = (3.6 - 2.4 * f) * k, th = (top - base) * .42, cy = base + (top - base - th) * f + th / 2;
        b.add('body', TIERS[Math.floor(rnd() * 3)], M(x, y + cy, z, rnd() * 6, w, th, w), pal[i]);
      }
    } else {
      // 樹冠: 内側の暗い塊＋外側の明るい塊 5〜7 個
      const pal = [[0x3c5f2e, 0x4d7537, 0x5a8540], [0x3a5a30, 0x4a7038, 0x58803f], [0x45602c, 0x557533, 0x67873c]][Math.floor(rnd() * 3)];
      const cy = y + h * .66, R = 2.6 * k;
      b.add('body', BLOBS[0], M(x, cy, z, rnd() * 6, R * 1.9, R * 1.5, R * 1.9), pal[0]);
      const m = 5 + Math.floor(rnd() * 3);
      for (let i = 0; i < m; i++) {
        const a = i / m * Math.PI * 2 + rnd() * .6, r = R * (.55 + rnd() * .25), up = (rnd() - .3) * R * .7, sz = R * (.9 + rnd() * .45);
        b.add('body', BLOBS[Math.floor(rnd() * 3)], M(x + Math.cos(a) * r, cy + up, z + Math.sin(a) * r, rnd() * 6, sz, sz * .85, sz), pal[1 + (up > 0 ? 1 : 0)]);
      }
    }
  };

  // OpenStreetMap の沿線データがあるコースは、建物・道路・緑地をデータから作る（osm-town.ts）
  const architecture = routeArchitecture(ctx);
  const depth=architecture && !mobileDisplay();
  const inSenshu = senshuRange(route), southernTone = southHomes(route);
  const osmDetail = new ChunkedBatch(300, new Set(['sign','photoFacade','photoRoof','buildingMass']));
  const osm = osmSceneryFor(route);
  let approaches: RoadApproaches = new Map();
  if (osm) {
    // Keep the original window draws of a replaced house. Its actual
    // windows belong to the field kit, never at the origin of the route.
    const pane = atlas.pane;
    const terminal = route.stations.some(st => st.name === 'なんば');
    const layoutOnly: Atlas = pane
      ? { ...atlas, pane: (parent, local, lamp, balcony) => pane(parent, local, lamp, balcony, true) }
      : atlas;
    approaches = buildOsmTown(ctx, osm, {
      detail: osmDetail, chunks, shadowChunks, kit: (b,r,_s,form,offset,reliefFace,discarded) => {
        const rich = architecture && (offset ?? Infinity)<=43;
        // 商業/工場には既存形状を維持し、本試作の住宅用ベランダ部品を流用しない。
        const residential = rich && form==='a';
        const rearBays=form==='tadaoka-house';
        const detached=form==='h' || rearBays;
        const nearHouse = rich && detached && _s != null;
        const tone = nearHouse ? southernTone(_s) : undefined;
        const skipPanes=discarded && (terminal || discarded==='tadaoka');
        return new Kit(b,r,skipPanes?layoutOnly:atlas,false,rich,residential,reliefFace,depth && rich && detached && (offset??Infinity)<30,
          nearHouse && (inSenshu(_s) || tone !== undefined),rearBays,tone);
      },
      house: (k, w, d) => house(k as Kit, w, d), apartment: (k, w, d) => apartment(k as Kit, w, d),
      mansion: (k, w, d, f) => mansion(k as Kit, w, d, f), shop: (k, w, d) => shop(k as Kit, w, d),
    }, trees).approaches;
  }
  const homes=new Map<number,ReturnType<typeof southFixtures>>();
  const verge=stationVerge(ctx);
  const localVerge = southVerge(route, mobileDisplay() || loadSettings().quality === 'low');
  // 線路境界の金網と上桟。パネルの両端で地表を取り、坂でも支柱の足元を地面に合わせる。
  for (const sd of [-1, 1]) for (let from = S0; from + 6 <= S1; from += 6) {
    const to = from + 6, s = from + 3, lat = fenceLat(sd, s, osm ? 3.8 : valley ? 5.1 : 7.8);
    if (T.structureAt(s, 3) || T.nearStation(s, 5) || T.nearCrossing(s, 5)) continue;
    if (kudoyama && Math.abs(s - (kudoyama.from - 6)) <= 5) continue; // 階段前の歩道
    if (sd > 0 && route.stations.some(st => st.platformOpp && s >= st.platform.from + st.platformOpp - 5 && s <= st.platform.to + st.platformOpp + 5)) continue;
    if (towerNear(sd, from, to) || tramBlocks(route, from, to, lat - .3, lat + .3, 'fence')) continue;
    if ([from, s, to].some(q => onPavement(ctx, track.at(q, lat, 0), .55))) continue;
    if (T.riverNear(s, lat, 3) || !levelAt(s, lat) || [from, s, to].some(q => T.cutDepth(q, lat) > .1)) continue;
    const p = track.trackAt(from), q = track.trackAt(to);
    const x0 = p.x + p.rx * lat, z0 = p.z + p.rz * lat, y0 = T.terrainY(from, lat);
    const x1 = q.x + q.rx * lat, z1 = q.z + q.rz * lat, y1 = T.terrainY(to, lat);
    const dx = x1 - x0, dz = z1 - z0, dy = y1 - y0;
    const yaw = Math.atan2(-dz, dx), tilt = Math.atan2(dy, Math.hypot(dx, dz));
    const len = Math.hypot(dx, dy, dz), x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2;
    const b = chunks.at(s); b.parent = null;
    const useKit=verge && Math.abs(T.terrainY(s,lat)-y)<.035 &&
      verge.place(s,sd,M(x,y,z,yaw,len/6,1,1,0,tilt));
    if(!useKit)b.add('body', P.box, M(x, y + .07, z, yaw, len, .19, .16, 0, tilt), 0x99998e);
    localVerge?.(b, s, sd, x, y, z, yaw, tilt, len);
    b.add('wireMesh', P.plane, M(x, y + .83, z, yaw, len, 1.38, 1, 0, tilt), 0x84928b);
    b.add('body', P.box, M(x, y + 1.54, z, yaw, len, .060, .060, 0, tilt), 0x788880);
    for (const t of [0, .5]) {
      b.add('body', P.box, M(x0 + dx * t, y0 + dy * t + .8, z0 + dz * t, yaw, .070, 1.6, .070), 0x76867e);
    }
  }
  verge?.finish();
  for (const sd of osm ? [] : [-1, 1]) {
    // ---- 線路沿いの道路・電柱・電線・柵 ----
    // 九度山の片面ホームは線路から5m以内。両側の生活道（中心13m）だけ通し、電柱・車は駅前に出さない。
    const roadOk = (s: number, paving = false) => !tunnelNear(s, 30) && !T.low(s) &&
      (!platSide(sd, s, 20) || paving && !!kudoyama && s >= kudoyama.from-20 && s <= kudoyama.to+20) && !loopNear(s, 20) && !thirdNear(sd, s, 20) && !towerNear(sd, s - 6, s + 6) && flatOk(s) && levelAt(s, latOf(sd, 13)) && levelAt(s, latOf(sd, 16.5));
    const dA = 10.5, dB = 15.5, la = latOf(sd, dA), lb = latOf(sd, dB);
    const paved: [number, number][] = [];
    let walkable: [number, number][] = [];
    const flushTraffic = () => {
      if (walkable.length < 2) { walkable = []; return; }
      const points = walkable.map(([q, l]) => {
        const pos = track.at(q, l, 0);
        pos.y = T.terrainY(q, l) + .09; // 舗装と同じ法面・標高で走らせる
        return pos;
      });
      registerPilotRoad(ctx, points, walkable, dB - dA, undefined, true);
      walkable = [];
    };
    for (let s = S0; s < S1; s += 40) {
      const e = Math.min(S1, s + 40);
      if(valley&&s>=1680&&s<1880){flushTraffic();continue;}
      if (![s, s+(e-s)*.25, (s+e)/2, s+(e-s)*.75, e].every(q => roadOk(q,true))) { flushTraffic(); continue; }
      if (T.riverNear((s + e) / 2, (la + lb) / 2, Math.hypot(e - s, lb - la) / 2)) { flushTraffic(); continue; }
      if (tramBlocks(route, s, e, la, lb, true)) { flushTraffic(); continue; }
      const b = chunks.at(s); b.parent = null;

      // 地図データのない山岳線などでは、すでに描いた架空道路の安全な区間だけ動かす。
      const mid = (la + lb) / 2;
      const samples: [number, number][] = [];
      for (let q = s; q < e; q += 8) samples.push([q, mid]);
      samples.push([e, mid]);
      const path = samples.map(([q, l]) => {
        const p = track.at(q, l, 0);
        p.y = T.terrainY(q, l) + .09;
        return p;
      });
      const envelope = paveRoad(b, path, samples, dB - dA, 3, () => 0);
      reserveRoad(ctx, path, envelope);
      if (paved.at(-1)?.[1] === s) paved.at(-1)![1] = e;
      else paved.push([s, e]);
      if (samples.every(([q]) => roadOk(q) && !T.structureAt(q, 6) && !T.nearCrossing(q, 12))) {
        if (walkable.at(-1)?.[0] !== s) flushTraffic();
        walkable.push(...(walkable.length ? samples.slice(1) : samples));
      } else flushTraffic();
    }
    flushTraffic();
    // 電柱（道路の外側）と電線
    let prev: THREE.Vector3[] | null = null, prevS = -1e9;
    for (let s = S0 + (sd < 0 ? 0 : 15); s < S1; s += 32) {
      if ((valley && s>1680 && s<1880) || !roadOk(s) || T.nearCrossing(s, 2) || tramBlocks(route, s - 1, s + 1, latOf(sd, dB + .7) - 1, latOf(sd, dB + .7) + 1)) { prev = null; continue; }
      const lat = latOf(sd, dB + .7), t = track.trackAt(s), g = T.groundY(s);
      const b = chunks.at(s); b.parent = null;
      const p = new THREE.Vector3(t.x + t.rx * lat, g, t.z + t.rz * lat);
      b.add('body', P.cyl6, M(p.x, g + 5.5, p.z, 0, .32, 11, .32), 0x9c9a94);
      for (const [yy, w] of [[10.5, 1.8], [9.6, 1.4]] as const) b.add('body', P.box, M(p.x, g + yy, p.z, -t.phi, w, .12, .12), 0x6a6a6a);
      const hasTr = hash(s, sd) < .3;
      if (hasTr) b.add('body', P.cyl, M(p.x + t.rx * -sd * .45, g + 8.4, p.z + t.rz * -sd * .45, 0, .6, 1.1, .6), 0x8f9496);
      b.add('body', P.box, M(p.x, g + 1.8, p.z, -t.phi, .26, .5, .02), 0xf2f2f2); // 電柱番号札
      // 電線の取り付け点
      const pts = [[-.85, 10.55], [0, 10.55], [.85, 10.55], [-.65, 9.65], [.65, 9.65], [0, 7.2], [0, 6.6]].map(([dx, yy]) =>
        new THREE.Vector3(p.x + t.rx * dx, g + yy, p.z + t.rz * dx));
      if (prev && s - prevS < 40) {
        const arr = wires.get(Math.floor(s / 300)) ?? []; wires.set(Math.floor(s / 300), arr);
        pts.forEach((q, i) => {
          const a = prev![i], sag = i >= 5 ? .55 : .35, N = 6;
          for (let k = 0; k < N; k++) {
            const u0 = k / N, u1 = (k + 1) / N;
            const y0 = a.y + (q.y - a.y) * u0 - sag * 4 * u0 * (1 - u0), y1 = a.y + (q.y - a.y) * u1 - sag * 4 * u1 * (1 - u1);
            arr.push(a.x + (q.x - a.x) * u0, y0, a.z + (q.z - a.z) * u0, a.x + (q.x - a.x) * u1, y1, a.z + (q.z - a.z) * u1);
          }
        });
      }
      prev = pts; prevS = s;
    }
    // ---- 建物列 ----
    const rows = [17.5, 33, 49];
    rows.forEach((d0, ri) => {
      for (let s = S0 + rnd() * 8; s < S1;) {
        if (parkAt(sd, s)) { s += 20; continue; }
        const z = zone(s);
        if (ri === 2 && z !== 'suburb') { s += 20; continue; } // 3列目は郊外のみ
        if (z === 'rural' && ri > 0 && rnd() < .9) { s += 20 + rnd() * 30; continue; }
        if (z === 'rural' && rnd() < .7) { s += 25 + rnd() * 40; continue; }
        // 種別・寸法
        let type: 'house' | 'apt' | 'mansion' | 'shop' | 'conbini' | 'farm', w: number, dep: number;
        const r = rnd();
        if (z === 'city') {
          if (ri === 0) [type, w, dep] = r < .55 ? ['shop', 6 + rnd() * 4, 9 + rnd() * 3] : r < .62 ? ['conbini', 16, 12] : r < .85 ? ['mansion', 16 + rnd() * 10, 11] : ['apt', 13 + rnd() * 5, 8];
          else [type, w, dep] = r < .6 ? ['mansion', 16 + rnd() * 12, 11] : r < .8 ? ['apt', 13 + rnd() * 5, 8] : ['house', 8 + rnd() * 3, 8];
        } else if (z === 'rural') [type, w, dep] = r < .5 ? ['farm', 12 + rnd() * 3, 10] : ['house', 8 + rnd() * 3, 8];
        else [type, w, dep] = r < .8 ? ['house', 7.5 + rnd() * 3.5, 7 + rnd() * 2.5] : r < .95 ? ['apt', 13 + rnd() * 5, 8] : ['conbini', 16, 12];
        const lotW = w + (type === 'conbini' ? 4 : 2.5);
        if (blockedBuilding(s, s + lotW)) { s += 6; continue; }
        if (!lotFree(sd, s, s + lotW, d0)) { s += 6; continue; }
        const sc = s + lotW / 2, setback = type === 'conbini' ? 11 : type === 'shop' ? .6 : 2.2 + rnd() * 1.5;
        const dc = d0 + setback + dep / 2, lat = latOf(sd, dc);
        const k = kitAt(sc, lat, sd);
        const sb = shadowChunks.at(sc); sb.parent = parentAt(sc, lat, sd);
        sb.add('shadow', P.plane, M(0, .025, 0, 0, w + 5, dep + 5, 1, -Math.PI / 2));
        occ.push({ sd, a: s - 2, b: s + lotW + 2, d: d0 + setback + dep + 3 });
        // Keep the original RNG calls for the remaining lots and streets.
        // The limited valley floor around Kudoyama is mostly low-rise.
        const small=kudoyama&&sc>kudoyama.from-425&&sc<kudoyama.to+310&&
          (type==='apt'||type==='mansion')&&koyaHomes(ctx,sc,k.b.parent!,w,dep);
        const parcel=small?new Kit(new GeoBatch(),rnd,atlas):k;
        let fitted=false;
        if(valley && ri===0 && type==='house'){
          const group=Math.floor(sc/180);
          if(!homes.has(group))homes.set(group,southFixtures(ctx,ctx.scene));
          const kit=homes.get(group)!;
          const parent=parentAt(sc,lat,sd);
          fitted=kit.home((Math.floor(sc)%3) as 0|1|2,parent,w,dep);
          if(fitted){
            const p=track.at(sc,latOf(sd,d0+setback/2),0);
            kit.yard(hash(Math.floor(sc),sd)>.5,p.x,p.y,p.z,-track.trackAt(sc).phi+sd*Math.PI/2,lotW-.25,setback);
          }
        }
        if(!fitted)switch (type) {
          case 'house': house(k, w, dep); break;
          case 'apt': apartment(parcel, w, dep); break;
          case 'mansion': mansion(parcel, w, dep, ri === 0 ? 4 + Math.floor(rnd() * 3) : 5 + Math.floor(rnd() * 5)); break;
          case 'shop': shop(k, w, dep); break;
          case 'conbini': conbini(k, w, dep); break;
          case 'farm': farmhouse(k, w, dep); break;
        }
        // ブロック塀・生垣（正面の敷地境界）
        if (!fitted && (type === 'house' || type === 'apt' || type === 'farm')) {
          const zfl = -(setback + dep / 2) + .15, gate = (rnd() - .5) * (lotW - 3);
          const hedge = rnd() < .3, hgt = hedge ? 1.2 : .9 + rnd() * .5, col = hedge ? 0x3f6a3a : k.pick([0xa9a69c, 0xb4b0a6, 0x9c998f]);
          // 地図のない区間では実際に生成した道路・正面の塀・門を結ぶ。山腹や農地はそのまま。
          if (!ri && !MT && z !== 'rural' && paved.some(([a, b]) => a <= s && b >= s + lotW)) {
            const depth = setback + d0 - dB;
            k.b.add('body', P.plane, M(0, .017, -dep / 2 - setback / 2, 0, lotW, setback + .4, 1, -Math.PI / 2), hedge ? 0x788769 : 0x918d83);
            k.b.add('body', P.plane, M(gate, .042, -dep / 2 - depth / 2, 0, 1.4, depth, 1, -Math.PI / 2), 0xb6b1a5);
          }
          const segs: [number, number][] = [[-lotW / 2, gate - .8], [gate + .8, lotW / 2]];
          for (const [a, b2] of segs) if (b2 - a > .3) {
            k.box((a + b2) / 2, hgt / 2, zfl, b2 - a, hgt, .15, col);
            if (!hedge) k.box((a + b2) / 2, hgt + .03, zfl, b2 - a, .06, .2, 0x8a877e);
          }
          if (rnd() < .08 && ri === 0) k.vend(lotW / 2 - .8, zfl - .5, 0);
          // 庭木
          if (rnd() < .55) trees.push({ s: sc + (rnd() - .5) * lotW * .7, lat: latOf(sd, d0 + setback * .5), y: T.groundY(sc), k: .55 + rnd() * .4, small: true });
        }
        s += lotW + (z === 'city' ? .5 + rnd() * 2 : 1 + rnd() * 6);
      }
    });

    // ---- 田畑・竹林・遠景の木（郊外の3列目以遠、田園は1列目から） ----
    const FW = 18, FS = 24;
    for (let s = S0; s < S1; s += FS) {
      const z = zone(s + FS / 2);
      if (z === 'city' || tunnelNear(s, 60)) continue;
      if (coastal && sd !== parkSide) continue; // 公園の東側は上の住宅列を使う。
      const dStart = coastal ? 17.5 : z === 'rural' ? 17.5 : 66;
      for (let d = dStart; d < 330; d += FW) {
        const sc = s + FS / 2;
        if (!lotFree(sd, s, s + FS, d) || T.low(sc)) continue;
        // 建物がある所は避ける
        if (d < 72 && occ.some(o => o.sd === sd && o.d > d && o.a < s + FS && o.b > s)) continue;
        const lat = latOf(sd, d + FW / 2), h = hash(Math.floor(sc / FS), Math.floor(d / FW) + sd * 100);
        const b = chunks.at(sc); b.parent = parentAt(sc, lat, sd);
        if (coastal) coastalParkTile(b, rnd, FW, FS, Math.floor(d / FW) % 5 === 1, h < .56);
        else if (h < .04) bamboo(b, rnd, 7 + rnd() * 4);
        else if (h < .07) { farmhouse(new Kit(b, rnd, atlas), 12, 10); ptree(sc + 8, latOf(sd, d + 2), T.groundY(sc), 1 + rnd() * .4, false); }
        else if (h < .1) for (let i = 0; i < 4; i++) ptree(sc + (rnd() - .5) * FS, latOf(sd, d + rnd() * FW), T.groundY(sc), .9 + rnd() * .6);
        else if(valley){
          const crop=field(b,rnd,FS,FW,true);
          // Short headlands by the railway. Vary row direction by plot.
          if(crop&&d<54&&h>.42){
            const along=h>.72;
            for(let i=-5;i<=5;i++)b.add('grass-look',P.box,
              M(along?0:i*1.92,.118,along?i*1.4:0,0,along?21:.63,.092,along?.58:15),
              i%2?0x84934e:0x758849);
          }
        }else field(b, rnd, FW, FS);
      }
    }
  }

  // トンネル上の山林（山岳線は mountain-scenery.ts）
  for (const st of MT ? [] : route.structures ?? []) {
    if (st.kind !== 'tunnel') continue;
    for (let s = st.from - 40; s < st.to + 40; s += 7) for (const sd of [-1, 1]) for (let d = 9; d < 150; d += 9 + rnd() * 8) {
      if (rnd() < .3) continue;
      const lat = latOf(sd, d + rnd() * 4), ss = s + (rnd() - .5) * 6;
      if (ss > st.from - 4 && ss < st.to + 4 && Math.abs(lat - 2) < 9) continue;
      if ((ss < st.from || ss > st.to) && Math.abs(lat - 2) < 12) continue;
      ptree(ss, lat, T.terrainY(ss, lat) - .3, 1 + rnd() * .5, rnd() < .7);
    }
  }
  // 川沿いの木・竹
  for (const st of MT ? [] : route.structures ?? []) {
    if (st.kind !== 'bridge') continue;
    for (const sd of [-1, 1]) for (let i = 0; i < 26; i++) {
      const s = st.from + rnd() * (st.to - st.from);
      if (T.low(s, 2.2)) continue;
      const lat = latOf(sd, 12 + rnd() * 150), k = .8 + rnd() * .6;
      if (T.riverNear(s, lat, 3)) continue; // 川の溝・水面（橋の下の溝、OSM の水面）の中は植えない
      ptree(s, lat, T.terrainY(s, lat), k, false);
    }
  }

  // 山岳線の山林・谷川・構造物まわり・山の集落
  for(const kit of homes.values())kit.build();
  if (MT) buildMountainScenery(ctx, MT, approaches, { chunks, trees, kit: (b, r) => new Kit(b, r, atlas), house, farmhouse });
  const group = new THREE.Group(); group.name = 'town'; scene.add(group);
  // 遠方のチャンクは距離で非表示（家屋は 1.6km 先でほぼ点、電線は 900m 先で見えない）
  if(route.airportBridge||minatoFrame(route)||midRange(ctx)){
    // One continuous, metre-based texture across chunk boundaries. Keep
    // the original parcel colour, triangulation, grade and parking spaces.
    const map=groundFinish();
    const m=new THREE.MeshLambertMaterial({name:'parcel-finish',vertexColors:true,map});
    mats['minato-lot']=m;
    mats['minato-soil']=m;
  }
  for (const g of chunks.build(mats, group)) {
    for(const child of g.children)if(child instanceof THREE.Mesh&&child.material===mats['minato-lot'])
      applyGroundUv(child.geometry);
    cullByDistance(ctx, g, 1600);
  }
  // OSM の近景の建物（窓・ベランダ・看板つき）は 550m まで
  for (const g of osmDetail.build(mats, group)) cullByDistance(ctx, g, 550);
  for (const g of shadowChunks.build({ shadow: shadowMat }, group)) {
    g.traverse(o => { o.userData.noShadow = true; });
    cullByDistance(ctx, g, 350);
  }
  const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2a2a });
  for (const arr of wires.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const l = new THREE.LineSegments(g, wireMat); l.userData.noShadow = true; group.add(l);
    cullByDistance(ctx, l, 900);
  }

  // 夜: 窓・看板・自販機を点灯
  const day = new THREE.Color(0x3a434c), night = new THREE.Color(0xffffff);
  const bounce=addSenshuBounce(group);
  onLight(ctx, (f,tunnel) => {
    bounce(f,tunnel);
    (mats.lit as THREE.MeshBasicMaterial).color.copy(day).lerp(night, f);
    (mats.sign as THREE.MeshLambertMaterial).emissiveIntensity = .05 + f * .85;
  });
  return { trees, approaches };
}
