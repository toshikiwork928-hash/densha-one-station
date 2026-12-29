import { putHeadSignArt } from './headsign-art';
// 車両モデルの共通部品: 車体断面の押し出し（端部の丸み付き）、塗装キャンバス、行先LED、台車・床下・パンタグラフ
// 座標: 原点 = 車両中心のレール面、前 = -Z、右 = +X
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FONT } from '../../core/config';
import { basePart, GeoBatch, M, P } from '../batch';

export type V2 = [number, number];
export type CarKind = 'head' | 'mid' | 'pan';

/** 車体下端 */
export const Y0 = 1.05;

let envTex: THREE.Texture | null = null;
export function envMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (!envTex) {
    const pm = new THREE.PMREMGenerator(renderer);
    envTex = pm.fromScene(new RoomEnvironment(), .04).texture;
    pm.dispose();
  }
  return envTex;
}

export function cv(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

export function canvasTexture(c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

export interface PassengerDoor { u: number; v: number; motion?: { bounds: [number,number,number,number]; style: number } }
export interface SheetMaps { map: THREE.Texture; emissive: THREE.Texture; rm: THREE.Texture; passengerDoors?: readonly PassengerDoor[] }

/** 塗装シート: 色・発光マスク・粗さ金属度（G=粗さ, B=金属度）を同時に塗る。座標は (u[m], y[m]) */
export class Sheet {
  readonly c: CanvasRenderingContext2D; readonly e: CanvasRenderingContext2D; readonly r: CanvasRenderingContext2D;
  private boarding: PassengerDoor[] = [];
  private cc: HTMLCanvasElement; private ec: HTMLCanvasElement; private rc: HTMLCanvasElement;
  constructor(readonly W: number, readonly H: number, readonly X: (u: number) => number, readonly Y: (y: number) => number) {
    [this.cc, this.c] = cv(W, H); [this.ec, this.e] = cv(W, H); [this.rc, this.r] = cv(W, H);
    this.e.fillStyle = '#000'; this.e.fillRect(0, 0, W, H);
  }
  private rm(rough: number, metal: number) { return `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`; }
  /** 全面の地塗り（色はグラデーション可） */
  base(fill: string | CanvasGradient, rough: number, metal: number) {
    this.c.fillStyle = fill; this.c.fillRect(0, 0, this.W, this.H);
    this.r.fillStyle = this.rm(rough, metal); this.r.fillRect(0, 0, this.W, this.H);
  }
  private path(g: CanvasRenderingContext2D, pts: V2[]) {
    g.beginPath(); pts.forEach(([u, y], i) => i ? g.lineTo(this.X(u), this.Y(y)) : g.moveTo(this.X(u), this.Y(y))); g.closePath();
  }
  poly(pts: V2[], col: string, rough?: number, metal?: number) {
    this.c.fillStyle = col; this.path(this.c, pts); this.c.fill();
    if (rough != null) { this.r.fillStyle = this.rm(rough, metal ?? 0); this.path(this.r, pts); this.r.fill(); }
  }
  rect(u0: number, u1: number, y0: number, y1: number, col: string | CanvasGradient, rough?: number, metal?: number, rad = 0) {
    const x0 = Math.min(this.X(u0), this.X(u1)), x1 = Math.max(this.X(u0), this.X(u1));
    const ya = this.Y(y1), yb = this.Y(y0);
    const draw = (g: CanvasRenderingContext2D) => {
      g.beginPath();
      if (rad > 0) g.roundRect(x0, ya, x1 - x0, yb - ya, rad * (this.H / 3)); else g.rect(x0, ya, x1 - x0, yb - ya);
      g.fill();
    };
    this.c.fillStyle = col; draw(this.c);
    if (rough != null) { this.r.fillStyle = this.rm(rough, metal ?? 0); draw(this.r); }
    return draw;
  }
  /** 窓ガラス（枠つき・発光マスク付き） */
  glass(u0: number, u1: number, y0: number, y1: number, frame = '#4c5258', rad = .05, tint: [string, string] = ['#3b4a58', '#1b232c'], reflection = true) {
    if (frame) this.rect(u0 - .045 * Math.sign(u1 - u0), u1 + .045 * Math.sign(u1 - u0), y0 - .045, y1 + .045, frame, .5, 0, rad + .02);
    const gg = this.c.createLinearGradient(0, this.Y(y1), 0, this.Y(y0)); gg.addColorStop(0, tint[0]); gg.addColorStop(1, tint[1]);
    const draw = this.rect(u0, u1, y0, y1, gg as unknown as string, reflection ? .06 : .56, reflection ? .2 : .04, rad);
    if (reflection && rad > 0 && y1 - y0 < 1.9) {
      const x0 = Math.min(this.X(u0), this.X(u1)), x1 = Math.max(this.X(u0), this.X(u1));
      const top = this.Y(y1), bottom = this.Y(y0), h = bottom - top;
      const g = this.c;
      g.save(); g.clip();
      // 窓枠の内側だけに、上空の淡い映り込みと下部の車内の陰を重ねる。
      const reflection = g.createLinearGradient(x0, top, x1, bottom);
      reflection.addColorStop(0, 'rgba(156,183,193,.30)');
      reflection.addColorStop(.56, 'rgba(148,171,175,.17)');
      reflection.addColorStop(.58, 'rgba(86,114,117,.06)');
      reflection.addColorStop(1, 'rgba(45,57,54,.05)');
      g.fillStyle = reflection; g.fillRect(x0, top, x1 - x0, h);
      g.fillStyle = 'rgba(21,27,27,.18)'; g.fillRect(x0, bottom - .12 * h, x1 - x0, .12 * h);
      g.restore();
    }
    this.e.fillStyle = '#fff'; draw(this.e);
  }
  /** 運転台のガラスは低反射とし、窓枠の内側を控えめな濃淡で描く。 */
  cabGlass(u0: number, u1: number, y0: number, y1: number, frame = '#4c5258', rad = .05,
    tint: [string, string] = ['#354047', '#272e32']) {
    this.glass(u0, u1, y0, y1, frame, rad, tint, false);
  }
  /** 発光マスクだけを矩形で塗り直す（色は変えない）。fill は CSS 色または emitGrad の戻り値 */
  emit(u0: number, u1: number, y0: number, y1: number, fill: string | CanvasGradient) {
    const x0 = Math.min(this.X(u0), this.X(u1)), x1 = Math.max(this.X(u0), this.X(u1));
    this.e.fillStyle = fill; this.e.fillRect(x0, this.Y(y1), x1 - x0, this.Y(y0) - this.Y(y1));
  }
  /** 発光マスク用の縦グラデーション（y1 側 = 上端の色） */
  emitGrad(y0: number, y1: number, top: string, bottom: string): CanvasGradient {
    const g = this.e.createLinearGradient(0, this.Y(y1), 0, this.Y(y0)); g.addColorStop(0, top); g.addColorStop(1, bottom); return g;
  }
  /** 楕円窓 */
  oval(u: number, y: number, ru: number, ry: number, frame: string) {
    const ell = (g: CanvasRenderingContext2D, k: number) => {
      g.beginPath(); g.ellipse(this.X(u), this.Y(y), Math.abs(this.X(u + ru) - this.X(u)) + k, Math.abs(this.Y(y + ry) - this.Y(y)) + k, 0, 0, Math.PI * 2); g.fill();
    };
    this.c.fillStyle = frame; ell(this.c, 4); this.r.fillStyle = this.rm(.25, .6); ell(this.r, 4);
    const gg = this.c.createLinearGradient(0, this.Y(y + ry), 0, this.Y(y - ry)); gg.addColorStop(0, '#36435a'); gg.addColorStop(1, '#141a26');
    this.c.fillStyle = gg; ell(this.c, 0); this.r.fillStyle = this.rm(.06, .2); ell(this.r, 0);
    this.e.fillStyle = '#fff'; ell(this.e, 0);
  }
  line(u0: number, y0: number, u1: number, y1: number, col: string, px = 2) {
    const g = this.c; g.strokeStyle = col; g.lineWidth = px; g.beginPath(); g.moveTo(this.X(u0), this.Y(y0)); g.lineTo(this.X(u1), this.Y(y1)); g.stroke();
  }
  text(s: string, u: number, y: number, sizeM: number, col: string, weight = 700) {
    const g = this.c; g.fillStyle = col; g.font = `${weight} ${Math.round(sizeM * Math.abs(this.Y(0) - this.Y(1)))}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, this.X(u), this.Y(y));
  }
  /** 実際に描いた開口の中心。乗務員扉や閉扉には付けない。 */
  passengerDoor(z: number, sill: number, width?: number, top?: number, style = 0, leafCenter = z) {
    const v = 1 - this.Y(sill) / this.H;
    this.boarding.push({ u: this.X(z) / this.W, v,
      ...(width != null && top != null ? { motion: { bounds: [this.X(leafCenter-width/2)/this.W,
        this.X(leafCenter+width/2)/this.W,v,1-this.Y(top)/this.H], style } } : {}) });
  }
  textures(): SheetMaps { return { map: canvasTexture(this.cc, true), emissive: canvasTexture(this.ec, true), rm: canvasTexture(this.rc, false), passengerDoors: this.boarding.length ? this.boarding : undefined }; }
}

/** 側面用シート（u = z。左右の側面で共用するので文字は描かない） */
export function sideSheet(Lb: number, ytop: number, W = 2048, H = 256): Sheet {
  return new Sheet(W, H, z => (z + Lb / 2) / Lb * W, y => (ytop - y) / (ytop - Y0) * H);
}
/** 客用扉（閉 / 開）を側面シートに描く。開 = 暗い車内（夜は点灯）と引き込まれた扉の縁 */
export function paintDoor(s: ReturnType<typeof sideSheet>, zc: number, w: number, y1: number, win: V2, col: string | CanvasGradient, open: boolean, dbl: boolean, metal = .7, rough = .4, motionStyle = 0) {
  s.rect(zc - w / 2 - .03, zc + w / 2 + .03, 1.13, y1 + .03, '#868c93', .5, .3);
  if (open && dbl) {
    s.passengerDoor(zc, 1.16, w, y1, motionStyle);
    s.glass(zc - w / 2, zc + w / 2, 1.16, y1, '', 0, ['#4a463e', '#23262b']);
    s.rect(zc - w / 2, zc + w / 2, 1.16, 1.3, '#5b5f66', .6, .1);
    s.rect(zc - w / 2, zc + w / 2, y1 - .07, y1, '#d9d6c8', .5, 0);
    for (const sg of [-1, 1]) s.rect(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, y1, col, rough, metal);
    s.emit(zc - w / 2, zc + w / 2, 1.16, y1, s.emitGrad(1.3, y1, '#ffffff', '#6a5e48'));
    s.emit(zc - w / 2, zc + w / 2, 1.16, 1.3, '#000');
    for (const sg of [-1, 1]) s.emit(zc + sg * (w / 2 - .06) - .06, zc + sg * (w / 2 - .06) + .06, 1.16, y1, '#000');
    return;
  }
  s.rect(zc - w / 2, zc + w / 2, 1.16, y1, col, rough, metal);
  if (dbl) {
    s.rect(zc - .012, zc + .012, 1.16, y1, '#5e646b');
    for (const sg of [-1, 1]) s.glass(zc + sg * w / 4 - .2, zc + sg * w / 4 + .2, win[0], win[1], '#5a6067', .06);
  } else s.glass(zc - .19, zc + .19, win[0], win[1], '#5a6067', .03);
}

/** 前面用シート（u = x。正面から見て左 = +X をキャンバス左に） */
export function faceSheet(hw: number, ytop: number, W = 512, H = 512): Sheet {
  return new Sheet(W, H, x => (hw - x) / (2 * hw) * W, y => (ytop - y) / (ytop - Y0) * H);
}

/**
 * 側帯（前面の帯 → 乗務員扉の後ろで斜めに立ち上がり → 幕板の帯）。
 * lo = 前端での [下, 上]、hi = 後方での [下, 上]、zs = 立ち上がり開始位置、k = 斜線の傾き [z/y]
 */
export function sweepBand(s: Sheet, Lb: number, lo: V2, hi: V2, zs: number, k: number, col: string, rough: number, metal: number, dz = 0) {
  const hz = Lb / 2;
  s.poly([
    [-hz - .1, lo[0]], [zs, lo[0]], [zs + k * (hi[0] - lo[0]), hi[0]], [hz + .1, hi[0]],
    [hz + .1, hi[1]], [zs + dz + k * (hi[1] - lo[1]), hi[1]], [zs + dz, lo[1]], [-hz - .1, lo[1]],
  ], col, rough, metal);
}

/** 押し出しの断面位置。inset = 端部の丸めによる縮み、clip = 上端の頭打ち関数 */
export interface Ring { z: number; inset: number; clip?: (x: number, y: number) => number }

/** 端部の丸み用リング列（zEnd = 端面、dir = 内側へ向かう符号） */
export function roundRings(zEnd: number, r: number, dir: 1 | -1, n = 5): Ring[] {
  if (r <= 0) return [{ z: zEnd, inset: 0 }];
  const out: Ring[] = [];
  for (let i = n; i >= 0; i--) { const a = Math.PI / 2 * (i / n); out.push({ z: zEnd + dir * (r - r * Math.sin(a)), inset: r - r * Math.cos(a) }); }
  return out; // 端面 → 内側
}

/** 片側断面（右半分: 下端 → 屋根中心）を全周断面に */
export function fullSection(half: V2[]): V2[] {
  const left = half.slice(0, -1).reverse().map(([x, y]) => [-x, y] as V2);
  return [...half, ...left];
}

function ringPoint(p: V2, rg: Ring, ytop: number, roofDrop = 1): V2 {
  const [x, y] = p, w = Math.min(1, Math.max(0, (y - (ytop - 1)) / 1));
  const xi = Math.sign(x) * Math.max(0, Math.abs(x) - rg.inset);
  let yi = y - rg.inset * w * roofDrop;
  if (rg.clip) yi = Math.min(yi, rg.clip(xi, yi));
  return [xi, yi];
}

/** 車体外板（インデックス付き・滑らかな法線）。uv: u = z、v = y（側面シートに対応） */
export function shellGeo(half: V2[], rings: Ring[], ytop: number, Lb: number, roofDrop = 1): THREE.BufferGeometry {
  const sec = fullSection(half), n = sec.length;
  const rs = [...rings].sort((a, b) => a.z - b.z);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const rg of rs) for (const p of sec) {
    const [x, y] = ringPoint(p, rg, ytop, roofDrop);
    pos.push(x, y, rg.z); uv.push((rg.z + Lb / 2) / Lb, (y - Y0) / (ytop - Y0));
  }
  // 外板は +X 側（右半分）と -X 側（左半分）を別グループにする（ドアを開ける側だけ材質を替えるため。group 0 = +X、1 = -X）
  const idxL: number[] = [], m = half.length;
  for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    // 外向き: 断面は +X 下端から反時計回り（正面 -Z から見て）
    (i < m - 1 ? idx : idxL).push(a, b, d, a, d, c);
  }
  const nR = idx.length;
  idx.push(...idxL);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.addGroup(0, nR, 0); g.addGroup(nR, idx.length - nR, 1);
  return g;
}

/** 丸めた外板の最前列と同じ座標から、前面シートを張る曲面格子を作る。 */
export function curvedCab(half: V2[], radius: number, top: number, hw: number, zAt: (x: number, y: number) => number, roofDrop = 1) {
  const rim = half.map(p => ringPoint(p, {z: 0, inset: radius}, top, roofDrop));
  const rows: V2[] = [rim[0]];
  for (let i = 1; i < rim.length; i++) {
    const [x0, y0] = rim[i - 1], [x1, y1] = rim[i];
    const steps = Math.max(1, Math.ceil((y1 - y0) / .12));
    for (let j = 1; j <= steps; j++) rows.push([x0 + (x1 - x0) * j / steps, y0 + (y1 - y0) * j / steps]);
  }
  const n = 32, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const [w, y] of rows) for (let i = 0; i <= n; i++) {
    const x = w * (2 * i / n - 1); pos.push(x, y, zAt(x, y));
    uv.push((hw - x) / (2 * hw), (y - Y0) / (top - Y0));
  }
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
    const a = (j - 1) * (n + 1) + i, c = a + n + 1;
    idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** 端面（扇形）。facing = -1 で -Z 向き。uv は前面シート座標（正面左 = +X） */
export function capGeo(half: V2[], rg: Ring, ytop: number, hw: number, facing: -1 | 1): THREE.BufferGeometry {
  const sec = fullSection(half).map(p => ringPoint(p, rg, ytop));
  const cx = 0, cy = (Y0 + ytop) / 2;
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], col: number[] = [];
  const U = (x: number) => (hw - x) / (2 * hw), V = (y: number) => (y - Y0) / (ytop - Y0);
  const pts: V2[] = [...sec, sec[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const A: V2 = [cx, cy], B = pts[i], C = pts[i + 1];
    const tri = facing < 0 ? [A, C, B] : [A, B, C];
    for (const [x, y] of tri) { pos.push(x, y, rg.z); uv.push(U(x), V(y)); nrm.push(0, 0, facing); col.push(1, 1, 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** 種別幕の配色。行先部分は黒地に白文字。 */
function serviceColors(label: string): { background: string; text: string; underline?: string } {
  if (label === '回送') return { background: '#fff', text: '#ed2913' };
  if (label === '空港急行') return { background: '#0b0b0b', text: '#fff', underline: '#ed2913' };
  if (/ラピート/.test(label)) return { background: '#243caf', text: '#fff' };
  if (/サザン|特急/.test(label)) return { background: '#e60018', text: '#fff' };
  if (/準急/.test(label)) return { background: '#174fa6', text: '#fff' };
  if (/急行|快速/.test(label)) return { background: '#ed2913', text: '#fff' };
  return { background: '#0b0b0b', text: '#fff' };
}

export function paintService(g: CanvasRenderingContext2D, label: string, w: number, h: number) {
  const col = serviceColors(label);
  const shown = /ラピート/.test(label) ? 'ラピート' : label === '特急サザン' ? 'サザン' : label;
  g.fillStyle = col.background; g.fillRect(0, 0, w, h);
  if (col.underline) { g.fillStyle = col.underline; g.fillRect(0, h * .86, w, h * .14); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = col.text; g.font = `800 ${Math.round(h * .72)}px ${FONT}`;
  g.fillText(shown, w / 2, h * (col.underline ? .44 : .52), w * .90);
}

/** 行先表示（LED風）: 種別 + 行先 */
export function ledTexture(label: string, dest: string, typeFraction = .47, rollsign = false): THREE.CanvasTexture {
  const [k, g] = cv(512, 128);
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 512, 128);
  const typeWidth = Math.round(512 * typeFraction), destWidth = 512 - typeWidth;
  paintService(g, label, typeWidth, 128);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.font = `700 92px ${FONT}`; g.fillText(dest, typeWidth + destWidth / 2, 66, destWidth - 20);
  if (!rollsign) {
    g.fillStyle = 'rgba(0,0,0,.45)';
    for (let x = 0; x < 512; x += 4) g.fillRect(x, 0, 1, 128);
    for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 512, 1);
  }
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 種別だけを表示する表示器（8300系の前面左） */
export function ledTypeTexture(label: string): THREE.CanvasTexture {
  const [k, g] = cv(256, 64);
  if (label === '空港急行') {
    // 8300系前面は和文と英字を併記する。空港は左上に小さく、
    // 下段の橙帯は線だけでなく Airport Exp. を入れる。
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 256, 64);
    putHeadSignArt(g, '1000-airport', 29, 4, 198, 56);
  } else paintService(g, label, 256, 64);
  g.fillStyle = 'rgba(0,0,0,.45)';
  for (let x = 0; x < 256; x += 4) g.fillRect(x, 0, 1, 64);
  for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 256, 1);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 行先だけを表示する表示器（8300系の前面右） */
export function ledDestTexture(dest: string): THREE.CanvasTexture {
  const [k, g] = cv(256, 64);
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 256, 64);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f4f0'; g.font = `700 46px ${FONT}`; g.fillText(dest, 128, 34, 220);
  g.fillStyle = 'rgba(0,0,0,.45)';
  for (let x = 0; x < 256; x += 4) g.fillRect(x, 0, 1, 64);
  for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 256, 1);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 発光グロー用の放射グラデーション */
let glowTex: THREE.Texture | null = null;
export function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const [k, g] = cv(128, 128);
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.15, 'rgba(255,255,255,.8)'); r.addColorStop(.4, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(k); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** 1両分の部品（材質別ジオメトリ） */
export interface CarParts {
  /** 側面シート材質（外板） */
  shell: THREE.BufferGeometry;
  /** 前面シート材質（先頭車の前面） */
  face?: THREE.BufferGeometry;
  /** 頂点色の塗装材質（屋根上・床下・前面の立体部品など） */
  paint: THREE.BufferGeometry;
  /** ガラス（光沢） */
  glass?: THREE.BufferGeometry;
  /** 行先 LED 面（8300系は左 = 種別） */
  led?: THREE.BufferGeometry;
  /** 行先 LED 面の右側（8300系: 行先） */
  led2?: THREE.BufferGeometry;
  head?: THREE.BufferGeometry;
  tail?: THREE.BufferGeometry;
  /** 標識灯（列車識別灯）のレンズ。l = 前から見て左（+X）、r = 右。先頭は普通 = 左のみ点灯・優等 = 両方、最後尾は両方赤、連結部は消灯（makeCar） */
  marks?: { l: THREE.BufferGeometry; r: THREE.BufferGeometry };
  /** 前照灯グローの位置 */
  glows: THREE.Vector3[];
}

type Add = (x: number, y: number, z: number, w: number, h: number, d: number, col: number | string, rx?: number, ry?: number, rz?: number) => void;
export function adder(b: GeoBatch, key = 'paint'): Add {
  return (x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) => b.add(key, P.box, M(x, y, z, ry, w, h, d, rx, rz), col);
}

/** Body support is modelled separately from the running gear. These are
 * lightweight exterior silhouettes, not a simulation of suspension travel. */
type TruckSupport = 'suspended' | 'minden-anchors' | 'rubber-direct' | 'direct' | 'bolsterless' | 'jr-bolsterless' | 'rapit';

const hanging7100 = basePart(new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(-.19,.995),new THREE.Vector2(.18,.995),
  new THREE.Vector2(.11,.72),new THREE.Vector2(.035,.47),
  new THREE.Vector2(-.055,.47),new THREE.Vector2(-.15,.75),
]), {depth:.095,bevelEnabled:false}).translate(0,0,-.0475).rotateY(Math.PI*.5));

export function addTruckBodySupport(b:GeoBatch,z:number,frontFrame:number,style:TruckSupport,frame:number) {
  // Existing transverse truck beam ends at .79 m; body sill starts at .94 m.
  // In the streamlined leading Rapi:t, the shortened floor starts behind
  // the pivot. Extend only the hidden longitudinal mount back to that sill.
  if(z-.35<frontFrame&&style==='rapit'){
    const start=z-.4,end=frontFrame+.24;
    b.add('paint',P.box,M(0,1.00,(start+end)/2,0,.78,.12,end-start),frame);
    for(const x of [-.72,.72])
      b.add('paint',P.box,M(x,1.00,(start+end)/2,0,.25,.12,end-start),frame);
    b.add('paint',P.box,M(0,1.00,z,0,1.72,.12,.58),frame);
  }
  if(style==='suspended'){
    // User side photo (7100): paired tapered gray hanging brackets.
    b.add('paint',P.cyl,M(0,.866,z,0,.72,.19,.72),0x414441);
    b.add('paint',P.cyl,M(0,.966,z,0,.84,.07,.84),0x565955);
    for(const sign of [-1,1]){
      b.add('paint',P.box,M(sign*.89,.973,z,0,.25,.13,.96),0x51544f);
      for(const dz of [-.32,.32]){
        b.add('paint',hanging7100,M(sign*.95,0,z+dz,dz<0?0:Math.PI),0x555851);
        b.add('paint',P.cyl,M(sign*1.007,.965,z+dz,0,.068,.026,.068,0,Math.PI/2),0x696c65);
      }
      b.add('paint',P.box,M(sign*.92,.49,z,0,.13,.09,.90),0x4b4e49);
    }
    return;
  }
  // Direct mount S-Minden / resilient-rubber designs retain a compact
  // transverse pin rather than the older hanging anchors. Bolsterless
  // vehicles use a narrower traction pivot and paired broad air bellows.
  const direct=style==='direct'||style==='minden-anchors'||style==='rubber-direct',jr=style==='jr-bolsterless';
  const pivot=direct?.46:jr?.23:.29;
  b.add('paint',P.cyl,M(0,.861,z,0,pivot,.188,pivot),0x414540);
  b.add('paint',P.cyl,M(0,.952,z,0,pivot+.14,.075,pivot+.14),0x50534f);
  for(const sign of [-1,1]){
    const x=sign*(direct?.83:jr?.85:.87),diam=direct?.43:jr?.52:.48;
    b.add('paint',P.cyl,M(x,.793,z,0,diam+.07,.055,diam+.07),0x535651);
    // Three modestly stepped rings between metal seats indicate the
    // flexible rubber bellows, not a filled flat slab across the truck.
    b.add('paint',P.cyl,M(x,.861,z,0,diam-.025,.12,diam-.025),0x292b2a);
    for(const y of [.816,.862,.908])
      b.add('paint',P.cyl,M(x,y,z,0,diam,.038,diam),0x343734);
    b.add('paint',P.cyl,M(x,.947,z,0,diam+.07,.060,diam+.07),0x585b56);
    // Upper seat makes positive overlap with the underside of the sill.
    b.add('paint',P.box,M(x,.98,z,0,diam+.07,.055,diam+.10),frame);
    if(style==='minden-anchors') {
      // FS528 close-up: narrow tapered plates flank the air seat. The
      // older FS379 family also uses visible bolster anchors.
      for(const dz of [-.32,.32]) b.add('paint',hanging7100,M(sign*.97,.07,z+dz,dz<0?0:Math.PI,1,.89,1),0x555851);
    } else if(style==='rubber-direct') {
      // FS541B shows one broad tapered stop beside the central air seat.
      b.add('paint',hanging7100,M(sign*.97,.07,z+.28,Math.PI,1,.89,1),0x555851);
    } else if(direct) b.add('paint',P.box,M(sign*.95,.86,z+.19,0,.08,.21,.12),0x565951);
  }
}

export function addUnderfloor(b: GeoBatch, Lb: number, kind: CarKind, o: { frame: number; equip: number; bogie: number; frontCut?: number; equipmentDetail?: boolean; support: TruckSupport }) {
  const hz = Lb / 2, add = adder(b), cut = o.frontCut ?? 0;
  add(0, Y0 - .05, cut / 2, 2.6, .12, Lb - cut, o.frame);
  const boxes: V2[] = kind === 'pan' ? [[-3.3, 3.4], [.8, 2.2], [3.6, 1.6]] : kind === 'head' ? [[-2.6, 2.2], [1.2, 3.0]] : [[-3.2, 1.8], [-.4, 2.6], [3.2, 2.2]];
  for (const [z, l] of boxes) add(0, .82, z, 2.2, .42, l, o.equip);
  if (o.equipmentDetail) {
    // 機器箱の扉、通風口、取付脚を台車の間に置く。
    for (const side of [-1, 1]) {
      const x = side * 1.115;
      for (const [z, length] of boxes) {
        for (let dz = -.5 * length + .25; dz < .5 * length; dz += .52) {
          add(x, .78, z + dz, .04, .39, .47, 0x575554);
          add(x + side * .028, .88, z + dz, .024, .055, .16, 0x74716b);
        }
      }
      for (const z of [-.67, -.47, -.27, -.07]) add(x, .80, z, .06, .31, .075, 0x696961);
      for (const z of [-hz + Math.max(1.30, cut + .50), hz - 1.30]) {
        add(side * 1.22, .80, z - .22, .04, .44, .035, 0x63686a);
        add(side * 1.22, .80, z + .22, .04, .44, .035, 0x63686a);
        add(side * 1.22, .59, z, .08, .035, .48, 0x7e8180);
      }
    }
  }
  const bz = hz - 2.6;
  for (const z of [-bz, bz]) {
    addTruckBodySupport(b,z,-hz+cut,o.support,o.frame);
    add(0, .66, z, 1.9, .26, 1.0, o.bogie);
    for (const sx of [-1, 1]) {
      add(sx * .82, .52, z, .16, .32, 2.6, o.bogie);
      for (const dz of [-1.05, 1.05]) {
        b.add('paint', P.cyl, M(sx * .6, .43, z + dz, 0, .86, .12, .86, 0, Math.PI / 2), 0x3c3f44);
        add(sx * .9, .43, z + dz, .1, .2, .3, 0x34383a);
        b.add('paint', P.cyl, M(sx * .97, .43, z + dz, 0, .16, .045, .16, 0, Math.PI / 2), 0x505457);
      }
      add(sx * .9, .62, z, .22, .22, .5, 0x1c1e21); // 空気ばね
    }
  }
}

/** 妻面（中間側の端）: 貫通扉と幌受け。連結時の幌は編成単位で付ける。 */
export function addEndWall(b: GeoBatch, z: number, half: V2[], ytop: number, hw: number, wall: number) {
  const add = adder(b), s = Math.sign(z);
  // 外板と同じ断面で妻面を閉じ、屋根の丸みや側面の絞りにも合わせる。
  const end = capGeo(half, { z, inset: 0 }, ytop, hw, z < 0 ? -1 : 1);
  b.add('paint', basePart(end), M(0, 0, 0), wall);
  add(0, 2.1, z + s * .03, .9, 1.9, .04, 0x5d646c);
  add(0, 2.55, z + s * .05, .55, .7, .02, 0x26303a);
  add(0, 2.22, z + s * .010, .91, 2.12, .048, 0x505554);
}

function arm(b: GeoBatch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, col: number) {
  const dy = y1 - y0, dz = z1 - z0, len = Math.hypot(x1 - x0, dy, dz);
  b.add('paint', P.box, M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, t, len, t, Math.atan2(dz, dy)), col);
}

/** シングルアームパンタグラフ */
export function addSingleArm(b: GeoBatch, pz: number, roofTop: number) {
  const add = adder(b);
  add(0, roofTop + .08, pz, 1.5, .1, 1.3, 0x5a5f66);
  for (const sx of [-.6, .6]) for (const dz of [-.5, .5]) b.add('paint', P.cyl, M(sx, roofTop + .04, pz + dz, 0, .12, .16, .12), 0x9a6b4b);
  const hy = roofTop + 1.45, ky = roofTop + .7;
  arm(b, 0, roofTop + .16, pz + .55, 0, ky, pz - .85, .09, 0x3d4248);
  arm(b, 0, ky, pz - .85, 0, hy - .05, pz + .1, .06, 0x3d4248);
  add(0, hy, pz + .1, 1.9, .05, .12, 0x2a2d31);
  for (const sx of [-1, 1]) add(sx * 1.0, hy - .06, pz + .1, .25, .04, .08, 0x2a2d31, 0, 0, sx * .5);
}

/** 下枠交差形。台枠の近くで下枠を交差させ、前後の関節から舟支えへ上枠を戻す。 */
export function addCrossArm(b: GeoBatch, z: number, roof: number, extraReach=0) {
  const add = adder(b);
  // When a vehicle roof is lowered, keep the contact shoe at the same wire
  // elevation by opening the scissor arms, not by floating the insulators.
  const base = roof + .21, elbow = roof + .80 + extraReach*.5, crown = roof + 1.3 + extraReach;
  for (const x of [-.46, .46]) {
    for (const sign of [-1, 1]) {
      const mount = z - sign * .26, joint = z + sign * .84;
      b.add('paint', P.cyl, M(x, roof + .09, mount, 0, .14, .20, .14), 0x998a78);
      const lowerX = x + sign * .028;
      arm(b, lowerX, base, mount, lowerX, elbow, joint, .053, 0x484d50);
      arm(b, lowerX, elbow, joint, lowerX, crown, z, .043, 0x515659);
      b.add('paint', P.cyl, M(lowerX, elbow, joint, 0, .09, .14, .09, 0, Math.PI / 2), 0x64686b);
    }
    add(x, base - .04, z, .085, .09, .96, 0x62686b);
    add(x, crown + .03, z, .06, .08, .28, 0x5a5e60);
  }
  for (const sign of [-1, 1]) {
    add(0, base, z + sign * .26, 1.05, .07, .07, 0x62686b);
    const shoe = z + sign * .095;
    add(0, crown + .085, shoe, 1.77, .042, .055, 0x3a3d40);
    for (const x of [-1, 1]) add(x * .98, crown + .045, shoe, .23, .032, .045, 0x595d60, 0, 0, -x * .38);
  }
}

/** 菱形パンタグラフ */
export function addLozenge(b: GeoBatch, pz: number, roofTop: number) {
  const add = adder(b), c = 0x3d4248;
  add(0, roofTop + .08, pz, 1.6, .1, 1.6, 0x5a5f66);
  for (const sx of [-.65, .65]) for (const dz of [-.65, .65]) b.add('paint', P.cyl, M(sx, roofTop + .04, pz + dz, 0, .12, .16, .12), 0x9a6b4b);
  const yb = roofTop + .18, ym = roofTop + .75, yt = roofTop + 1.3;
  for (const sx of [-.5, .5]) {
    arm(b, sx, yb, pz - .10, sx, ym, pz - .88, .05, c); arm(b, sx, ym, pz - .88, sx, yt, pz - .055, .045, c);
    arm(b, sx, yb, pz + .10, sx, ym, pz + .88, .05, c); arm(b, sx, ym, pz + .88, sx, yt, pz + .055, .045, c);
  }
  for (const dz of [-.88, .88]) add(0, ym, pz + dz, 1.05, .04, .04, c);
  add(0, yt, pz, 1.10, .065, .16, c);
  add(0, yt + .05, pz, 1.9, .05, .12, 0x2a2d31);
  for (const sx of [-1, 1]) add(sx * 1.0, yt - .01, pz, .25, .04, .08, 0x2a2d31, 0, 0, sx * .5);
}
