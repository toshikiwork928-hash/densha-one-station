import { sideHeadSignInk } from './front-headsign';
// 側面写真を車体長・客用扉と照合した近似。寸法は外枠の幅/高さ [m]。
import * as THREE from 'three';
import { FONT } from '../../core/config';
import type { TrainKind } from '../../route/types';
import { canvasTexture, cv, paintService } from './common';
import { layout9000 } from './c9000-layout';
import { C1000_SIGN } from './c1000-side-display';

type Content = 'combined' | 'type' | 'dest' | 'car' | 'nameCar';
type Finish = 'led' | 'roll' | 'amber';
interface Sign { z: number; y: number; w: number; h: number; content: Content; finish: Finish; frame: 'black' | 'silver'; mirror?: boolean }

function one(z: number, y: number, w: number, h: number, finish: Finish, frame: Sign['frame'], content: Content = 'combined'): Sign {
  return { z, y, w, h, finish, frame, content };
}

function split(z: number, offset: number, y: number, w: number, h: number): Sign[] {
  return [
    { ...one(z - offset, y, w, h, 'led', 'silver', 'type'), mirror: true },
    { ...one(z + offset, y, w, h, 'led', 'silver', 'dest'), mirror: true },
  ];
}

export function sideSignLayout(kind: TrainKind, head: boolean, length: number): Sign[] {
  const hz = length / 2;
  switch (kind) {
    case 'commuter-8000': // 中央窓の上、車体中央から約0.5m寄せた一体型のLED。
      return [{ ...one(.52, 3.20, .82, .15, 'led', 'silver'), mirror: true }];
    case 'commuter-new':    // 8310/8410と8610/8660：中央の2枚窓の上。青帯と橙帯にまたがる横長LED。
      return [one(0, 3.33, .83, .17, 'led', 'silver')];
    case 'commuter-9000':   // クハは中央2枚の運転台寄り。モハ・サハは和歌山市寄り。
      return [one(layout9000(length,head).display, 3.158, .466, .155, 'led', 'silver')];
    case 'commuter-1000':   // 1002編成：幕板の帯境目に独立した小窓2つ。既存の縮尺は維持。
      return split(head ? .043 : 0, C1000_SIGN.center, C1000_SIGN.y, C1000_SIGN.frameWidth, C1000_SIGN.frameHeight);
    case 'commuter-2000':   // 2039編成：中央窓上に2つ。位置はモデルの青/橙帯の境に合わせる。
      return split(.025, .505, 3.16, .43, .18).map(s=>({...s,finish:'roll'}));
    case 'commuter-6300':   // 6351の側面窓上に1つ。橙帯の下辺にかかる小さな幕。
      return [one(0, 3.17, .52, .17, 'roll', 'silver')];
    case 'commuter-2300':   // 2352公式写真の中央窓列上にある2つの小窓。
      return split(0, .49, 3.04, .42, .17).map(s => ({ ...s, finish: 'roll', w: s.content === 'dest' ? .56 : .42 }));
    case 'commuter-old':
      return [one(head ? .11 : 0, 3.24, .60, .18, 'roll', 'black')];
    case 'commuter-7100-restored':
      return [one(head ? .11 : 0, 3.18, .60, .18, 'roll', 'black')];
    case 'southern-10000': { // 10009編成。先頭車は中央に一体幕、中間車は乗降口寄りの2面。
      const door = -hz + (head ? 2.5 : 1.35);
      return head ? [
        one(0, 3.31, .62, .19, 'roll', 'silver'),
        one(door + 1.20, 3.31, .28, .17, 'roll', 'black', 'car'),
      ] : [
        one(door + 1.50, 3.31, .44, .17, 'roll', 'black', 'nameCar'),
        one(door + 2.80, 3.31, .44, .17, 'roll', 'black', 'dest'),
      ];
    }
    case 'southern-12000':
      return [{ ...one(1.05, 3.20, .82, .15, 'led', 'black'), mirror: true }];
    case 'limited-30000': { // 30001編成：乗降扉の客室側に、列車名・号車と行先の幕が別々に付く。
      const inward = head ? 1 : -1, door = head ? -hz + 2.9 : hz - 1.2;
      return [
        one(door + inward * (head ? 1.35 : 2.4), 3.27, .43, .15, 'roll', 'black', 'nameCar'),
        one(door + inward * (head ? 2.42 : 3.45), 3.27, .43, .15, 'roll', 'black', 'dest'),
      ];
    }
    default: return [];
  }
}

// 外枠の角R[m]。実車側面写真で角を確認できた系列だけ登録する。
export const sideCornerRadius: Partial<Record<TrainKind, number>> = {
  'commuter-old': .025, 'commuter-7100-restored': .025, 'commuter-6300': .024,
  'commuter-9000': .022, 'commuter-1000': .030, 'commuter-2000': .024,
};
const plane = new THREE.PlaneGeometry(1, 1);
const box = new THREE.BoxGeometry(1, 1, 1);
const rounded = new Map<string, { frame: THREE.BufferGeometry; panel: THREE.BufferGeometry }>();
function roundedOutline(w: number, h: number, r: number) {
  const x = w / 2, y = h / 2, path = new THREE.Shape();
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y); path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r); path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y); path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r); path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
}
export function roundedSideDisplay(w: number, h: number, r: number) {
  const key = [w, h, r].join('/');
  const previous = rounded.get(key);
  if (previous) return previous;
  // パネルをジオメトリで切るので、地・種別色・文字まで同一の輪郭に収まる。
  // UVは従来と同じ面積を使う。既存の枠位置/厚みと表示の読み方向も変えない。
  const innerW = w - .028, innerH = h - .024;
  const outer = roundedOutline(w, h, r);
  const inner = roundedOutline(innerW, innerH, Math.max(.004, r - .012));
  const frame = new THREE.ExtrudeGeometry(outer, { depth: .014, bevelEnabled: false, curveSegments: 5 });
  frame.translate(0, 0, -.007);
  const panel = new THREE.ShapeGeometry(inner, 5);
  const pts = panel.attributes.position, uv = panel.attributes.uv;
  for (let i = 0; i < pts.count; i++) uv.setXY(i, pts.getX(i) / innerW + .5, pts.getY(i) / innerH + .5);
  const result = { frame, panel };
  rounded.set(key, result);
  return result;
}
const frameMats = {
  black: new THREE.MeshStandardMaterial({ color: 0x2c3236, roughness: .45, metalness: .2 }),
  silver: new THREE.MeshStandardMaterial({ color: 0x93999b, roughness: .4, metalness: .55 }),
};
const inkMats = new Map<string, THREE.MeshBasicMaterial>();
function inkFor(s: Sign, kind: TrainKind, label: string, dest: string, carNumber: number) {
  if(s.content==='type'||s.content==='dest'||s.content==='combined'){
    const profile=sideHeadSignInk(kind,s.content,(s.w-.028)/(s.h-.024),label,dest);
    if(profile)return profile;
  }
  const key = [s.content, s.finish, s.w, s.h, label, dest, (s.content === 'car' || s.content === 'nameCar') ? carNumber : ''].join('|');
  const cached = inkMats.get(key);
  if (cached) return cached;
  const h = 64, w = Math.round(h * (s.w - .028) / (s.h - .024));
  const [canvas, g] = cv(w, h);
  const text = (t: string, x: number, max: number, col: string, fontPx = 45) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = col; g.font = `700 ${fontPx}px ${FONT}`;
    g.fillText(t, x, h * .53, max);
  };
  const phosphor = s.finish === 'amber' ? '#ffc56c' : '#edf0ef';
  g.fillStyle = '#1a1f22'; g.fillRect(0, 0, w, h);
  if (s.content === 'type') paintService(g, label, w, h);
  else if (s.content === 'dest') text(dest, w / 2, w - 10, phosphor);
  else if (s.content === 'car') text(String(carNumber), w / 2, w - 8, phosphor, 50);
  else if (s.content === 'nameCar') {
    const name = /サザン/.test(label) ? 'サザン' : /りんかん/.test(label) ? 'りんかん' : 'こうや';
    text(`${name} ${carNumber}`, w / 2, w - 10, phosphor, 43);
  }
  else if (s.finish === 'amber') text(`${label} ${dest}`, w / 2, w - 12, phosphor, 42);
  else {
    const typeW = Math.round(w * (w / h < 3.1 ? .40 : .34));
    paintService(g, label, typeW, h);
    text(dest, (typeW + w) / 2, w - typeW - 8, phosphor);
  }
  if (s.finish === 'led' || s.finish === 'amber') {
    g.fillStyle = 'rgba(5,13,18,.22)';
    for (let y = 1; y < h; y += 4) g.fillRect(0, y, w, 1);
  }
  const mat = new THREE.MeshBasicMaterial({ map: canvasTexture(canvas, true), toneMapped: false });
  inkMats.set(key, mat);
  return mat;
}

// 外板の面に表示器をつける。車体幅の共通値を使うと、屋根肩や幅の狭い形式で浮いて見える。
const probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
const ray = new THREE.Raycaster();
const depths = new WeakMap<THREE.BufferGeometry, Map<string, number>>();
function skin(geo: THREE.BufferGeometry, side: number, z: number, y: number, height: number) {
  let cached = depths.get(geo);
  if (!cached) { cached = new Map(); depths.set(geo, cached); }
  const key = [side, z, y, height].join(':');
  if (cached.has(key)) return cached.get(key);
  probe.geometry = geo;
  let x = -Infinity;
  for (const dy of [-height / 2, 0, height / 2]) {
    ray.ray.origin.set(3 * side, y + dy, z);
    ray.ray.direction.set(-side, 0, 0);
    const hit = ray.intersectObject(probe, false)[0];
    if (hit) x = Math.max(x, side * hit.point.x);
  }
  if (!Number.isFinite(x)) return undefined;
  cached.set(key, x);
  return x;
}

export function addSideDisplays(body: THREE.Group, shell: THREE.BufferGeometry, kind: TrainKind, head: boolean, length: number, label: string, dest: string, carNumber: number) {
  for (const side of [-1, 1]) for (const s of sideSignLayout(kind, head, length)) {
    const z = s.mirror ? -side * s.z : s.z;
    const x = skin(shell, side, z, s.y, s.h);
    if (x === undefined) continue;
    const r = sideCornerRadius[kind];
    const round = r ? roundedSideDisplay(s.w, s.h, r) : undefined;
    const frame = new THREE.Mesh(round?.frame ?? box, frameMats[s.frame]);
    frame.position.set(side * (x + .001), s.y, z);
    if (round) frame.rotation.y = side * Math.PI / 2;
    else frame.scale.set(.014, s.h, s.w);
    frame.name = 'side-display-frame'; body.add(frame);
    const panel = new THREE.Mesh(round?.panel ?? plane, inkFor(s, kind, label, dest, carNumber));
    panel.rotation.y = side * Math.PI / 2;
    panel.position.set(side * (x + .009), s.y, z);
    if (!round) panel.scale.set(s.w - .028, s.h - .024, 1);
    panel.name = 'side-display'; body.add(panel);
  }
}
