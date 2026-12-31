import { animatePassengerDoors } from './trains/door-motion';
import { addIntercarGangways, type GangwayCar } from './trains/intercar-gangways';
import { exteriorReflection8300 } from './trains/c8300-reflections';
import { classicExteriorEnv, classicFinish, classicTrackShadow, isClassicTrain } from './trains/classic-exterior-finish';
import { undercarShadow8300 } from './trains/c8300';
import { add8000Lettering, add9000Number, addSideLettering } from './trains/side-lettering';
// 車両モデルの窓口。種別ごとの外観を手続き生成する（通勤形 新・旧、特急形、山岳線用 2300系。モブの 1000系・2000系・6300系・30000系）
// 1両 = 材質別に結合したメッシュ数個。ジオメトリ・材質・テクスチャは種別ごとに共有し、行先 LED のみ編成ごと
import * as THREE from 'three';
import { pantographPositions } from './trains/pantograph-layout';
import type { TrainKind } from '../route/types';
import { envMap, glowTexture, ledDestTexture, ledTexture, ledTypeTexture, type CarKind, type CarParts, type SheetMaps } from './trains/common';
import { buildCommuterCar, paintCommuterFace, paintCommuterSide, HW, YTOP } from './trains/commuter';
import { rapitFinish } from './trains/rapit-finish';
import { paintRapitNambaSide } from './trains/rapit-namba-side';
import { buildHeadSigns, hasHeadSignProfile } from './trains/front-headsign';
import { buildLimitedCar, paintLimitedSide, HW_L } from './trains/limited';
import { build2300Car, paint2300Face, paint2300Side } from './trains/c2300';
import { buildSouthernCar, ledSouthernTexture, paintSouthernFace, paintSouthernSide } from './trains/southern';
import { addSideDisplays } from './trains/side-displays';
import { addRapitSideDisplays } from './trains/rapit-side-display';
import { buildNewLiveryCar, paintNewLiveryFace, paintNewLiverySide } from './trains/c1000';
import { build30000Car, paint30000Face, paint30000Side } from './trains/c30000';
import { build9000Car, paint9000Face, paint9000Side } from './trains/c9000';
import { cabTrim9000, endLight9000 } from './trains/c9000-side';
import { gear1000, type Gear1000 } from './trains/c1000-gear';
import { add1000Number, sync1000NumberReflections } from './trains/c1000-number';
import { stock1000, type Stock1000 } from './trains/c1000-layout';
import { number9000 } from './trains/c9000-layout';
import { gangway9000 } from './trains/c9000-gangway';
import { build8000Car, paint8000Face, paint8000Side } from './trains/c8000';
import { build12000Car, paint12000Face, paint12000Side } from './trains/c12000';
import { buildClassicBody, type ClassicVariant } from './trains/classic-body';
import { paintClassicFace, paintClassicSide } from './trains/classic-surface';
import { CAR_LEN, carLenOf } from '../route/service';
import { orientUnits, playerFormationKinds } from '../route/formation-kinds';
import { fleet7100ForFormation, fleet7100Slot, type Fleet7100Car } from '../route/fleet7100';
import { addFleet7100Number } from './trains/fleet7100-lettering';
export { front7169ForRoute } from '../route/vehicle-direction';

/** 1両分の生成結果。原点 = 車体中心・レール面高さ、前 = -Z */
export interface TrainCar {
  object: THREE.Object3D;
  length: number;
  /** 客用ドアの開閉（停車中の見た目。何度呼んでもよい）。side = 開ける側（進行方向に対して。ホーム側）。省略は両側 */
  setDoors(open: boolean, side?: 'L' | 'R', openness?: number): void;
}

/** 行先表示などの任意指定 */
export interface TrainSetOptions {
  /** 行先（既定 海浜公園） */
  dest?: string;
  /** 種別表示（既定は車種から 普通/急行/特急） */
  label?: string;
  /** 連結するユニット（両数）。例 [4, 2]。未指定は 4両ずつ + 端数（特急形は1ユニット） */
  units?: number[];
  /** ユニットごとの車種（units と同じ並び）。未指定・不足分は kind。例 サザン = ['southern-10000', 'commuter-old'] */
  unitKinds?: TrainKind[];
  /** 車庫・留置線に留置中: 夕方・夜も車内灯（窓・外板の明かり）を点けない */
  dark?: boolean;
  /** 先頭が編成の難波方か。パンタグラフ配置と復刻塗装の車号に使う。 */
  nambaFirst?: boolean;
  /** 単車プレビュー。実際の組成で向き・車番を選び、表示しない車体と車間を作らない。 */
  previewHeadOnly?: boolean;
  /** 8000系の難波方先頭車の番号。車体の形と材質は全編成で共有する。 */
  set8000?: number;
  /** 編成の割付だけに使う。留置を含む他車は自車の候補を使わない。 */
  identity7100?: string;
  own7100?: boolean;
  /** 1000系の自車・車種選択は交通と異なる実在組を使う。 */
  own1000?: boolean;
  /** 専用塗装・番号の整合が取れない支線の代用モデルには実車番を付けない。 */
  anonymous7100?: boolean;
}


/** 編成を生成（先頭車 index 0、最後尾は逆向きの先頭車） */
export type CreateTrainSet = (kind: TrainKind, cars: number, renderer: THREE.WebGLRenderer, opts?: TrainSetOptions) => TrainCar[];

export const TRAIN_KINDS: Record<TrainKind, { label: string; service: string }> = {
  'commuter-new': { label: '通勤形（ステンレス・黒顔）', service: '普通' },
  'commuter-old': { label: '通勤形（鋼製・貫通扉）', service: '急行' },
  'commuter-7100-restored': { label: '7100系7169編成（復元塗装）', service: '急行' },
  limited: { label: '特急形', service: '特急' },
  'commuter-2300': { label: '山岳線用（18m・2扉・2両ユニット）', service: '各停' },
  'southern-10000': { label: '特急形（サザン座席指定車・1扉）', service: '特急' },
  'commuter-9000': { label: '9000系（更新・ステンレス4扉）', service: '急行' },
  'southern-12000': { label: '12000系（サザンプレミアム・銀色1扉）', service: '特急' },
  // 以下は運転しない車種（対向列車・高野線の電車・留置車両）
  'commuter-8000': { label: '8000系（軽量ステンレス・4両）', service: '普通' },
  'commuter-1000': { label: '1000系（本線・6両）', service: '普通' },
  'commuter-2000': { label: '2000系（17m・2扉・2両ユニット）', service: '普通' },
  'commuter-6300': { label: '6300系（高野線・ステンレス）', service: '各停' },
  'limited-30000': { label: '30000系（特急こうや）', service: '特急' },
};

export { CAR_LEN, carLenOf };
/** 車体長（連結面間隔 0.5m）。2300系は 18m 車 */
const lbOf = (kind: TrainKind) => carLenOf(kind) - .5;
/** 台車中心の車体中心からの距離 [m]（common.addUnderfloor と同じ: 車体端から 2.6m） */
export const bogieOffset = (carLen: number): number => carLen / 2 - .25 - 2.6;

/** 既定のユニット分け（通勤形は 4両 + 端数、2300系・2000系は 2両ずつ、特急形の6両は1ユニット） */
export function defaultUnits(kind: TrainKind, n: number): number[] {
  // 1000系は6両固定を基本とし、4両ユニットへ分割しない。
  if ((kind === 'commuter-1000' || kind === 'commuter-9000') && n === 6) return [6];
  if (kind === 'commuter-1000' && n === 8) return [6, 2];
  const u = kind === 'commuter-2300' || kind === 'commuter-2000' ? 2 : 4;
  if (kind === 'commuter-7100-restored') return n === 8 ? [4, 4] : n === 6 ? [4, 2] : [4];
  if (kind === 'limited' || kind === 'limited-30000' || kind === 'southern-12000' || n <= u) return [Math.max(1, n)];
  const out: number[] = []; let r = n;
  while (r > u) { out.push(u); r -= u; }
  out.push(r);
  return out;
}

interface KindKit {
  geo(k: CarKind, panZ: readonly number[], gear?: Gear1000): CarParts;
  side: { head: THREE.MeshStandardMaterial; mid: THREE.MeshStandardMaterial; headNamba?: THREE.MeshStandardMaterial };
  /** ドアを開けた側面（初めて開けるときに作る） */
  open(head: boolean): THREE.MeshStandardMaterial;
  openNamba?(): THREE.MeshStandardMaterial;
  openMats: THREE.MeshStandardMaterial[];
  face?: THREE.MeshStandardMaterial;
  faceRear?: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  base: { env: number; paintEnv: number };
  /** 留置中の編成用（車内灯を点けない） */
  dark?: boolean;
}

const kindKits = new Map<TrainKind, KindKit>();
const shared = {
  headOn: new THREE.MeshBasicMaterial({ color: 0xfff6e0, vertexColors: true, toneMapped: false }),
  tailOn: new THREE.MeshBasicMaterial({ color: 0xff2414, toneMapped: false }),
  off: null as THREE.MeshStandardMaterial | null,
  glow: new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff2d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .25, fog: true }),
};
const ledMats = new Map<string, THREE.MeshBasicMaterial>();
let night = 0;

/**
 * 描画の見た目の切替（render/illustrated.ts）へ、車両の生成を知らせる登録口。
 * 見た目の切替はこれで新しい車両・材質を知るので、シーン全体を定期的に走査しなくてよい。登録が無い間（標準）は何もしない
 */
export interface TrainLookListener {
  /** 車両が1両生成された（外板・塗装・窓などを子に持つグループ） */
  car(object: THREE.Object3D): void;
  /** 種別ごとの共有材質のうち、あとから作られるもの（ドア開放の外板）が生成された */
  material(mat: THREE.Material): void;
}
const lookListeners = new Set<TrainLookListener>();
/** 別線の景観車両にも、標準車両と同じ輪郭線・質感の切替を適用する。 */
export function registerSceneryCar(object: THREE.Object3D): void {
  for (const l of lookListeners) l.car(object);
}
/** 登録する。すでにあるドア開放の外板はすぐ渡す。戻り値で登録を解除する */
export function addTrainLookListener(l: TrainLookListener): () => void {
  lookListeners.add(l);
  for (const k of kindKits.values()) for (const m of k.openMats) l.material(m);
  return () => { lookListeners.delete(l); };
}

function sheetMat(m: SheetMaps, env: THREE.Texture, physical: boolean, envI: number): THREE.MeshStandardMaterial {
  const p = {
    map: m.map, roughnessMap: m.rm, metalnessMap: m.rm, emissiveMap: m.emissive, emissive: 0xfff1d6, emissiveIntensity: 0,
    roughness: 1, metalness: 1, envMap: env, envMapIntensity: envI,
  };
  const mat = physical ? new THREE.MeshPhysicalMaterial({ ...p, clearcoat: 1, clearcoatRoughness: .07 }) : new THREE.MeshStandardMaterial(p);
  if (m.passengerDoors) mat.userData.passengerDoors = m.passengerDoors;
  return mat;
}

/** 同じ塗装の車種で屋外反射とクリアコートを揃える。 */
function classicExteriorSheet(m: SheetMaps, finish: ReturnType<typeof classicFinish>) {
  const mat = sheetMat(m, classicExteriorEnv(), true, finish.strength) as THREE.MeshPhysicalMaterial;
  mat.clearcoat = finish.clearcoat;
  mat.clearcoatRoughness = finish.coatRoughness;
  return mat;
}

function kindKit(kind: TrainKind, renderer: THREE.WebGLRenderer): KindKit {
  let k = kindKits.get(kind);
  if (k) return k;
  // Use the original procedural panoramic reflections for these painted metal fleet sets.
  const exteriorReflections = kind === 'commuter-new' || kind === 'southern-10000' || kind === 'southern-12000' || kind === 'commuter-2300' || kind === 'limited-30000' || kind === 'commuter-1000' || kind === 'commuter-2000' || kind === 'commuter-8000' || kind === 'commuter-9000';
  const env = exteriorReflections ? exteriorReflection8300() : envMap(renderer), geos = new Map<string, CarParts>();
  shared.off ??= new THREE.MeshStandardMaterial({ color: 0x8a8f95, roughness: .2, metalness: .5, envMap: envMap(renderer) });
  const LB = lbOf(kind);
  const cached = (build: KindKit['geo']): KindKit['geo'] => (car, panZ, gear) => {
    const key = [car, gear, ...panZ].join(':');
    let parts = geos.get(key);
    if (!parts) { parts = build(car, panZ, gear); geos.set(key, parts); }
    return parts;
  };
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c0f13, roughness: .06, metalness: .3, envMap: env, envMapIntensity: 1.2, emissive: 0xfff1d6, emissiveIntensity: 0 });
  if (kind === 'limited') {
    const rapitEnv = rapitFinish(glass);
    const side = (head: boolean, open = false, namba = false) => {
      const maps = namba ? paintRapitNambaSide(LB, open) : paintLimitedSide(LB, head, open);
      const m = sheetMat(maps, rapitEnv, true, 1.06);
      if (m instanceof THREE.MeshPhysicalMaterial) { m.clearcoat = .72; m.clearcoatRoughness = .12; }
      return m;
    };
    const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .30, metalness: .18, clearcoat: .80, clearcoatRoughness: .12, envMap: rapitEnv, envMapIntensity: 1.05, side: THREE.DoubleSide });
    k = {
      geo: cached((c, panZ) => buildLimitedCar(c, LB, panZ)),
      side: { head: side(true), mid: side(false), headNamba: side(true, false, true) },
      paint, glass, base: { env: 1.06, paintEnv: 1.06 },
      openMats: [], open: h => openMat(k!, h, () => side(h, true)),
      openNamba: () => openMat(k!, 'headNamba', () => side(true, true, true)),
    };
  } else if (kind === 'southern-10000' || kind === 'southern-12000') {
    const premium = kind === 'southern-12000';
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .5, envMap: env, envMapIntensity: .8 });
    k = {
      geo: cached((c, panZ) => premium ? build12000Car(c, LB, panZ) : buildSouthernCar(c, LB, panZ)),
      side: { head: sheetMat(premium ? paint12000Side(LB, true) : paintSouthernSide(LB, true), env, false, .9), mid: sheetMat(premium ? paint12000Side(LB, false) : paintSouthernSide(LB, false), env, false, .9) },
      face: sheetMat(premium ? paint12000Face() : paintSouthernFace('10009'), env, false, .9),
      faceRear: premium ? undefined : sheetMat(paintSouthernFace('10909'), env, false, .9),
      paint, glass, base: { env: .9, paintEnv: .8 },
      openMats: [], open: h => openMat(k!, h, () => sheetMat(premium ? paint12000Side(LB, h, true) : paintSouthernSide(LB, h, true), env, false, .9)),
    };
  } else if (kind === 'commuter-2300') {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35, envMap: env, envMapIntensity: .6 });
    k = {
      geo: cached((c, panZ) => build2300Car(c, LB, panZ)),
      side: { head: sheetMat(paint2300Side(LB, true), env, false, .9), mid: sheetMat(paint2300Side(LB, false), env, false, .9) },
      face: sheetMat(paint2300Face(), env, false, .9),
      paint, glass, base: { env: .9, paintEnv: .6 },
      openMats: [], open: h => openMat(k!, h, () => sheetMat(paint2300Side(LB, h, true), env, false, .9)),
    };
  } else if (kind === 'commuter-8000') {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .42, envMap: env, envMapIntensity: .75 });
    const side = (h: boolean, open = false) => sheetMat(paint8000Side(LB, h, open), env, false, .9);
    k = {
      geo: cached((c, panZ) => build8000Car(c, LB, panZ)),
      side: { head: side(true), mid: side(false) }, face: sheetMat(paint8000Face(), env, false, .9),
      paint, glass, base: { env: .9, paintEnv: .75 },
      openMats: [], open: h => openMat(k!, h, () => side(h, true)),
    };
  } else if (kind === 'commuter-9000') {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .7, envMap: env, envMapIntensity: .8 });
    // 9000系の独立したガラス材質は妻窓のみ。側面と前面は従来どおり外板の各マップ。
    glass.map = glass.emissiveMap = endLight9000();
    glass.color.set(0xffffff); glass.roughness = .21; glass.metalness = .15;
    k = {
      geo: cached((c, panZ) => build9000Car(c, LB, panZ)),
      side: { head: sheetMat(paint9000Side(LB, true), env, false, .9), mid: sheetMat(paint9000Side(LB, false), env, false, .9) },
      face: sheetMat(paint9000Face(), env, false, .9),
      faceRear: sheetMat(paint9000Face('9502'), env, false, .9),
      paint, glass, base: { env: .9, paintEnv: .7 },
      openMats: [], open: h => openMat(k!, h, () => sheetMat(paint9000Side(LB, h, true), env, false, .9)),
    };
  } else if (kind === 'commuter-1000' || kind === 'commuter-2000') {
    const m = kind === 'commuter-1000' ? '1000' : '2000', finish = classicFinish('enamel');
    const envI = m === '1000' ? finish.strength : .9;
    const exteriorSheet = (maps: SheetMaps) => m === '1000' ? classicExteriorSheet(maps, finish) : sheetMat(maps, env, false, envI);
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35, envMap: env, envMapIntensity: .6 });
    k = {
      geo: cached((c, panZ, gear) => buildNewLiveryCar(m, c, LB, panZ, gear)),
      side: { head: exteriorSheet(paintNewLiverySide(m, LB, true)), mid: exteriorSheet(paintNewLiverySide(m, LB, false)) },
      face: exteriorSheet(paintNewLiveryFace(m)),
      faceRear: m === '2000' ? exteriorSheet(paintNewLiveryFace(m, '2189')) : undefined,
      paint, glass, base: { env: envI, paintEnv: .6 },
      openMats: [], open: h => openMat(k!, h, () => exteriorSheet(paintNewLiverySide(m, LB, h, true))),
    };
    if (m === '1000' && k.face instanceof THREE.MeshPhysicalMaterial) k.face.clearcoatMap = k.face.roughnessMap;
  } else if (kind === 'limited-30000') {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, envMap: env, envMapIntensity: .6 });
    k = {
      geo: cached((c, panZ) => build30000Car(c, LB, panZ)),
      side: { head: sheetMat(paint30000Side(LB, true), env, false, .8), mid: sheetMat(paint30000Side(LB, false), env, false, .8) },
      face: sheetMat(paint30000Face(), env, false, .8),
      paint, glass, base: { env: .8, paintEnv: .6 },
      openMats: [], open: h => openMat(k!, h, () => sheetMat(paint30000Side(LB, h, true), env, false, .8)),
    };
  } else if (kind === 'commuter-7100-restored' || kind === 'commuter-old' || kind === 'commuter-6300') {
    const v: ClassicVariant = kind === 'commuter-7100-restored' ? '7169F' : kind === 'commuter-6300' ? '6300' : '7100';
    const finish=classicFinish(v==='6300'?'steel':v==='7169F'?'restore':'enamel'), envI=finish.strength;
    const outdoors=classicExteriorEnv();
    const skin = (m: SheetMaps) => classicExteriorSheet(m, finish);
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .47, metalness: finish.trimMetal, envMap: outdoors, envMapIntensity: .58 });
    k = {
      geo: cached((c, panZ) => buildClassicBody(v, c, LB, panZ)),
      side: { head: skin(paintClassicSide(v, LB, true)), mid: skin(paintClassicSide(v, LB, false)) },
      face: skin(paintClassicFace(v, v === '7100' ? '' : undefined)),
      faceRear: v === '7169F' ? skin(paintClassicFace(v, '7170')) : undefined,
      paint, glass, base: { env: envI, paintEnv: .58 },
      openMats: [], open: h => openMat(k!, h, () => skin(paintClassicSide(v, LB, h, true))),
    };
  } else {
    // 8300系・7100系と、ステンレス無塗装の6300系を描き分ける。
    const v = 'new', ss = false, envI = .9;
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: v === 'new' ? .35 : .15, envMap: env, envMapIntensity: .6 });
    const face = sheetMat(paintCommuterFace(v, ss), env, false, envI);
    // 8300系のスカートだけ静的な弱い接触陰を保持。ライトと反射は従来どおり動く。
    face.vertexColors = kind === 'commuter-new';
    k = {
      geo: cached((c, panZ) => buildCommuterCar(v, c, LB, ss, panZ)),
      side: { head: sheetMat(paintCommuterSide(v, LB, true, false, ss), env, false, envI), mid: sheetMat(paintCommuterSide(v, LB, false, false, ss), env, false, envI) },
      face,
      paint, glass, base: { env: envI, paintEnv: .6 },
      openMats: [], open: h => openMat(k!, h, () => sheetMat(paintCommuterSide(v, LB, h, true, ss), env, false, envI)),
    };
  }
  kindKits.set(kind, k);
  applyNight(k);
  return k;
}

/** 留置中の編成用の材質の組（形は同じ種別の組と共有し、明かりのある材質だけ複製する） */
const darkKits = new Map<TrainKind, KindKit>();
function darkKit(kind: TrainKind, renderer: THREE.WebGLRenderer): KindKit {
  let d = darkKits.get(kind);
  if (d) return d;
  const k = kindKit(kind, renderer);
  d = {
    ...k, dark: true, openMats: [],
    side: { head: k.side.head.clone(), mid: k.side.mid.clone(), headNamba: k.side.headNamba?.clone() },
    face: k.face?.clone(), faceRear: k.faceRear?.clone(), glass: k.glass.clone(),
    open: h => openMat(d!, h, () => k.open(h).clone()),
    openNamba: k.openNamba ? () => openMat(d!, 'headNamba', () => k.openNamba!().clone()) : undefined,
  };
  darkKits.set(kind, d);
  applyNight(d);
  return d;
}

const openCache = new Map<KindKit, Partial<Record<'head' | 'mid' | 'headNamba', THREE.MeshStandardMaterial>>>();
function openMat(k: KindKit, head: boolean | 'headNamba', make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let c = openCache.get(k);
  if (!c) { c = {}; openCache.set(k, c); }
  const key = typeof head === 'boolean' ? (head ? 'head' : 'mid') : head;
  if (!c[key]) {
    c[key] = make(); c[key]!.userData.doorsOpen = true; k.openMats.push(c[key]!); applyNight(k);
    for (const l of lookListeners) l.material(c[key]!);
  }
  return c[key]!;
}

function ledMatPart(part: 'type' | 'dest', label: string, dest: string): THREE.MeshBasicMaterial {
  const key = `${part}:${label}|${dest}`;
  let m = ledMats.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ map: part === 'type' ? ledTypeTexture(label) : ledDestTexture(dest), toneMapped: false }); ledMats.set(key, m); }
  return m;
}

function ledSouthernMat(label: string, dest: string): THREE.MeshBasicMaterial {
  const key = `south:${label}|${dest}`;
  let m = ledMats.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ map: ledSouthernTexture(label, dest), toneMapped: false }); ledMats.set(key, m); }
  return m;
}

function ledMat(label: string, dest: string, typeFraction = .47, rollsign = false): THREE.MeshBasicMaterial {
  const key = `${rollsign}:${typeFraction}:${label}|${dest}`;
  let m = ledMats.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ map: ledTexture(label, dest, typeFraction, rollsign), toneMapped: false }); ledMats.set(key, m); }
  return m;
}

const frontDisplays = new WeakMap<THREE.MeshBasicMaterial, THREE.MeshStandardMaterial>();
function displayBehindGlass(ink: THREE.MeshBasicMaterial, glass: THREE.MeshStandardMaterial) {
  let display = frontDisplays.get(ink);
  if (!display) {
    // 表示窓の暗部には車体側のガラスが透ける。昼の反射と夜の発光は文字に重ねる。
    const source = ink.map!.image as HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = source.width; canvas.height = source.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const brightness = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
      pixels.data[i + 3] = Math.max(0, brightness - 12) * .85;
    }
    ctx.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    display = new THREE.MeshStandardMaterial({
      map, transparent: true, depthWrite: false, roughness: .24, metalness: .15, envMap: glass.envMap, envMapIntensity: .45,
      emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .45,
    });
    frontDisplays.set(ink, display);
  }
  return display;
}

/** front / rear = 編成の先頭・最後尾、mid = 中間車、jointFront / jointRear = ユニット連結部の運転台付き車（灯火・行先は消灯） */
type Role = 'front' | 'rear' | 'mid' | 'jointFront' | 'jointRear';
const blankLed = new THREE.MeshBasicMaterial({ color: 0x060606 });

/** 優等列車（急行・特急・サザン）の表示。標識灯は普通 = 前から見て左のみ、優等 = 両方点灯 */
const isExpress = (label: string) => /急|特|サザン/.test(label);

// 9501・9502と同じ前面形状、材質、発光・粗さマップ。異なる車番の色だけを一度作る。
const variantFaces9000 = new WeakMap<KindKit, Map<string, THREE.MeshStandardMaterial>>();
function face9000(kit: KindKit, original: THREE.MeshStandardMaterial, number: string) {
  if (number === '9501' || number === '9502') return original;
  let variants = variantFaces9000.get(kit);
  if (!variants) variantFaces9000.set(kit, variants = new Map());
  let face = variants.get(number);
  if (!face) {
    face = original.clone();
    face.map = paint9000Face(number).map;
    variants.set(number, face);
  }
  return face;
}

function makeCar(kit: KindKit, kind: CarKind, panZ: readonly number[], role: Role, led: THREE.MeshBasicMaterial | undefined, led2: THREE.MeshBasicMaterial | undefined, express: boolean, trainKind: TrainKind, label: string, dest: string, front7169: boolean, carNumber: number, set8000 = 8008, stock7100?: Fleet7100Car, stock9000?: string, vehicle1000?: Stock1000): { car: THREE.Group; setDoors: TrainCar['setDoors']; face?: THREE.BufferGeometry } {
  const g = kit.geo(kind, panZ, vehicle1000 ? gear1000(vehicle1000.number) : undefined), car = new THREE.Group(), body = new THREE.Group();
  // The Namba cab is a physical end, independent of leading/trailing status.
  const nambaRapit = trainKind === 'limited' && kind === 'head' &&
    (front7169 ? role === 'front' : role === 'rear');
  const closed = kind === 'head' ? (nambaRapit ? kit.side.headNamba ?? kit.side.head : kit.side.head) : kit.side.mid;
  // 外板は +X 側 / -X 側の2グループ（材質配列 [+X, -X]）。+X = 車の進行方向右。後ろ向きの運転台付き車（body を PI 回転）は左右が入れ替わる
  const shell = new THREE.Mesh(g.shell, [closed, closed]);
  shell.name = 'train-shell';
  body.add(shell);
  if (trainKind === 'commuter-new' || trainKind === 'southern-10000' || trainKind === 'southern-12000') body.add(undercarShadow8300());
  else if (trainKind === 'commuter-2300' || trainKind === 'limited-30000') {
    const shadow=undercarShadow8300();shadow.scale.z=lbOf(trainKind)/19.5;body.add(shadow);
  }
  else if (isClassicTrain(trainKind)) body.add(classicTrackShadow(lbOf(trainKind)));
  body.add(new THREE.Mesh(g.paint, kit.paint));
  const restoredFace = trainKind === 'commuter-7100-restored';
  const numberedCab = restoredFace || trainKind === 'southern-10000' || trainKind === 'commuter-2000' || trainKind === 'commuter-9000';
  const face = numberedCab && (role === 'front' || role === 'jointFront') ? (front7169 ? kit.face : kit.faceRear ?? kit.face)
    : numberedCab && (role === 'rear' || role === 'jointRear') ? (front7169 ? kit.faceRear ?? kit.face : kit.face)
    : role === 'rear' ? kit.faceRear ?? kit.face : kit.face;
  if (g.face && face) body.add(new THREE.Mesh(g.face, stock9000 ? face9000(kit, face, stock9000) : face));
  if (kind === 'head' && stock9000) {
    const folded = role !== 'jointFront' && role !== 'jointRear' && face === kit.face;
    const gangway = new THREE.Mesh(gangway9000(folded), kit.paint);
    gangway.position.z = -lbOf(trainKind) / 2;
    gangway.name = folded ? '9000-folded-gangway' : '9000-flush-gangway';
    const trim = new THREE.Mesh(cabTrim9000(lbOf(trainKind), face === kit.face, stock9000), kit.paint);
    trim.name = '9000-cab-trim';
    body.add(gangway, trim);
  }
  if (g.glass) body.add(new THREE.Mesh(g.glass, kit.glass));
  const lit = role === 'front' || role === 'rear';
  const frontDisplay = (ink: THREE.MeshBasicMaterial) => trainKind === 'commuter-old' || restoredFace || trainKind === 'commuter-6300' ? ink : displayBehindGlass(ink, kit.glass);
  if (kind === 'head' && hasHeadSignProfile(trainKind)) {
    body.add(...buildHeadSigns(trainKind, g, label, dest, lit));
  } else {
    if (g.led) body.add(new THREE.Mesh(g.led, lit && led ? frontDisplay(led) : blankLed));
    if (g.led2) body.add(new THREE.Mesh(g.led2, lit && led2 ? frontDisplay(led2) : blankLed));
  }
  if (trainKind === 'limited') {
    const stockCar = front7169 ? 7 - carNumber : carNumber;
    addRapitSideDisplays(body, g.shell, lbOf(trainKind), kind === 'head', nambaRapit, stockCar, label, dest, kit.dark);
  } else addSideDisplays(body, g.shell, trainKind, kind === 'head', lbOf(trainKind), label, dest, carNumber);
  if (trainKind === 'commuter-8000') {
    car.name = 'commuter-8000-' + set8000;
    add8000Lettering(body, lbOf(trainKind), front7169 ? carNumber - 1 : 4 - carNumber, set8000);
  } else if (kind === 'head') addSideLettering(body, trainKind, lbOf(trainKind), panZ.length > 0);
  if (stock9000) {
    car.userData.vehicleNumber = stock9000;
    add9000Number(body, lbOf(trainKind), kind === 'head', stock9000);
  }
  if (vehicle1000) {
    car.userData.fleetUnit = vehicle1000.unit;
    car.userData.vehicleNumber = vehicle1000.number;
    add1000Number(body, lbOf(trainKind), vehicle1000.number, kind === 'head' ? face : undefined);
  }
  if (stock7100) {
    car.userData.fleetUnit = stock7100.unit;
    car.userData.vehicleNumber = stock7100.number;
    addFleet7100Number(body, stock7100.number, trainKind === 'commuter-old' ? g.face : undefined,
      restoredFace ? { length: lbOf(trainKind), head: kind === 'head' } : undefined);
  }
  if (kind === 'head') {
    // 前: 前照灯点灯（尾灯は付けない）、後: 尾灯点灯・前照灯は消灯色
    if (role === 'front' && g.head) body.add(new THREE.Mesh(g.head, shared.headOn));
    if (role !== 'front' && g.head) body.add(new THREE.Mesh(g.head, shared.off!));
    if (role === 'rear' && g.tail) body.add(new THREE.Mesh(g.tail, shared.tailOn));
    if (g.marks) {
      // 標識灯: 先頭は左（前から見て +X 側）だけ点灯、優等は両方。最後尾は両方赤。ユニット連結部は消灯
      const lens = (left: boolean) => role === 'front' ? (left || express ? shared.headOn : shared.off!) : role === 'rear' ? shared.tailOn : shared.off!;
      body.add(new THREE.Mesh(g.marks.l, lens(true)));
      body.add(new THREE.Mesh(g.marks.r, lens(false)));
    }
    if (role === 'front') for (const p of g.glows) {
      const s = new THREE.Sprite(shared.glow); s.position.copy(p); s.scale.setScalar(1.4); s.name = 'glow'; body.add(s);
    }
    if (role === 'rear' || role === 'jointRear') body.rotation.y = Math.PI;
  } else if ((trainKind === 'commuter-9000' || trainKind === 'commuter-1000') && !front7169) {
    // 中間車の9000系の車端窓、1000系の機器配置を難波方基準で固定。開扉側の判定にも同じ向きを渡す。
    body.rotation.y = Math.PI;
  }
  for (const o of body.children) { o.matrixAutoUpdate = false; o.updateMatrix(); }
  car.add(body);
  const flip = body.rotation.y !== 0;
  return {
    car, face: g.face,
    setDoors: animatePassengerDoors(shell, closed,
      () => nambaRapit ? kit.openNamba?.() ?? kit.open(true) : kit.open(kind === 'head'),
      flip, material => { for (const l of lookListeners) l.material(material); }),
  };
}

export const createTrainSet: CreateTrainSet = (kind, cars, renderer, opts = {}) => {
  const label = opts.label ?? TRAIN_KINDS[kind].service, dest = opts.dest ?? '堺';
  const shown = label === '特急サザン' ? 'サザン' : label, express = isExpress(label);
  // 2面式の前面表示器は左に種別・右に行先。
  const leds = (k: TrainKind) => hasHeadSignProfile(k) ? { led: undefined, led2: undefined }
    : k === 'commuter-new' ? { led: ledMatPart('type', shown, dest), led2: ledMatPart('dest', shown, dest) }
    : k === 'southern-10000' ? { led: ledSouthernMat(label, dest), led2: undefined }
    : { led: ledMat(shown, dest, .47, false), led2: undefined };
  const nambaFirst = opts.nambaFirst ?? (opts.dest ? opts.dest === 'なんば' || opts.dest === '難波' : true);
  const units = opts.units?.length ? opts.units.slice() : defaultUnits(kind, Math.max(1, cars));
  const kinds = opts.unitKinds?.slice() ?? playerFormationKinds(kind, units);
  if (!opts.unitKinds && !nambaFirst && kinds.some(k => k !== kind)) {
    units.reverse(); kinds.reverse();
  }
  orientUnits(units, kinds, nambaFirst);
  const roster7100 = opts.anonymous7100 ? [] : fleet7100ForFormation(units, kinds, nambaFirst, fleet7100Slot(opts.identity7100 ?? [label, dest, ...units].join(':')), opts.own7100);
  const out: TrainCar[] = [], gangways: GangwayCar[] = [];
  units.forEach((m, u) => {
    if (opts.previewHeadOnly && u > 0) return;
    // ユニットごとの車種（サザンは 10000系 + 7100系）。未指定は編成の kind
    const uk = kinds[u] ?? kind, kit = opts.dark ? darkKit(uk, renderer) : kindKit(uk, renderer), len = carLenOf(uk), { led, led2 } = leds(uk);
    const first = u === 0, last = u === units.length - 1;
    for (let i = 0; i < (opts.previewHeadOnly ? 1 : m); i++) {
      const lastCar = i === m - 1;
      const role: Role = i === 0 ? (first ? 'front' : 'jointFront') : lastCar ? (last ? 'rear' : 'jointRear') : 'mid';
      const panZ = pantographPositions(uk, m, i, nambaFirst, lbOf(uk));
      const carKind = i === 0 || lastCar ? 'head' : panZ.length ? 'pan' : 'mid';
      const stock9000 = uk === 'commuter-9000' ? number9000(m, i, nambaFirst,
        kinds.includes('southern-12000') || (nambaFirst ? !first : !last)) : undefined;
      // 出発方向の指定のない展示用留置車、消灯留置、未知の両数には営業編成の番号を重ねない。
      const vehicle1000 = uk === 'commuter-1000' && !opts.dark && (opts.own1000 || opts.nambaFirst !== undefined)
        ? stock1000(m, i, nambaFirst, !!opts.own1000) : undefined;
      const c = makeCar(kit, carKind, panZ, role, led, led2, express, uk, shown, dest, nambaFirst, i + 1, opts.set8000, roster7100[u]?.[i], stock9000, vehicle1000);
      out.push({ object: c.car, length: len, setDoors: c.setDoors });
      gangways.push({ object: c.car, length: len, family: uk, frontCab: role === 'front' || role === 'jointFront',
        rearCab: role === 'rear' || role === 'jointRear', face: c.face });
    }
  });
  addIntercarGangways(gangways);
  for (const l of lookListeners) for (const c of out) l.car(c.object);
  return out;
};

function applyNight(k: KindKit) {
  const lit = k.dark ? 0 : night; // 留置中の編成は車内灯を点けない（反射は昼夜で同じに落とす）
  for (const m of [k.side.head, k.side.mid, k.side.headNamba, k.face, k.faceRear, ...k.openMats]) if (m) { m.emissiveIntensity = lit * 1.1; m.envMapIntensity = k.base.env * (1 - night * .75); }
  sync1000NumberReflections(k.face);
  variantFaces9000.get(k)?.forEach(m => {
    m.emissiveIntensity = lit * 1.1;
    m.envMapIntensity = k.base.env * (1 - night * .75);
  });
  if (!k.dark) k.paint.envMapIntensity = k.base.paintEnv * (1 - night * .75);
  k.glass.envMapIntensity = 1.2 - night * .9; k.glass.emissiveIntensity = lit * .5;
}

/** 夜間係数 0..1（窓明かり・灯具のグロー・環境反射）。全編成で共通 */
export function setTrainNight(f: number): void {
  night = f;
  for (const k of kindKits.values()) applyNight(k);
  for (const k of darkKits.values()) applyNight(k);
  shared.glow.opacity = .25 + f * .75;
}
/** 互換: 編成指定版（材質は種別で共有のため全体に効く） */
export function setTrainSetNight(_set: readonly TrainCar[], f: number): void { setTrainNight(f); }

/** 車体寸法（カメラ・当たり判定などの参考） */
export const TRAIN_DIMS = { halfWidth: Math.max(HW, HW_L), height: YTOP };
