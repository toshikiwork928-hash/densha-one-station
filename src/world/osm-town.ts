import { installOsakaSouth } from './north/osaka-south';
import { southPassages } from './north/osaka-south-streets';
import { nambaCrosswalks } from './north/markings';
import { townStreams } from './north/namba-streams';
import { frontageCheck, cornerClearance, compactLots, urbanFrontage, placeFrontage, eastBlock } from './north/infill';
import { terminalLots } from './north/parcels';
import { alignNambaStreets } from './north/streets';
import { buildAirportApproach } from './airport-terminal';
import { rinkuLawn } from './rinku-landmarks';
import { southAtlas, southFixtures, tannowaPond } from './field/south';
import { southHomes } from './south-houses';
import { namba as northBase } from '../route/routes/namba';
import {sectionFrame as northSection} from './section-frame';
import { groundRange, fitHome, northPart, northNeighbours, hasNorthPart } from './north/field';
import { northPlant } from './north/corridor';
import { groveContacts } from './field/garden-trees';
import { minatoFrame, senshuParcel } from './field/minato-spans';
import { apartmentCopings } from './field/railside';
import { buildTracksideMidrise, buildMidriseBase, markMidriseOrigin, midriseOrigin, midriseKind, chooseMidrises, priorBuildingModel, type MidriseEntry } from './shinimamiya-midrise';
import {midRange} from './field/senshu-mid';
import { lineOf } from '../route';
import { routeArchitecture, massTile, photoTile } from '../render/suwa-materials';
import { representativeBalcony, residentialCandidate, railFacingWall } from './scenery-balcony';
// OpenStreetMap から作った沿線データ（src/data/osm/*.json、scripts/osm-scenery.ts）で、線路の両側 約300m の街並みを描く。
// 建物は外接長方形（向き・階数・種類）から、線路に近いものは town-jp.ts の住宅・アパート・マンション・商店の部品で、
// 遠いものは箱と屋根だけで作る。道路・公園・緑地・川・墓地は地面に貼り、森・公園・社寺の敷地には木を植える。
// データの座標はデータを作ったコース（'namba' = 堺 → なんば など）のもの。走るコース（下り・通しコース）へは、
// 共通の駅の位置をそろえて s を写し、向きが逆なら横位置を鏡像にする（osmFor）。
// ctx.rng は使わない（独自の乱数）。出典: © OpenStreetMap contributors（ODbL）
import { fieldContains, fieldLot, hamaderaFrame } from './field/placement';
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { stationForecourts } from './station-forecourt';
import { parkingBays, LOT_LEVEL } from './parking-bays';
import { buildParcels } from './house-parcels';
import { makeTadaokaPlan, tadaokaEnabled } from './tadaoka-plan';
import { makeTadaokaStreets } from './tadaoka-streets';
import { makeTadaokaBlocks } from './tadaoka-blocks';
import { physicalStreetIndex, streetFrontages } from './street-frontage';
import { collectUtilityPoles } from './scenery-pilot-static-poles';
import { collectCityBlocks } from './scenery-pilot-urban';
import { supportsSceneryPilot } from '../render/scenery-pilot-switch';
import { ChunkedBatch, GeoBatch, M, P } from './batch';
import { BASE_CARS, loopShape, loopZones, stationStopS, trackLines, trackSpan } from '../route/service';
import { getTerrain, hash } from './terrain';
import { areaKey } from './river';
import { tramBlocks } from './hankai-tram';
import { towerZones } from './coastal-tower';
import { coastalThirdTracks } from './coastal-stations';
import { twinTowerZones } from './izumiotsu-towers';
import { sectionFrame, sharedStations } from './section-frame';
import { airportRailCorridors } from './airport-junction';
import { airportArchitectureReservations } from './airport-architecture';
import { landmarkReservations } from './station-landmark';
import type { TreeSpot } from './town-jp';
import gardenPlots from '../data/garden-plots.json';
import type { Route } from '../route/types';
import { namba } from '../route/routes/namba';
import { nambaSurfaceHighways } from './namba-highways';
import { shiokaze } from '../route/routes/shiokaze';
import { kishiwada } from '../route/routes/kishiwada';
import { izumisano } from '../route/routes/izumisano';
import { misakiWakayamako } from '../route/routes/misaki-wakayamako';
import { izumisanoMisaki } from '../route/routes/izumisano-misaki';
import { airport } from '../route/routes/airport';
import { seaMaskOf, type CoastData } from './coast-field';
import { continueBankJoins, innerRailInset, junctionRise, railPanels } from './bridge-junctions';
import { restoreCrossingStreets } from './crossing-access';
import { stabilizeGroundStreets } from './ground-streets';
import { linkSplitCrossings, streetOpenings, type Street, type Opening } from './street-network';
import { alignStationStreets } from './station-streets';
import { alignWakayamaStreets, wakayamaParking } from './wakayama-streets';
import { keepShoppingAccessOutside } from './landmark-road';
import { crossingSpans, type RoadApproaches } from './crossing-roads';
import { buildRoadCollisionIndex, drawnRoadWidth } from './road-collision';
import { airportHighwayRows, airportLinkRoads } from './airport-link-roads';
import { resolveBridgeEnds } from './viaduct-graph';
import { portFork } from './port-interchange';
import { buildViaducts } from './viaducts';
import { buildingRoof } from './viaduct-clearance';
import { airportWaterMask } from './airport-island';
import { CUTTING_BANK_WIDTH } from './cuttings';
import { registerPilotRoad } from './scenery-pilot-motion';
import { onPavement, reserveRoad } from './road-verge';
import { clippedStreets, joinCrossing, paveRoad } from './road-profile';

export interface OsmData {
  source: string;
  /** [s, lat, 長さ, 幅, 角度(度), 階数, 種類の文字コード] */
  buildings: number[][];
  /** [等級, 幅, 名前, s,lat の並び] */
  roads: (number | string | number[])[][];
  /** [種類, s,lat の並び] */
  areas: (string | number[])[][];
  /** 高架の都市高速 [幅, s,lat,高さ の並び] */
  highways?: (number | number[])[][]; // [幅, 座標, 1=別桁として描画（省略時は近接車道を統合）]
  /** 駅のペデストリアンデッキ [幅, s,lat の並び] */
  decks?: (number | number[])[][];
  /** 海岸線（海の多角形・砂浜・防波堤など。OSM の natural=coastline）。あるコースだけ */
  coast?: CoastData;
  landmarks: (string | number)[][];
  /** 線路をくぐる道路 [s, lat, 幅, 等級, 道路の中心線 s,lat の並び]（world/underpass.ts） */
  underpasses?: (number | number[])[][];
  /** 地上街路とは別に、地下道の掘割と同一の中心線を舗装する場合の参照 */
  tunnelRoad?: number[];
}

export type WaterMask = (s: number, lat: number, margin?: number) => boolean;

export function waterMaskOf(data: OsmData | null): WaterMask | null {
  const areas = data?.areas.filter(a => a[0] === 'water').map(a => {
    const points = a[1] as number[];
    let s0 = Infinity, s1 = -Infinity, l0 = Infinity, l1 = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      s0 = Math.min(s0, points[i]); s1 = Math.max(s1, points[i]);
      l0 = Math.min(l0, points[i + 1]); l1 = Math.max(l1, points[i + 1]);
    }
    return { points, s0, s1, l0, l1 };
  }) ?? [];
  if (!areas.length) return null;
  return (s, lat, margin = 0) => areas.some(({ points: p, s0, s1, l0, l1 }) => {
    if (s < s0 - margin || s > s1 + margin || lat < l0 - margin || lat > l1 + margin) return false;
    let inside = false, near = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1];
      const t = Math.max(0, Math.min(1,
        ((s - p[i]) * dx + (lat - p[i + 1]) * dy) /
        (dx * dx + dy * dy || 1)));
      if (Math.hypot(s - p[i] - t * dx, lat - p[i + 1] - t * dy) <= margin) near = true;
      if ((p[i + 1] > lat) !== (p[j + 1] > lat) &&
          s < dx * (lat - p[i + 1]) / dy + p[i]) inside = !inside;
    }
    return inside || near;
  });
}

/** データと、その座標のもとになったコース。データ本体は選んだコースが必要とする区間だけ dynamic import で読む（loadOsmFor） */
const DATASETS: { id: string; base: Route; load: () => Promise<OsmData>; /** 水面だけの手作りデータ（建物・道路なし）。街並みは作らず、川の溝（橋の下）にだけ使う */ waterOnly?: boolean }[] = [
  { id: 'namba', base: namba, load: async () => (await import('../data/osm/namba.json')).default as unknown as OsmData },
  { id: 'sakai-izumiotsu', base: shiokaze, load: async () => (await import('../data/osm/sakai-izumiotsu.json')).default as unknown as OsmData },
  { id: 'izumiotsu-kishiwada', base: kishiwada, load: async () => (await import('../data/osm/izumiotsu-kishiwada.json')).default as unknown as OsmData },
  { id: 'kishiwada-izumisano', base: izumisano, load: async () => (await import('../data/osm/kishiwada-izumisano.json')).default as unknown as OsmData },
  { id: 'misaki-wakayamako', base: misakiWakayamako, load: async () => (await import('../data/osm/misaki-wakayamako.json')).default as unknown as OsmData },
  { id: 'izumisano-misaki', base: izumisanoMisaki, load: async () => (await import('../data/osm/izumisano-misaki.json')).default as unknown as OsmData },
  { id: 'airport', base: airport, load: async () => (await import('../data/osm/airport.json')).default as unknown as OsmData },
];

/** このコースが使う区間データの id（上下は同じ区間を共有。堺〜岸和田の通しは堺〜泉大津と泉大津〜岸和田の2区間）。無ければ空 */
export function osmSectionsFor(route: Route): string[] {
  return DATASETS.filter(ds => sharedStations(ds.base, route)).map(ds => ds.id);
}

/** 読込済みの区間データ。選んだコースの分だけを持つ（別のコースを読むと入れ替える） */
const loaded = new Map<string, OsmData>();
/** 読込中の区間（同じ区間の二重取得を避ける。失敗したら捨てて再試行できるようにする） */
const pending = new Map<string, Promise<OsmData>>();
/** 走るコースの座標へ写した結果。直近の1コース分だけ持つ */
let mapped: { route: Route; data: OsmData | null; /** 街並みを作るデータ（水面だけの手作りデータ以外）が含まれるか */ scenery: boolean } | null = null;
/** 読込の世代。コースが変わったら古い読込の結果を捨てる */
let loadGeneration = 0;

export class OsmLoadSuperseded extends Error {
  constructor() { super('別のコースの読み込みが始まったため、この読み込みの結果は使わない'); this.name = 'OsmLoadSuperseded'; }
}
export class OsmLoadError extends Error {
  constructor(readonly section: string, cause: unknown) {
    super(`沿線データ ${section} を読み込めなかった: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'OsmLoadError';
  }
}

/**
 * このコースに必要な区間データだけを非同期で読む。完了後に osmFor を使える。
 * 他のコースの区間データは捨てる。読込中に別のコースの読み込みが始まった場合は OsmLoadSuperseded で終わる（何も配置しない）。
 * 失敗は OsmLoadError。もう一度呼べば、失敗した区間だけ取り直す
 */
export async function loadOsmFor(route: Route): Promise<void> {
  const gen = ++loadGeneration;
  const need = osmSectionsFor(route);
  for (const id of [...loaded.keys()]) if (!need.includes(id)) loaded.delete(id);
  mapped = null;
  await Promise.all(need.map(async id => {
    if (loaded.has(id)) return;
    let p = pending.get(id);
    if (!p) {
      const ds = DATASETS.find(d => d.id === id)!;
      p = ds.load();
      pending.set(id, p);
      p.then(() => { if (pending.get(id) === p) pending.delete(id); }, () => { if (pending.get(id) === p) pending.delete(id); });
    }
    let data: OsmData;
    try { data = await p; } catch (e) { if (gen !== loadGeneration) throw new OsmLoadSuperseded(); throw new OsmLoadError(id, e); }
    if (gen !== loadGeneration) throw new OsmLoadSuperseded();
    loaded.set(id, data);
  }));
  if (gen !== loadGeneration) throw new OsmLoadSuperseded();
}

/** このコースの沿線データが使える状態か（区間データが不要なコースも true）。osmFor を呼んでよいかの判定に使う */
export function osmReady(route: Route): boolean {
  return mapped?.route === route || osmSectionsFor(route).every(id => loaded.has(id));
}

/** 読込済みの区間データと写した結果を手放す（ワールドの生成後に呼ぶ。景観のオブジェクトは別に保持される） */
export function releaseOsmData(): void {
  loaded.clear(); pending.clear(); mapped = null;
  loadGeneration++;
}

/**
 * くぐる道路の中心線が線路の近く（横位置 ±20m 以内）で終わるとき、同じ向きに地上まで延ばす（坂が途中で切れて穴が開くのを防ぐ）。
 * OSM で地下の区間だけが別の道になっていて、続きの道が取れていない所がある（岸和田〜泉佐野 s 5182 の歩道など）。
 * 延ばす長さは、線路の外 12m と、地面へ戻る坂（world/underpass.ts の深さ・勾配）の分。延ばした線は路面として返す
 */
function throughTrack(flat: number[], foot: boolean, headExtra = 0): { pts: number[]; ext: number[][] } {
  const n = flat.length / 2;
  if (n < 2) return { pts: flat, ext: [] };
  const reach = 12 + (foot ? 3.6 / .12 : 4.7 / .08);
  const extend = (ix: number, prev: number): number[] | null => {
    const s = flat[ix * 2], l = flat[ix * 2 + 1];
    if (Math.abs(l) > 20) return null;
    let ds = s - flat[prev * 2], dl = l - flat[prev * 2 + 1];
    const L = Math.hypot(ds, dl) || 1;
    ds /= L; dl /= L;
    // 線路の外（6m より外）で終わる道は、線路から離れる向きでなければ直角に離す。
    // 線路の下で終わる道は、線路に沿う向きなら直角に渡す
    if (Math.abs(l) > 6) { if (Math.abs(dl) < .3 || Math.sign(dl) !== Math.sign(l)) { ds = 0; dl = Math.sign(l); } }
    else if (Math.abs(dl) < .3) { const sg = Math.sign(dl) || -Math.sign(flat[prev * 2 + 1]) || 1; ds = 0; dl = sg; }
    const t = (Math.sign(dl) * (reach + (ix === 0 ? headExtra : 0)) - l) / dl;
    return [s, l, s + ds * t, l + dl * t];
  };
  const tail = extend(n - 1, n - 2), head = extend(0, 1);
  let pts = flat;
  if (tail) pts = pts.concat(tail.slice(2));
  if (head) pts = head.slice(2).concat(pts);
  // 路面は元の端点から延ばした先まで（head は向きを端点→先にそろえる）
  return { pts, ext: [tail, head].filter((x): x is number[] => !!x) };
}

/**
 * 走るコースの座標へ写したデータ（共通の駅が2つ以上あるデータを合わせる）。無ければ null。
 * 区間データをつないだ通しコースでは、つなぎ目の駅の中心で各データを切って重ならないようにする。
 * 必要な区間は loadOsmFor で読み込み済みであること
 */
export function osmFor(route: Route): OsmData | null {
  if (mapped?.route === route) return mapped.data;
  const out: OsmData = { source: '', buildings: [], roads: [], areas: [], landmarks: [], highways: [] };
  let any = false, scenery = false;
  for (const ds of DATASETS) {
    const frame = sectionFrame(ds.base, route);
    if (!frame) continue;
    const raw = loaded.get(ds.id);
    if (!raw) throw new Error(`沿線データ ${ds.id} が未読込（loadOsmFor を待つ）`);
    const data = ds.base === namba ? alignNambaStreets(raw) : ds.base === kishiwada ? alignStationStreets(raw) : ds.base === misakiWakayamako ? alignWakayamaStreets(raw) : raw;
    const { rev, lo, hi, mapS, mapL, inR } = frame;
    for (const b of data.buildings) if (inR(b[0])) {
      const row=[mapS(b[0]),mapL(b[1]),...b.slice(2)];
      out.buildings.push(row);
      markMidriseOrigin(row,[ds.id,b[0],b[1]]);
    }
    for (const r of data.roads) {
      const rawLine=r[3] as number[];
      // 岸里玉出南東の接続路。枝道端を本線にも挿入して交点を共有する。
      // 片方の端点が隣接敷地のマスクで消えても、双方を同じ交点でつなぐ。
      const line=ds.base===namba&&rawLine[2]===5843.1&&rawLine[3]===123.3&&
        rawLine[4]===5831.7&&rawLine[5]===169.1
        ? [...rawLine.slice(0,4),5836,149.3,...rawLine.slice(4)] : rawLine;
      // 泉佐野岩出線・堺大和高田線交点の折り返し。一本の帯で約150°折ると
      // 内側がつぶれて芝が露出する。地図の交点で二本の端を合わせ、両方向とも本来の幅を保つ。
      // The two carriageways of 堺阪南線 also meet at a shared node at
      // 羽衣停車場線. End both ribbons there instead of mitring a U-turn.
      const hagoromo = ds.base===shiokaze && r[2]==='堺阪南線' ? line.findIndex((s,i)=>
        i%2===0 && s===5026 && line[i+1]===-196.3 && line[i-2]===5039.3 && line[i+2]===5040.9) : -1;
      const fold = hagoromo>0 ? hagoromo : ds.base === izumisanoMisaki && r[2] === '泉佐野岩出線' &&
        line[4] === 115.3 && line[6] === -80.6 && line[7] === -89.8 && line[8] === 414.6 ? 6 :
        ds.base === namba && line[6] === 377.3 && line[8] === 519 && line[9] === 77.4 && line[10] === 503.9 ? 8 : 0;
      const ways = fold ? [line.slice(0,fold+2), line.slice(fold)] : [line];
      for (const way of ways) for (const piece of clippedStreets(way, lo, hi, mapS, mapL)) {
        out.roads.push([r[0], r[1], r[2], piece]);
      }
    }
    for (const d of data.decks ?? []) {
      const pts = d[1] as number[], keep: number[] = [];
      // This detached footbridge west of Ishizugawa crosses the rising
      // ramp. Set its whole span in the source frame, before route reversal.
      const overRamp = ds.base===shiokaze && pts.length===4 &&
        pts[0]===7743.7 && pts[1]===-303.6 && pts[2]===7758.6 && pts[3]===-341.1;
      const flush = () => {
        if (keep.length >= 4) (out.decks ??= []).push(overRamp?[d[0],keep.slice(),8.9]:[d[0],keep.slice()]);
        keep.length = 0;
      };
      for (let i = 0; i < pts.length; i += 2) { if (inR(pts[i])) keep.push(mapS(pts[i]), mapL(pts[i + 1])); else flush(); }
      flush();
    }
    const surfaceHighways = resolveBridgeEnds(data.highways ?? []);
    for (const h of ds.id === 'namba' ? nambaSurfaceHighways(surfaceHighways) : surfaceHighways) {
      const pts = h[1] as number[], keep: number[] = [];
      // 綾園高架橋は上下の車道が近いが、取付部で分かれる。短い並走区間だけを
      // 一本にまとめると枝の片側が空中で切れるため、並走・分岐を元の線形で残す。
      // Keep the two continuous 10 m coastal carriageways independent.
      // Otherwise a spacing near 9.75 m flips the same viaduct from 10 m
      // to almost 30 m wide and back, leaving the second deck discontinuous.
      const coastalPair = ds.base===shiokaze && h[0]===10 &&
        pts.some((s,i)=>i%3===0 && s>6800 && s<7450 && pts[i+1]<-400 && pts[i+2]===12);
      const separate = coastalPair || ds.id === 'sakai-izumiotsu' && (h[0] === 6.5 || h[0] === 10)
        && pts.some((x, i) => i % 3 === 0 && x >= 2230 && x <= 2310 && Math.abs(pts[i + 1]) < 30 && pts[i + 2] >= 4);
      const flush = () => {
        if (keep.length >= 6) {
          const row = [h[0], rev ? reverseTriples(keep) : keep.slice()];
          if (separate) row.push(1);
          out.highways!.push(row);
        }
        keep.length = 0;
      };
      for (let i = 0; i < pts.length; i += 3) { if (inR(pts[i])) keep.push(mapS(pts[i]), mapL(pts[i + 1]), pts[i + 2]); else flush(); }
      flush();
    }
    for (const a of data.areas) {
      let poly: [number, number][] = [];
      const pts = a[1] as number[];
      for (let i = 0; i < pts.length; i += 2) poly.push([pts[i], pts[i + 1]]);
      if (lo > -Infinity) poly = clipS(poly, lo, 1);
      if (hi < Infinity) poly = clipS(poly, hi, -1);
      if (poly.length < 3) continue;
      const flat = poly.flatMap(([sb, l]) => [mapS(sb), mapL(l)]);
      out.areas.push([a[0], rev ? reversePairs(flat) : flat]);
    }
    if (data.coast) {
      const oc = out.coast ??= { sea: [], lines: [], beach: [], works: [] };
      // 海・砂浜・防波堤の輪: 範囲の外は切り、s と横位置を写す（上りは鏡像。向きは反時計回りにそろえる）
      const mapRing = (f: number[]): number[] | null => {
        let poly: [number, number][] = [];
        for (let i = 0; i < f.length; i += 2) poly.push([f[i], f[i + 1]]);
        if (lo > -Infinity) poly = clipS(poly, lo, 1);
        if (hi < Infinity) poly = clipS(poly, hi, -1);
        if (poly.length < 3) return null;
        let m = poly.map(([sb, l]) => [mapS(sb), mapL(l)] as [number, number]);
        if (ringArea(m) < 0) m = m.reverse();
        return m.flatMap(q => q);
      };
      for (const sea of data.coast.sea) {
        const outer = mapRing(sea[0]);
        if (!outer) continue;
        oc.sea.push([outer, ...sea.slice(1).map(mapRing).filter((x): x is number[] => !!x)]);
      }
      for (const b of data.coast.beach) { const r = mapRing(b); if (r) oc.beach.push(r); }
      for (const [kind, closed, pts] of data.coast.works) {
        if (closed) { const r = mapRing(pts); if (r) oc.works.push([kind, 1, r]); continue; }
        const keep: number[] = [];
        const flush = () => { if (keep.length >= 4) oc.works.push([kind, 0, keep.slice()]); keep.length = 0; };
        for (let i = 0; i < pts.length; i += 2) { if (inR(pts[i])) keep.push(mapS(pts[i]), mapL(pts[i + 1])); else flush(); }
        flush();
      }
      // 海岸線: 点の並びの向きを保つ（s と横位置の両方が反転する上りは点対称なので、進行方向の左が海のまま）
      for (const ln of data.coast.lines) {
        const keep: number[] = [];
        const flush = () => { if (keep.length >= 4) oc.lines.push(keep.slice()); keep.length = 0; };
        for (let i = 0; i < ln.length; i += 2) { if (inR(ln[i])) keep.push(mapS(ln[i]), mapL(ln[i + 1])); else flush(); }
        flush();
      }
    }
    for (const m of data.landmarks) if (inR(m[1] as number)) out.landmarks.push([m[0], mapS(m[1] as number), mapL(m[2] as number)]);
    // くぐる道路: 位置と道路の中心線を写す（線の点の順は変えない。どちらの向きにたどっても同じ）
    for (const u of data.underpasses ?? []) {
      if (!inR(u[0] as number)) continue;
      // The pedestrian tunnel ends below the 9 m street beside Kinokawa.
      // Carry its cover under the entire bend, then retain the 12% walk out.
      const covered = ds.base === misakiWakayamako && u[0] === 10269.6 && u[3] === 4;
      const { pts: p, ext } = throughTrack(u[4] as number[], u[3] === 4, covered ? 16 : 0), q: number[] = [];
      // 和歌山市北のJR・南海をくぐる一本は、簡略化された別々の道路に代え、
      // 東口の本町通りまで掘割の中心線をそのまま舗装に使う。
      const shared = data.tunnelRoad === u[4] && p.every((s,i) => i % 2 !== 0 || inR(s));
      // 延ばした分の路面
      for (const x of shared ? [] : ext) {
        const e: number[] = [];
        for (let i = 0; i < x.length; i += 2) if (inR(x[i])) e.push(mapS(x[i]), mapL(x[i + 1]));
        if (e.length >= 4) out.roads.push([u[3] as number, u[2] as number, '', e]);
      }
      for (let i = 0; i < p.length; i += 2) q.push(mapS(p[i]), mapL(p[i + 1]));
      (out.underpasses ??= []).push([mapS(u[0] as number), mapL(u[1] as number), u[2], u[3], q, ...(covered ? [30] : [])]);
      if (shared) {
        out.roads.push([u[3] as number, u[2] as number, '', q]);
        out.tunnelRoad = q;
      }
    }
    out.source = data.source;
    any = true;
    if (!ds.waterOnly) scenery = true;
  }
  out.buildings.sort((a, b) => a[0] - b[0]);
  const res = any ? out : null;
  mapped = { route, data: res, scenery };
  return res;
}

/** このコースの海岸線のデータ（走るコースの座標。上りも同じ位置）。無ければ null。区間データを読み込み済みのときだけ */
export function osmCoastFor(route: Route): CoastData | null {
  return osmReady(route) ? osmFor(route)?.coast ?? null : null;
}

/** osmFor のうち、街並みを OSM のデータで作るコースのもの。水面だけの手作りデータのコースは null（街並みは手続き生成） */
export function osmSceneryFor(route: Route): OsmData | null {
  const data = osmFor(route);
  return data && mapped?.scenery ? data : null;
}

/** 多角形を s = v で切る（keep = 1: v 以上を残す、-1: v 以下） */
function clipS(poly: [number, number][], v: number, keep: 1 | -1): [number, number][] {
  const out: [number, number][] = [], inside = (p: [number, number]) => (p[0] - v) * keep >= 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (v - a[0]) / (b[0] - a[0]); out.push([v, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
/** 多角形を lat = v で切る（keep = 1: v 以上を残す、-1: v 以下） */
function clipL(poly: [number, number][], v: number, keep: 1 | -1): [number, number][] {
  const out: [number, number][] = [], inside = (p: [number, number]) => (p[1] - v) * keep >= 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (v - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, v]); }
  }
  return out;
}
/** 輪の符号付き面積（s-lat 平面で反時計回りが正） */
function ringArea(p: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
  return a / 2;
}
function reverseTriples(f: number[]): number[] {
  const out: number[] = [];
  for (let i = f.length - 3; i >= 0; i -= 3) out.push(f[i], f[i + 1], f[i + 2]);
  return out;
}
/** s,lat の並びの順を逆に（鏡像で反時計回りが時計回りになるのを戻す） */
function reversePairs(f: number[]): number[] {
  const out: number[] = [];
  for (let i = f.length - 2; i >= 0; i -= 2) out.push(f[i], f[i + 1]);
  return out;
}

/** このコースの景観を OSM データで作るか */
export function hasOsmScenery(ctx: GameContext): boolean {
  return osmSectionsFor(ctx.route).some(id => !DATASETS.find(d => d.id === id)?.waterOnly);
}

/** 部品の作り手（town-jp.ts から渡す） */
export interface OsmKit {
  /** 近景の建物（部品で詳しく作る。近くだけ描く） */
  detail: ChunkedBatch;
  /** 箱と屋根だけの建物・地面（遠くまで描く） */
  chunks: ChunkedBatch;
  shadowChunks: ChunkedBatch;
  /** 局所座標で部品を積む道具（town-jp の Kit） */
  kit(b: GeoBatch, rnd: () => number, s?: number, form?: string, offset?: number, reliefFace?: number, discarded?: boolean): unknown;
  house(k: unknown, w: number, d: number): void;
  apartment(k: unknown, w: number, d: number): void;
  mansion(k: unknown, w: number, d: number, floors: number): void;
  shop(k: unknown, w: number, d: number): void;
}

/** 近景（部品で詳しく作る）の範囲: 線路の端からの距離 [m] */
const NEAR = 45;
/** 木の本数の上限（コース 1km あたり・全体） */
const TREE_PER_KM = 150, TREE_CAP = 2400;

const WALL = [0xe9e2cf, 0xf0efe9, 0xd9c9a8, 0xcfcfca, 0xb39673, 0xbfc6cc, 0xe3d3bb, 0xd8d0c4, 0xa7aeb3, 0xeee6d6];
const ROOF = [0x3c3f45, 0x4a5561, 0x5e4436, 0x3b4c62, 0x6b6e73, 0x55595e];
const BLOCK = [0xc9c2b4, 0xb9b4aa, 0xd2cfc7, 0xa9aaa6, 0xc4b9a5, 0xb3b9bd, 0xd8d2c4, 0xbfc3c4];
const AREA_COL: Record<string, number> = {
  park: 0x7e9e5c, grass: 0x8aa863, pitch: 0x9a9070, school: 0xb4a888, grave: 0xa3a39b, shrine: 0xb9b49e, wood: 0x56733f, water: 0x5f8797, lot: 0x777c7c,
};

export interface OsmTownResult {
  approaches: RoadApproaches;
  /** 道路が通っている場所（線路沿いの道路の代わり） */
  roadCount: number;
  buildings: number;
}

/** 沿線の街並みを積む（data は osmFor で走るコースの座標へ写したもの） */
export function buildOsmTown(ctx: GameContext, data: OsmData, K: OsmKit, trees: TreeSpot[]): OsmTownResult {
  const { track, route } = ctx, T = getTerrain(ctx);
  const materialFacades = routeArchitecture(ctx);
  const district = tadaokaEnabled(route) ? makeTadaokaPlan(route) : undefined;
  if (district) data = district.exterior(data);
  const terminal = terminalLots(ctx,data);
  data = terminal.data;
  const toReal = (s: number, lat: number): [number, number] => [s, lat];
  const rnd = createRng(4242);
  const S0 = route.extent.from - 60, S1 = route.extent.to + 60;
  const reserved = [...terminal.reserves, ...(route.reserved ?? []), ...landmarkReservations(route), ...airportArchitectureReservations(route), ...airportRailCorridors(ctx)];
  const inReserved = (s0: number, s1: number, l0: number, l1: number, road = false) => reserved.some(z => !(road && z.keepRoads) && s0 < z.to && s1 > z.from && l0 < z.lat1 && l1 > z.lat0);
  // 線路の端（本線と、並んで走る追加の線路）。この外へ 4m 以上離れた所だけ使う
  const spanCache = new Map<number, [number, number]>();
  const span = (s: number) => {
    const k = Math.round(s / 10);
    let v = spanCache.get(k);
    if (!v) { v = trackSpan(route, k * 10, 30); spanCache.set(k, v); }
    return v;
  };
  const gap = (s: number, lat: number) => { const [lo, hi] = span(s); return lat < lo ? lo - lat : lat > hi ? lat - hi : -1; };
  // すべての線路（追加の線路・支線を含む）の中心から 4.5m の帯に建物を入れない
  const L0 = Math.min(...route.tracks), L1 = Math.max(...route.tracks);
  const lines = [
    ...trackLines(route),
    // 2面4線駅の待避線（自線側は左、対向線側は右へ開く）
    ...loopZones(route).flatMap(z => [
      { from: z.inFrom, to: z.outTo, lat: (q: number) => L0 + z.lat * loopShape(z, q) },
      { from: z.inFrom, to: z.outTo, lat: (q: number) => L1 - z.lat * loopShape(z, q) },
    ]),
    // 浜寺公園の副線・羽衣の3番線（分岐器を含む）
    ...route.stations.flatMap(st => coastalThirdTracks(route, st)).map(t => ({ from: t.from - 60, to: t.to + 60, lat: t.lat })),
  ];
  const nearLine = (s0: number, s1: number, l0: number, l1: number) => {
    for (let q = s0 - 2; q <= s1 + 2; q += Math.max(2, (s1 - s0 + 4) / 6)) for (const ln of lines) {
      if (q < ln.from || q > ln.to) continue;
      const c = ln.lat(q);
      if (c > l0 - 4.5 && c < l1 + 4.5) return true;
    }
    return false;
  };
  // 他のモジュールの敷地: 地上駅の駅舎・駅前（ホームの前後 12m、線路から 24m。待避線のある駅は 44m）、
  // 駅直結のタワー、道路の跨線橋、阪堺線・高師浜線の高架
  const towers = [...towerZones(route), ...twinTowerZones(route)];
  const overpasses = (route.coastalLandmarks ?? []).filter(l => l.kind === 'road-overpass').map(l => l.s);
  // トンネルの上の山（terrain.ts の hill: トンネルの s 範囲 × 線路から ±170m）。地面は線路の高さのままなので、道路・建物・木は山の中に埋まる。置かない
  const tunnelsOf = (route.structures ?? []).filter(x => x.kind === 'tunnel');
  const underHill = (s: number, l: number) => tunnelsOf.some(t => s > t.from - 30 && s < t.to + 30 && Math.abs(l - 2) < 170);
  // 海（OSM の海岸線の多角形。coast.ts が水面を張る）: 建物・道路・木を海の中に置かない
  const sea = seaMaskOf(data.coast);
  const bridge = route.airportBridge;
  const islandWater = airportWaterMask(ctx);
  const inSea = (s: number, l: number, m = 0) =>
    !!bridge && s + m >= bridge.from && s - m <= bridge.to || !!sea && sea.inSea(s,l,m) || !!islandWater?.(s,l,m);
  const elevated = (s: number) => T.trackY(s) - T.dryY(s) > 3;
  // 七道駅前交差道路は高架下を横断しており、駅一律の地上マスクで切ると歩道橋の真下にも路面が無くなる。
  // OSMの交差点（上り基準s≈1721〜1725m、lat −31〜42）だけを上下・通し運転で同じ場所に写す。
  const shichido = sectionFrame(namba, route);
  const streams=townStreams(route,shichido);
  const ordinary=rnd;
  const shichidoCrossing = shichido && shichido.inR(1722) ? {
    roadS0: Math.min(shichido.mapS(1690),shichido.mapS(1740)),
    roadS1: Math.max(shichido.mapS(1690),shichido.mapS(1740)),
    s0: Math.min(shichido.mapS(1714),shichido.mapS(1733)),
    s1: Math.max(shichido.mapS(1714),shichido.mapS(1733)),
    l0: Math.min(shichido.mapL(-40),shichido.mapL(50)),
    l1: Math.max(shichido.mapL(-40),shichido.mapL(50)),
  } : null;
  const nambaRoads=shichido?.inR(8520)&&shichido.inR(9590) ?
    [shichido.mapS(8350),shichido.mapS(10032)].sort((a,b)=>a-b) : undefined;
  const blocked = (s0: number, s1: number, l0: number, l1: number, g: number, road = false, stationPad = 12) => {
    const s = (s0 + s1) / 2, [a, b] = span(s), sd = (l0 + l1) / 2 < (a + b) / 2 ? -1 : 1;
    if (towers.some(t => t.side === sd && s0 < t.to && s1 > t.from)) return true;
    if (overpasses.some(o => s0 < o + 45 && s1 > o - 45)) return true;
    const allowShichidoRoad = road && shichidoCrossing &&
      s >= shichidoCrossing.roadS0 && s <= shichidoCrossing.roadS1 &&
      (l0+l1)/2 >= shichidoCrossing.l0 && (l0+l1)/2 <= shichidoCrossing.l1;
    // tramBlocksの共通敷地マスクも、七道の明示的にkeepRoadsの領域だけは舗装を許す。
    if (tramBlocks(route, s0, s1, l0, l1, road, !!allowShichidoRoad)) return true;
    for (const st of route.stations) {
      if (s1 < st.platform.from - stationPad || s0 > st.platform.to + stationPad) continue;
      if (road && st.name === '七道' && elevated(s) && shichidoCrossing &&
          s >= shichidoCrossing.s0 && s <= shichidoCrossing.s1 &&
          (l0+l1)/2 >= shichidoCrossing.l0 && (l0+l1)/2 <= shichidoCrossing.l1) continue;
      // 相対式の2駅では、中央の駅舎・広場とホームの裏柵の外を通る地図上の側道は残す。
      if (road && !st.structure && (st.name === '忠岡' || st.name === '春木') && g >= 8 &&
          (sd > 0 || Math.abs((st.platform.from + st.platform.to) / 2 - s) > 25)) continue;
      if (g < (elevated(s) ? 12 : st.loop ? 44 : 24)) return true;
    }
    return false;
  };

  // 世界座標の向き: s 方向に対し角度 a（s 軸から lat 軸へ）の方向ベクトル
  const dirAt = (s: number, a: number) => {
    const t = track.trackAt(s), fx = Math.sin(t.phi), fz = -Math.cos(t.phi);
    return { x: Math.cos(a) * fx + Math.sin(a) * t.rx, z: Math.cos(a) * fz + Math.sin(a) * t.rz };
  };
  const clampS = (s: number) => Math.max(route.extent.from, Math.min(route.extent.to, s));
  /** 川の溝を除いた地面の標高（建物・道路・木は川の溝の外に置くので、これが地面の高さ） */
  const ground = (s: number) => T.dryY(clampS(s));

  // 川（橋の下の溝と、OSM の水面に沿った溝。terrain.ts / river.ts）と OSM の水面: 建物・木を置かない
  const smooth01 = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
  /** 外接矩形（半幅 hs, hl）の周りが川の溝・水面から 3m 以内か */
  const nearRiver = (s: number, lat: number, hs: number, hl: number) => {
    for (const ds of [-hs, 0, hs]) for (const dl of [-hl, 0, hl]) if (T.riverNear(clampS(s + ds), lat + dl, 3)) return true;
    return false;
  };
  /** 線路をくぐる道路の掘り下げ（world/underpass.ts）の範囲から margin [m] 以内か */
  const underNear = (s: number, lat: number, m: number) => {
    for (const ds of [-m, 0, m]) for (const dl of [-m, 0, m]) if (T.cutDepth(clampS(s + ds), lat + dl) > .05) return true;
    return false;
  };
  const inPolyF = (pts: number[], ps: number, pl: number) => {
    let c = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const si = pts[i], li = pts[i + 1], sj = pts[j], lj = pts[j + 1];
      if ((li > pl) !== (lj > pl) && ps < (sj - si) * (pl - li) / (lj - li) + si) c = !c;
    }
    return c;
  };
  /** 面の外接矩形つき（判定を速く） */
  const bounded = (type:string,pts:number[]) => {
    let s0 = Infinity, s1 = -Infinity, l0 = Infinity, l1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { s0 = Math.min(s0, pts[i]); s1 = Math.max(s1, pts[i]); l0 = Math.min(l0, pts[i + 1]); l1 = Math.max(l1, pts[i + 1]); }
    return { type, pts, s0, s1, l0, l1 };
  };
  const polys = data.areas.map(x => bounded(x[0] as string,x[1] as number[]));
  const inArea = (ps: number, pl: number, types?: Set<string>) => polys.some(q => (!types || types.has(q.type)) && ps >= q.s0 && ps <= q.s1 && pl >= q.l0 && pl <= q.l1 && inPolyF(q.pts, ps, pl));
  const NOFILL = new Set(['water', 'park', 'wood', 'grass', 'pitch', 'school', 'grave', 'shrine', 'lot']);
  const wakayama = wakayamaParking(ctx, data);
  const forecourt = stationForecourts(ctx, T);
  const parkingAreas = polys.filter(q => q.type === 'lot');
  const guidedLot = wakayama ? polys.filter(q => q.pts === wakayama.lot) : [];
  const waterPolys = polys.filter(q => q.type === 'water');
  // 建物・樹木の中心だけでなく、足元の外接矩形が水面に入る場合も除外する。
  // OSM の川は細長い面が多く、中心や四隅だけの判定では面を横切る建物を取りこぼす。
  const waterFootprint = (s: number, l: number, hs: number, hl: number, areas = waterPolys) => {
    const s0 = s - hs, s1 = s + hs, l0 = l - hl, l1 = l + hl;
    const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
      if (Math.max(ax, bx) < Math.min(cx, dx) || Math.min(ax, bx) > Math.max(cx, dx) || Math.max(ay, by) < Math.min(cy, dy) || Math.min(ay, by) > Math.max(cy, dy)) return false;
      const ab = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), ad = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
      const cd = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), cb = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      return ab * ad <= 0 && cd * cb <= 0;
    };
    return areas.some(q => {
      if (s1 < q.s0 || s0 > q.s1 || l1 < q.l0 || l0 > q.l1) return false;
      if (inPolyF(q.pts, s, l) || inPolyF(q.pts, s0, l0) || inPolyF(q.pts, s0, l1) || inPolyF(q.pts, s1, l0) || inPolyF(q.pts, s1, l1)) return true;
      // 水面の頂点が矩形内にある場合に加え、矩形の辺を水面の辺が貫く場合も拾う。
      for (let i = 0; i < q.pts.length; i += 2) if (q.pts[i] >= s0 && q.pts[i] <= s1 && q.pts[i + 1] >= l0 && q.pts[i + 1] <= l1) return true;
      for (let i = 0, j = q.pts.length - 2; i < q.pts.length; j = i, i += 2) {
        const ax = q.pts[j], ay = q.pts[j + 1], bx = q.pts[i], by = q.pts[i + 1];
        if (cross(ax, ay, bx, by, s0, l0, s1, l0) || cross(ax, ay, bx, by, s1, l0, s1, l1) ||
            cross(ax, ay, bx, by, s1, l1, s0, l1) || cross(ax, ay, bx, by, s0, l1, s0, l0)) return true;
      }
      return false;
    });
  };

  // 建物を置く前に、踏切と道路のずれを補正した実際の舗装範囲を確定する。
  let nR = 0;
  const approaches: RoadApproaches = new Map();
  const gates = crossingSpans(ctx), middle = (L0 + L1) / 2;
  for (const { c } of gates) approaches.set(c.id, [false, false]);
  const lanes: Street[] = [];
  const passages=southPassages(ctx);
  const kix = bridge && route.stations.find(st=>st.name==='関西空港');
  const kixCenter=kix?(kix.platform.from+kix.platform.to)/2:0;
  const shopping = landmarkReservations(route).filter(z => z.kind === 'sakai-platplat');
  for (const r of data.roads) {
    const cls = r[0] as number, w = drawnRoadWidth(cls, r[1] as number);
    const pts = keepShoppingAccessOutside(r[3] as number[], w, shopping);
    if (pts.length < 4) continue;
    // 掘割の中心線と同一の道路が函渠内にある部分だけは、地上の駅・構内用マスクで切らない。
    const tunnel = pts === data.tunnelRoad;
    // 高架の下を通る道路はそのまま。地上の線路を横切る所（踏切は crossings.ts）・駅前・タワーの敷地では切る
    const pieces: number[][] = []; let cur: number[] = [];
    const survey=passages&&cls<=2&&w>=8?[] as number[]:undefined;
    const junctions = new Set<typeof gates[number]>();
    for (let i = 2; i < pts.length; i += 2) {
      const s0 = pts[i - 2], l0 = pts[i - 1], s1 = pts[i], l1 = pts[i + 1];
      if ((l0 < middle) === (l1 < middle)) continue;
      const s = s0 + (s1 - s0) * (middle - l0) / (l1 - l0);
      if (elevated(s) || T.cutDepth(s, middle) > 1) continue;
      let nearest: typeof gates[number] | undefined, distance = 55;
      for (const gate of gates) {
        const d = Math.abs(s - gate.c.s);
        if (d < distance && !!gate.c.foot === (cls === 4)) { nearest = gate; distance = d; }
      }
      if (nearest) junctions.add(nearest);
    }
    const nearbyGates = [...junctions];
    const nagai = shichido && r[2]==='長居公園通' ? shichido.mapS(3730) : undefined;
    // These two longitudinal streets are outside the four elevated
    // tracks. Keep their actual OSM endpoints through the tram mask.
    const flank=shichido&&cls===3&&[3743.9,5592.3,5445.6].some(start=>
      pts.some((x,i)=>i%2===0&&Math.abs(x-shichido.mapS(start))<.01));
    const sample = (ps: number, pl: number) => {
      survey?.push(ps,pl);
      const g = gap(ps, pl);
      const atGate = g < 28 && nearbyGates.some(({ c, lo, hi }) => Math.abs(c.s - ps) < 58 && pl > lo - 10 && pl < hi + 10);
      if (tunnel && T.cutDepth(clampS(ps), pl) > 3.5) { cur.push(ps, pl); return; }
      // The mapped road crosses below all four tracks, including the
      // extra tracks which the generic tram mask treats as ground level.
      const sideRoad=flank&&shichido&&groundRange(shichido,ps)&&
        (pl-shichido.mapL(20))*(pl-shichido.mapL(42))<=0;
      // Both JR and Nankai are elevated here. The road mask used for
      // street-level extra tracks would otherwise cut every underpass.
      const underNamba=nambaRoads&&ps>=nambaRoads[0]&&ps<=nambaRoads[1];
      if((underNamba||sideRoad||nagai!==undefined&&Math.abs(ps-nagai)<32&&Math.abs(pl)<37)&&
         T.trackY(ps)-T.terrainY(ps,pl)>7.5&&!inReserved(ps-1,ps+1,pl-1,pl+1,true)){
        cur.push(ps,pl);return;
      }
      // The grade-separated parking approach is drawn by buildKixStation.
      const ds=(ps-kixCenter)*(bridge?.islandAtStart?-1:1);
      const lat=bridge?.islandAtStart?4-pl:pl;
      const onCut=kix&&ds>=-955&&ds<-180&&lat>-10-14*THREE.MathUtils.smoothstep(ds,-740,-370)-w/2
        &&lat<14+19*THREE.MathUtils.smoothstep(ds,-780,-290)+w/2;
      const bad = onCut || (fieldContains(ctx,ps,pl) && !atGate) || underHill(ps, pl) || inSea(ps, pl, 2) || (!elevated(ps) && (atGate || g < w / 2 + 3) && T.cutDepth(clampS(ps), pl) < 1) || blocked(ps - 1, ps + 1, pl - 1, pl + 1, Math.max(0, g - w / 2), true) || inReserved(ps - 1, ps + 1, pl - 1, pl + 1, true);
      if (bad) { if (cur.length >= 4) pieces.push(cur); cur = []; } else cur.push(ps, pl);
    };
    sample(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) {
      const s0 = pts[i - 2], l0 = pts[i - 1], s1 = pts[i], l1 = pts[i + 1];
      // 長い直線は両端が線路の外にある。線路際だけ途中も調べ、踏切のない路面をレールに重ねない。
      if (Math.min(l0, l1) < L1 + 32 && Math.max(l0, l1) > L0 - 32) {
        const count = Math.ceil(Math.hypot(s1 - s0, l1 - l0) / 3);
        for (let j = 1; j < count; j++) {
          const lat = l0 + (l1 - l0) * j / count;
          if (lat > L0 - 32 && lat < L1 + 32) sample(s0 + (s1 - s0) * j / count, lat);
        }
      }
      sample(s1, l1);
    }
    if (cur.length >= 4) pieces.push(cur);
    if(survey&&pieces.length>1)passages?.collect(survey,pieces,w,cls,(s,l)=>
      T.trackY(s)-T.terrainY(s,l)>7.5&&!inReserved(s-1,s+1,l-1,l+1,true)&&
      !underNear(s,l,w/2)&&!T.riverNear(s,l,w/2));
    for (const pc of pieces) {
      let first = w, last = w;
      for (const head of [true, false]) {
        const i = head ? 0 : pc.length - 2, ps = pc[i], pl = pc[i + 1];
        const side = pl < middle ? 0 : 1;
        for (const { c, lo, hi } of junctions) {
          const edge = side === 0 ? lo : hi;
          if (Math.abs(pl - edge) > w + 10 || Math.abs(ps - c.s) > 58) continue;
          // 道路が線路へ向かう端だけを踏切へつなぐ。
          const innerLat = pc[i + (head ? 3 : -1)];
          if (Math.abs(innerLat - middle) <= Math.abs(pl - middle)) continue;
          joinCrossing(pc, head, c.s, edge, side === 0 ? -1 : 1);
          if (head) first = c.roadWidth ?? 6; else last = c.roadWidth ?? 6;
          approaches.get(c.id)![side] = true;
          break;
        }
      }
      lanes.push({ pc, cls, w, first, last });
    }
    nR++;
  }

  linkSplitCrossings(lanes, gates, approaches, (s, l, width) => {
    const h = width / 2;
    return !elevated(s) && Math.abs(T.trackY(s) - ground(s)) < .5 && gap(s, l) >= 3.5 &&
      // 取付部は線路に直角。幅は s 方向だけで、横位置には本線の建築限界を二重に足さない。
      !nearLine(s - h, s + h, l - 1, l + 1) && !inReserved(s - h, s + h, l - 1, l + 1, true) &&
      !blocked(s - h, s + h, l - 1, l + 1, gap(s, l) - 1, true) &&
      !inSea(s, l, h) && !underHill(s, l) && !underNear(s, l, h) && !T.riverNear(s, l, h);
  });

  stabilizeGroundStreets(lanes, gates, (s, l, width) => {
    const h = width / 2 + .3;
    const g = gap(s, l);
    // Joins are at grade only. Keep all rail, station and landmark clearances.
    return (elevated(s) || g >= h + 3) && !inReserved(s - h, s + h, l - h, l + h, true) &&
      !blocked(s - 1, s + 1, l - 1, l + 1, g - h, true) &&
      !inSea(s, l, h) && !underHill(s, l) && !underNear(s, l, h) && !T.riverNear(clampS(s), l, h);
  });

  // 敷地・線路・川・立体交差は元の保護範囲を維持する。駅の外側に設定した
  // 12mの一律バッファーだけを、確認した踏切進入路の幅に置き換える。
  const parkingTypes = new Set(['lot']);
  restoreCrossingStreets(lanes, gates, approaches, (s,l,hs,hl) => {
    const h = Math.max(hs,hl);
    return !elevated(s) && gap(s,l) > hl + 3 && !nearLine(s-hs,s+hs,l-hl,l+hl) &&
      !inReserved(s-hs,s+hs,l-hl,l+hl,true) &&
      !blocked(s-hs,s+hs,l-hl,l+hl,gap(s,l)-hl,true,0) &&
      !underHill(s,l) && !underNear(s,l,h) && !inSea(s,l,h) &&
      !T.riverNear(s,l,h) && !waterFootprint(s,l,hs,hl);
  }, (s,l) => inArea(s,l,parkingTypes));

  // ================= 建物 =================
  const airportZone = (s: number) => !!bridge && s >= bridge.from - (bridge.islandAtStart ? 2800 : 2700)
    && s <= bridge.to + (bridge.islandAtStart ? 2700 : 2800);
  const pilotStreets = district && makeTadaokaStreets(ctx, district, K, approaches);
  const port = portFork(lanes, data.highways ?? []);
  if (port) lanes.splice(lanes.indexOf(port.lane),1); // V字の2枝は下の高架モジュールで合流させる
  const streets = buildRoadCollisionIndex([
    ...pilotStreets?.roads ?? [],
    ...lanes.map(({ pc, cls, w }) => [cls, w, '', pc]),
    ...gates.map(({ c, lo, hi }) => [c.foot ? 4 : 3, c.roadWidth ?? 6, '', [c.s, lo - 18, c.s, hi + 18]]),
  ]);
  const airportRoadCollision = bridge ? buildRoadCollisionIndex([
    ...airportHighwayRows(data, bridge).filter(r => airportZone((r[3] as number[])[0])), ...airportLinkRoads(route),
  ]) : null;
  const approachDecks=bridge?buildAirportApproach(ctx):undefined;
  const viaducts = buildViaducts(ctx, port?.rows ?? data.highways ?? [], K.chunks, {
    approachDecks,
    port,
    ground, gap, nearLine, inReserved, underNear, streets, surfaceStreets: lanes,
  });
  const roadNear0 = buildRoadIndex(data), onRoad = streets.point;
  const parcelLanes = [...lanes, ...gates.map(({ c, lo, hi }) => {
    const w = (c.roadWidth ?? 6) + 1.4;
    return { pc: [c.s, lo - 10, c.s, hi + 10], cls: 0, w, first: w, last: w };
  })];
  const frontage = streetFrontages(lanes);
  const projectedStreets = physicalStreetIndex(parcelLanes, (s, l) => track.at(s, l, 0));
  const roadBlocksFootprint = (s: number, l: number, w: number, d: number, a: number) => {
    const p = track.at(s, l, 0), axis = dirAt(s, a);
    return projectedStreets.intersectsBuilding(p.x, p.z, w, d, Math.atan2(axis.z, axis.x));
  };
  // 空き地の補い: OSM の建物・道路・面のない所に、線路沿いの住宅を間をあけて置く（密集させすぎない）
  const occ = new Set<string>();
  const C8 = 8, ck = (s: number, l: number) => `${Math.floor(s / C8)},${Math.floor(l / C8)}`;
  /** 置ける建物か（線路・専用モジュールの敷地・駅前・川・道路を避ける） */
  const placeable = (row: number[]) => {
    const [s, lat, len, wid, angDeg] = row;
    if (s < S0 || s > S1 || underHill(s, lat) || district?.within(s, Math.hypot(len, wid) / 2 + 3)) return false;
    const a = angDeg * Math.PI / 180, half = Math.max(len, wid) / 2, g = gap(s, lat);
    // 線路（本線・ホーム・分かれていく線路・入出庫線）との離隔: 建物の外形の s 方向・横方向の張り出しで測る
    const hs = (len * Math.abs(Math.cos(a)) + wid * Math.abs(Math.sin(a))) / 2, hl = (len * Math.abs(Math.sin(a)) + wid * Math.abs(Math.cos(a))) / 2;
    if (g < hl + 4) return false; // 本線群の帯にかかる
    if (route.cuttings?.some(c => {
      if (s + hs < c.from || s - hs > c.to) return false;
      const [lo, hi] = span(s), wall = (c.side < 0 ? lo : hi) + c.side * (c.offset ?? 6.5);
      const distance = (lat - wall) * c.side;
      return distance + hl >= 0 && distance - hl <= CUTTING_BANK_WIDTH;
    })) return false; // 法面と敷地が重なる建物を避ける
    if ((bridge || sea) && (inSea(s, lat, 3) || inSea(s + hs, lat + hl, 3) || inSea(s - hs, lat - hl, 3) || inSea(s + hs, lat - hl, 3) || inSea(s - hs, lat + hl, 3))) return false; // 海の上
    if (nearLine(s - hs, s + hs, lat - hl, lat + hl)) return false;
    if (inReserved(s - hs, s + hs, lat - hl, lat + hl)) return false;
    if (blocked(s - half, s + half, lat - half, lat + half, g)) return false;
    if (guidedLot.length && waterFootprint(s, lat, hs, hl, guidedLot)) return false;
    if (nearRiver(s, lat, hs, hl) || waterFootprint(s, lat, hs, hl)) return false; // 川・池の上
    if (underNear(s, lat, Math.max(hs, hl) + 2)) return false; // 線路をくぐる道路の掘り下げ
    // 桁の下に収まる低い建物は残し、梁・柱・桁と実際に干渉する建物は補完住宅も含めて除く。
    const eaves = g < NEAR ? 2.8 : 1;
    if (viaducts.obstructs(s, lat, Math.max(3, len) + eaves, Math.max(3, wid) + eaves, a, buildingRoof(row, g < NEAR))) return false;
    // 遠景を含め、建物の壁・軒先を描かれた道路面から外す。固有のランドマークは
    // 専用モデル・予約区画で処理し、この一般建物の間引きには巻き込まない。
    const w = Math.max(3, len) + (g < NEAR ? 1.5 : .85);
    const d = Math.max(3, wid) + (g < NEAR ? 1.5 : .85);
    if (forecourt(s,lat,w,d,a) || roadBlocksFootprint(s, lat, w, d, a)) return false;
    return !(airportRoadCollision && airportZone(s) && airportRoadCollision.intersectsBuilding(s, lat, w, d, a));
  };
  const osmB = data.buildings.filter(placeable);
  for (const bd of osmB) {
    // 建物の外形（向きのある長方形）＋ 2m
    const a = bd[4] * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), hu = bd[2] / 2 + 2, hv = bd[3] / 2 + 2;
    for (let u = -hu; u <= hu + .01; u += Math.min(C8 / 2, hu)) for (let v = -hv; v <= hv + .01; v += Math.min(C8 / 2, hv)) occ.add(ck(bd[0] + u * ca - v * sa, bd[1] + u * sa + v * ca));
  }
  const filler: number[][] = [];
  {
    const fallbackPlots=createRng(777);
    for (const sd of [-1, 1]) for (let cs = S0 + 6; cs < S1; cs += 12) {
      const frnd=streams?.lot(cs)??fallbackPlots;
      if (route.noInfill?.some(z => cs > z.from && cs < z.to)) continue; // 山あい・海上橋は補完住宅を置かない
      const [lo, hi] = span(cs);
      for (let d = 13; d < 200; d += 12.5) {
        const cl = sd < 0 ? lo - d : hi + d;
        const front = frontage(cs, cl);
        // 沿道に並べて、道路と無関係な碁盤目の家は線路際の背景に限る。
        const p = front ? (d < 85 ? .77 : .53) : d < 42 ? .16 : .04;
        if (frnd() > p) continue;
        let free = true;
        for (const [ds, dl] of [[0, 0], [-5, -4], [5, -4], [-5, 4], [5, 4]]) {
          if (occ.has(ck(cs + ds, cl + dl)) || roadNear0(cs + ds, cl + dl)) { free = false; break; }
        }
        if (!free || inArea(cs, cl, NOFILL)) continue;
        const apt = frnd() < (d < 60 ? .14 : .08);
        const w = apt ? 14 : 8 + frnd() * 2.5, dep = apt ? 9 : 7 + frnd() * 2;
        const angle = front?.angle ?? 0, setBack = dep / 2 + 2.5 + (Math.floor(cs / 51) % 2 ? 1.4 : .4);
        const shift = front && Math.abs(front.offset) - front.half < 15 ? (front.side * (front.half + setBack) - front.offset) * .62 : 0;
        const ns = cs - Math.sin(angle) * shift + (frnd() - .5) * 1.3;
        const nl = cl + Math.cos(angle) * shift + (frnd() - .5) * 1.3;
        const row = [ns, nl, w, dep, angle * 180 / Math.PI, apt ? 3 : 2, (apt ? 'a' : 'h').charCodeAt(0)];
        const footprint = [[0, 0], [-w / 2, -dep / 2], [w / 2, -dep / 2], [-w / 2, dep / 2], [w / 2, dep / 2]].map(([x, z]) => ck(ns + x * Math.cos(angle) - z * Math.sin(angle), nl + x * Math.sin(angle) + z * Math.cos(angle)));
        if (footprint.some(k => occ.has(k)) || !placeable(row)) continue;
        const dx = (w*Math.abs(Math.cos(angle)) + dep*Math.abs(Math.sin(angle))) / 2;
        const dl = (w*Math.abs(Math.sin(angle)) + dep*Math.abs(Math.cos(angle))) / 2;
        if (waterFootprint(ns,nl,dx,dl,parkingAreas)) continue;
        // アパートの外廊下と手すりは壁から約1.41m張り出す (town-jp.ts)。
        // 通常の道路余白0.75mでは足りない場合、補完住宅の奥行きだけを詰める。
        // 元の敷地と乱数列を温存し、隣の街区の並びや地図上の建物は変えない。
        if (apt && roadBlocksFootprint(ns, nl, w + 1.5, dep + 3, angle)) row[3] -= 1.5;
        filler.push(row);
        for (const k of footprint) occ.add(k);
      }
    }
  }
  // 建物の登録がない学校の敷地には校舎（4階の横長の棟）を1棟置く
  for (const q of polys) {
    if (q.type !== 'school' || (q.s1 - q.s0) * (q.l1 - q.l0) < 3000) continue;
    if (data.buildings.some(b => b[0] > q.s0 && b[0] < q.s1 && b[1] > q.l0 && b[1] < q.l1 && inPolyF(q.pts, b[0], b[1]))) continue;
    // 線路から遠い側の端寄り（校庭を線路側に残す）
    const cs = (q.s0 + q.s1) / 2, far = Math.abs(q.l0) > Math.abs(q.l1) ? q.l0 + 12 : q.l1 - 12;
    if (!inPolyF(q.pts, cs, far)) continue;
    const row = [cs, far, Math.min(70, (q.s1 - q.s0) * .7), 13, 0, 4, 'p'.charCodeAt(0)];
    if (placeable(row)) filler.push(row);
  }
  wakayama?.draw(K.chunks, ground, (s,l,a) => {
    const ds = Math.cos(a) * 2.6, dl = Math.sin(a) * 2.6;
    return [-1,1].every(i => [-1,1].every(j => inPolyF(wakayama.lot,
      s + i * ds - j * Math.sin(a) * 1.4, l + i * dl + j * Math.cos(a) * 1.4))) &&
      !streets.intersectsBuilding(s,l,5.2,2.75,a) && !viaducts.obstructs(s,l,5.2,2.75,a,2);
  });
  // 開発時の確認用: ある位置に建物を置かない理由
  if (import.meta.env?.DEV) (globalThis as any).__osmWhy = (s: number, l: number) => ({ g: gap(s, l), near: nearLine(s - 4, s + 4, l - 4, l + 4), reserved: inReserved(s - 4, s + 4, l - 4, l + 4), blocked: blocked(s - 4, s + 4, l - 4, l + 4, gap(s, l)), occ: occ.has(ck(s, l)), road: roadNear0(s, l), areas: polys.filter(q => s >= q.s0 && s <= q.s1 && l >= q.l0 && l <= q.l1 && inPolyF(q.pts, s, l)).map(q => q.type) });
  const pilot = supportsSceneryPilot(route.id);
  const approvedSuburban = route.id === 'shiokaze' || route.id === 'shiokaze-up';
  const cityBlock = pilot && !approvedSuburban ? collectCityBlocks(ctx) : undefined;
  // 複々線・支線と分岐器を含め、道路や配電線の両端だけでなく区間全体を検査。
  // 高架下を抜ける道路はそのまま。駅・車庫・JRの交差部などでは動く車や電線を省略する。
  const clearSpan = pilot && !approvedSuburban ? (s0: number, l0: number, s1: number, l1: number, pad: number) => {
    const a = Math.min(s0, s1) - pad, b = Math.max(s0, s1) + pad;
    const l = Math.min(l0, l1) - pad, r = Math.max(l0, l1) + pad;
    // 取付路の桁下で高さを確保できない部分には、地上を走る車を入れない。
    return !viaducts.obstructs((a + b) / 2, (l + r) / 2, b - a, r - l, 0, 3.5) &&
      !nearLine(a, b, l, r) && !inReserved(a, b, l, r) &&
      !T.nearCrossing((a + b) / 2, (b - a) / 2 + 12);
  } : undefined;
  if (district && pilotStreets) {
    pilotStreets.activate(clearSpan ?? (() => true));
    nR += pilotStreets.roads.length;
  }
  const utilityPoles = pilot ? collectUtilityPoles(ctx, (s, l) => {
    const g = gap(s, l);
    const allowed = g > 8 && !onRoad(s, l) && !occ.has(ck(s, l)) &&
      !nearLine(s - 1, s + 1, l - 1, l + 1) && !T.nearCrossing(s, 12) &&
      !inReserved(s - 1, s + 1, l - 1, l + 1) && !blocked(s - 1, s + 1, l - 1, l + 1, g) &&
      !underNear(s, l, 2) && !inSea(s, l, 2) && !T.riverNear(s, l, 2) && !waterFootprint(s, l, 1, 1);
    return allowed && !viaducts.obstructs(s, l, 2.4, 2.4, 0, 11) ? T.terrainY(s, l) : undefined;
  }, clearSpan, streams?.poles) : undefined;
  // 建物を置けても、敷地の端が線路・橋脚・用水路・校庭などにかかる場合は地表を残す。
  const footprints = [...osmB, ...filler];
  const buildings = hamaderaFrame.has(route)
    ? footprints.filter(([s,l,len,w])=>!fieldLot(ctx,s,l,len,w))
    : footprints;
  const corners=cornerClearance(ctx,lanes);
  const restored=compactLots(ctx,data.buildings,buildings,row=>{
    const [s,l,w,d,angle,levels]=row;
    if(!placeable(row)||corners?.(s,l,w,d,angle*Math.PI/180)||inArea(s,l,NOFILL)||Math.abs(T.terrainY(s,l)-ground(s)-T.reliefY(s,l))>.07)return false;
    return !viaducts.obstructs(s,l,w,d,angle*Math.PI/180,levels*3.14+3);
  });
  for(const row of restored)buildings.push(row);
  const occupiedAreas = new Map<number, typeof polys>();
  for (const q of polys) if (NOFILL.has(q.type)) {
    for (let i = Math.floor((q.s0 - 40) / 64); i <= Math.floor((q.s1 + 40) / 64); i++) {
      const a = occupiedAreas.get(i);
      if (a) a.push(q); else occupiedAreas.set(i, [q]);
    }
  }
  const empty: typeof polys = [];
  const osaka=installOsakaSouth(ctx,buildings,(s,l)=>inArea(s,l,NOFILL),(s,l)=>ground(s)+T.reliefY(s,l));
  const drawnLots=osaka?.lots??buildings;
  if(osaka)for(const {x,y,z,angle,s,l,w,d} of osaka.shadows){
    if(gap(s,l)>=NEAR)continue;
    const b=K.shadowChunks.at(s);
    // M() returns a shared temporary. Compose the contact sheet once so
    // another call cannot overwrite a retained parent transformation.
    b.parent=null;
    b.add('shadow',P.plane,M(x,y+.025,z,angle,w+3,d+3,1,-Math.PI/2));
  }
  const parcels = buildParcels(ctx, K.chunks, buildings, parcelLanes, (s, l, hs, hl) => {
    const s0 = s - hs, s1 = s + hs, l0 = l - hl, l1 = l + hl;
    if (nearLine(s0, s1, l0, l1) || inReserved(s0, s1, l0, l1) || blocked(s0, s1, l0, l1, gap(s,l) - hl)) return false;
    if (viaducts.obstructs(s, l, hs * 2, hl * 2, 0, 1.4)) return false;
    if (airportZone(s) || underHill(s, l) || route.noInfill?.some(z => s0 < z.to && s1 > z.from)) return false;
    if (route.cuttings?.some(c => s0 < c.to && s1 > c.from && gap(s,l) - hl < (c.offset ?? 6.5) + CUTTING_BANK_WIDTH)) return false;
    if (inSea(s, l, Math.max(hs, hl)) || underNear(s, l, Math.max(hs, hl)) || nearRiver(s, l, hs, hl)) return false;
    return !waterFootprint(s, l, hs, hl, occupiedAreas.get(Math.floor(s / 64)) ?? empty);
  }, ground, (s, l) => l < 2 ? span(s)[0] - 5.2 : span(s)[1] + 5.2,
    (x, z, len, wid, angle) => projectedStreets.intersectsBuilding(x, z, len, wid, angle),osaka);
  if (import.meta.env?.DEV) (globalThis as any).__parcels = parcels;
  let nB = drawnLots.length-buildings.length;
  if (district && pilotStreets) nB += makeTadaokaBlocks(ctx, district, pilotStreets, K, trees, viaducts);
  const reliefBudget=new Map<number,number>();
  const line=lineOf(route.id)?.id;
  const midriseRows:MidriseEntry[]=[];
  const excludedLots=new Set(['school','shrine','grave','water','wood','park','pitch','lot']);
  if(materialFacades&&(line==='shiokaze'||line==='airport')){
    for(const row of osmB){
      const [s,lat,len,wid,,lv,tc]=row, g=gap(s,lat), type=String.fromCharCode(tc);
      const origin=midriseOrigin(row);
      if(!origin||g<12||g>105)continue;
      const nearStation=g<49&&route.stations.some(st=>s>st.platform.from-35&&s<st.platform.to+35);
      const kind=midriseKind(type,len,wid,lv,g,nearStation);
      if(!kind || (type==='a'&&residentialCandidate(type,len,wid,lv,g)) || inArea(s,lat,excludedLots))continue;
      midriseRows.push({row,origin,kind,gap:g});
    }
  }
  const copings=apartmentCopings(ctx);
  const midrises=chooseMidrises(midriseRows);
  const southern=southHomes(route), portFrame=sectionFrame(misakiWakayamako,route);
  const lots=new Map<number,ReturnType<typeof southFixtures>>();
  // Consume the exact same local furniture random sequence when the visual
  // building is replaced. Discard only its triangles, not subsequent seeds.
  const northFrame=northSection(northBase,route);
  const n0=northFrame?.mapS(110)??0,n1=northFrame?.mapS(9910)??0;
  const hakotsukuriBank=sectionFrame(izumisanoMisaki,route);
  const gardenFrame=southAtlas(ctx)&&hakotsukuriBank;
  const mappedGardens = DATASETS.flatMap(({base}) => {
    const plots = (gardenPlots as Record<string,number[][]>)[base.id];
    const frame = plots && sectionFrame(base, route);
    return frame ? [{plots,frame}] : [];
  });
  const eaveCheck=corners&&frontageCheck(ctx,buildings,restored);
  const neighbours=northNeighbours(ctx,drawnLots,!!gardenFrame || !!mappedGardens.length);
  const originalLots=osaka?northNeighbours(ctx,buildings):neighbours;
  const aprons:{s:number,l:number,u:number,v:number}[]=[];
  const occupiedYard=(s:number,l:number,u:number,v:number)=>
    aprons.some(t=>Math.abs(s-t.s)<u+t.u&&Math.abs(l-t.l)<v+t.v);
  function courtyard(s:number,l:number,a:number,w:number,d:number,sd:number,h:number,y:number,side=false){
    if(!gardenFrame||T.nearCrossing(s,14)||T.nearStation(s,12)||T.structureAt(s,7))return;
    const swap=(Math.abs(Math.sin(a))>.7071)!==side,angle=swap?a+Math.PI/2:a;
    const face=side?(gardenFrame.rev?-1:1)*Math.sign(Math.sin(angle)):-sd*Math.sign(Math.cos(angle)),width=(swap?d:w)*.97;
    const c=Math.cos(angle),t=Math.sin(angle);
    for(const depth of [3.4,2.45,1.85]){
      const r=face*((swap?w:d)/2+depth/2+.1);
      const q=s-r*t,b=l+r*c;
      const u=(width*Math.abs(c)+depth*Math.abs(t))/2,v=(width*Math.abs(t)+depth*Math.abs(c))/2;
      if(gap(q,b)-v<5.2||occupiedYard(q,b,u,v)||underHill(q,b)||underNear(q,b,v)||inSea(q,b,v)||
         inReserved(q-u,q+u,b-v,b+v)||nearLine(q-u,q+u,b-v,b+v)||blocked(q-u,q+u,b-v,b+v,gap(q,b)-v)||
         nearRiver(q,b,u,v)||waterFootprint(q,b,u,v,occupiedAreas.get(Math.floor(q/64))??empty)||
         forecourt(q,b,width,depth,angle)||neighbours([q,b,width,depth,angle*180/Math.PI])||
         roadBlocksFootprint(q,b,width+.25,depth+.10,angle)||viaducts.obstructs(q,b,width,depth,angle,2)||
         [-.5,0,.5].some(i=>[-.5,0,.5].some(j=>{
           const x=q+i*width*c-j*depth*t,z=b+i*width*t+j*depth*c;
           return inArea(x,z,NOFILL)||Math.abs(T.terrainY(x,z)-y)>.055;
         })))continue;
      const p=track.at(q,b,0),axis=dirAt(q,angle+Math.PI/2);
      lots.get(Math.floor(s/240))!.yard(h>.51,p.x,y,p.z,Math.atan2(face*axis.x,face*axis.z),width,depth);
      aprons.push({s:q,l:b,u,v});
      break;
    }
  }

  // Preserve mapped land uses. Two-bay aprons in residual spaces only,
  // with the fence at the back and a clear access side.
  if(northFrame){
    const f=northFrame;
    // Infill between the oblique apartment footprints and the access
    // lane ending at s=975.5. Remain below yards, paths and streets.
    if(f.inR(946)){
      const s=f.mapS(946),l=f.mapL(-26),p=track.at(s,l,0),y=T.terrainY(s,l);
      northPart(ctx.scene,'CourtBase',M(p.x,y,p.z,-track.trackAt(s).phi+25*Math.PI/180,1,1,1));
    }
  }
  const minato=minatoFrame(route);
  // reserveRoad uses the widest end taper along an entire polyline and a
  // miter multiplier capped at 1.25. Include that width for the new lots.
  const shoulders=minato&&physicalStreetIndex(parcelLanes.filter(({pc})=>
    pc.some((s,i)=>i%2===0&&(Math.abs(minato.physical(s)-9205)<1650||Math.abs(minato.physical(s)-2845)<2985))
  ).map(lane=>{
    const w=Math.max(lane.w,lane.first,lane.last)*1.25;
    return {...lane,w,first:w,last:w};
  }),(s,l)=>track.at(s,l,0));
  const besideRoad=(s:number,l:number,w:number,d:number,a:number)=>{
    const p=track.at(s,l,0), axis=dirAt(s,a);
    return shoulders?.intersectsBuilding(p.x,p.z,w,d,Math.atan2(axis.z,axis.x));
  };
  const roots:THREE.Matrix4[]=[];
  const yards=[];
  if(northFrame)yards.push({
    ranges:[[260,1475],[3295,5915]], rev:northFrame.rev, byMinato:false,
    position:(base:number)=>northFrame.inR(base)&&groundRange(northFrame,northFrame.mapS(base))?northFrame.mapS(base):undefined,
    lateral:(distance:number)=>northFrame.mapL(2+distance)
  });
  if(minato)yards.push({
    ranges:[[272,940],[1130,1900],[2160,3120],[3400,3930],[4050,4730],[5050,5510],[7940,9150],[9460,10530]], rev:minato.dir<0, byMinato:true,
    position:minato.routeS, lateral:(distance:number)=>2+distance*minato.dir
  });
  for(const f of yards){
    const previous=new Map<number,{x:number,z:number,phi:number}>();
    for(const [a,b] of f.ranges)for(let base=a;base<b;base+=7){
      const s=f.position(base);
      const garden=f.byMinato && base<5580;
      if(s===undefined||(!garden&&!elevated(s))||underHill(s,2))continue;
      for(const side of [-1,1]){
        for(const dist of [17,24,31,38,45]){
          const l=f.lateral(side*dist),g=gap(s,l);
          if(g<8||g>41||!occ.has(ck(s,l))&&!occ.has(ck(s,l+side*7))&&!occ.has(ck(s+7,l)))continue;
          // A local garden needs no new access road. Keep sightlines at
          // crossings and leave all reserved school/park parcels intact.
          if(garden && (g>30||hash(base,side)<.49||route.crossings?.some(c=>Math.abs(c.s-s)<38)))continue;
          if(f.byMinato && (besideRoad(s,l,7.1,6.95,0)||
             [-3.5,0,3.5].some(ds=>[-3.5,0,3.5].some(dl=>inArea(s+ds,l+dl)))))continue;
          if(inReserved(s-4,s+4,l-4,l+4)||nearLine(s-4,s+4,l-4,l+4)||underNear(s,l,4)||
             blocked(s-4,s+4,l-4,l+4,g-4)||inSea(s,l,4)||T.riverNear(s,l,4)||
             waterFootprint(s,l,3.3,3.2,polys)||forecourt(s,l,7.1,6.95,0)||
             neighbours([s,l,7.1,6.95,0])||roadBlocksFootprint(s,l,7.1,6.95,0)||
             viaducts.obstructs(s,l,7.1,6.95,0,garden?7:1.5))continue;
          const y=T.terrainY(s,l);
          if([-3,3].some(ds=>[-3,3].some(dl=>Math.abs(T.terrainY(s+ds,l+dl)-y)>.018)))continue;
          const p=track.at(s,l,0);
          // Inner curves shorten the seven-metre pitch. Require separation
          // along the previous bay's actual longitudinal axis.
          const phi=track.trackAt(s).phi,prev=previous.get(side);
          if(prev){
            const d=phi-prev.phi;
            const spacing=Math.abs((p.x-prev.x)*Math.sin(prev.phi)-(p.z-prev.z)*Math.cos(prev.phi));
            if(spacing<3.45*(1+Math.abs(Math.cos(d)))+3.35*Math.abs(Math.sin(d))+.015)continue;
          }
          previous.set(side,{x:p.x,z:p.z,phi});
          if(garden){
            const k=.56+.33*hash(base*3,side+2);
            if(northPart(ctx.scene,'Tree',M(p.x,y,p.z,-phi+(side<0?Math.PI:0),k,k,k),ctx.scene,true)){
              roots.push(M(p.x,y+.073,p.z,0,7*k,7*k,1,-Math.PI/2));
            }
          }else northPart(ctx.scene,'Yard',M(p.x,y,p.z,-phi+(f.rev?Math.PI:0),1,1,1),ctx.scene,f.byMinato);
          break;
        }
      }
    }
  }
  groveContacts(ctx,roots);
  const beds:{s:number,l:number,half:number}[]=[];
  const senshu=midRange(ctx),haruki=northSection(kishiwada,route);
  const south=northSection(izumisano,route);
  if(senshu){
    // Short drainage channels beside developed parcels. Skip river banks,
    // crossing approaches, station forecourts, fields and sloping ground.
    for(let s=senshu.from+4;s<senshu.to-4;s+=4.35)for(const side of [-1,1]){
      // Sparse OSM footprints at the Haruki approach and north of Tsuda.
      // Retain open plots. Use only the edge adjoining the railway.
      const strip=!!(haruki&&Math.abs(s-haruki.mapS(2640))<83||
                     south&&Math.abs(s-south.mapS(1600))<89);
      for(const dist of strip?[10,15,21]:[8,13,19,25]){
        const l=span(s)[side<0?0:1]+side*dist,g=gap(s,l);
        if(!strip&&!occ.has(ck(s,l+side*6))||g<7||inReserved(s-3,s+3,l-1,l+1)||
           nearLine(s-3,s+3,l-1,l+1)||underNear(s,l,3)||blocked(s-3,s+3,l-1,l+1,g-1)||
           inSea(s,l,3)||T.riverNear(s,l,3)||waterFootprint(s,l,2.3,1,polys)||
           forecourt(s,l,4.25,1.7,0)||neighbours([s,l,4.25,1.7,0])||
           roadBlocksFootprint(s,l,4.25,1.7,0)||viaducts.obstructs(s,l,4.25,1.7,0,1.1))continue;
        const y=T.terrainY(s,l);
        if([-2,0,2].some(ds=>[-.6,.6].some(dl=>Math.abs(T.terrainY(s+ds,l+dl)-y)>.01)))continue;
        const p=track.at(s,l,0);
        const garden=dist>8&&Math.floor(s/4.35)%(strip?3:4)===0&&!inReserved(s-3,s+3,l-3,l+3)&&
          !nearLine(s-3,s+3,l-3,l+3)&&!blocked(s-3,s+3,l-3,l+3,g-3)&&
          !waterFootprint(s,l,2.4,2.4,polys)&&!neighbours([s,l,4.3,4.6,0])&&
          !forecourt(s,l,4.3,4.6,0)&&!roadBlocksFootprint(s,l,4.3,4.6,0)&&
          !viaducts.obstructs(s,l,4.3,4.6,0,3.5)&&
          ![-2,0,2].some(ds=>[-2.1,2.1].some(dl=>Math.abs(T.terrainY(s+ds,l+dl)-y)>.016));
        if(northPart(ctx.scene,garden?'Garden':'Border',M(p.x,y,p.z,-track.trackAt(s).phi+(side>0?Math.PI:0),1,1,1))){
          beds.push({s,l,half:garden?2.08:.585});
        }
        break;
      }
    }
  }
  const discarded=new GeoBatch();
  discarded.add=()=>{};
  for (const row of buildings) {
    const rnd=streams?.wall(row[0])??ordinary;
    const [s, lat, len, wid, angDeg, lv0, tc] = row;
    const a = angDeg * Math.PI / 180;
    const type = String.fromCharCode(tc), g = gap(s, lat);
    nB++;
    const lv = Math.min(45, Math.max(1, lv0));
    const sd = lat < (span(s)[0] + span(s)[1]) / 2 ? -1 : 1;
    const p = track.at(s, lat, 0), y = ground(s) + T.reliefY(s, lat);
    // 接道している住宅の正面を道路に向ける。道路の向きとほぼ直角なら線路向きのまま。
    const street = frontage(s, lat);
    const facing = street ? (s - street.s) * -Math.sin(a) + (lat - street.l) * Math.cos(a) : 0;
    const d2 = dirAt(s, a + Math.PI / 2), away = Math.abs(facing) > 2 ? Math.sign(facing) : (sd < 0 ? -1 : 1);
    const ry = Math.atan2(d2.x * away, d2.z * away);
    const parent = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
    const w = Math.max(3, len), d = Math.max(3, wid);
    const near = g < NEAR, detailed = near && !(type === 'i' || type === 'p' || type === 'r' || type === 'g' || w >= 60);
    // 住宅の姿に無理がない a の中層建築だけ。実物件の仕様と主張しない。
    // 線路に面する一面は、固定カメラではなく各建物の位置・向きから決める。
    let reliefFace = -1;
    const budgetKey=Math.floor(s/300), used=reliefBudget.get(budgetKey)??0;
    if(materialFacades && used<9 && residentialCandidate(type,w,d,lv,g)){
      const rail=track.at(s,(span(s)[0]+span(s)[1])/2,0);
      reliefFace=railFacingWall(rail.x-p.x,rail.z-p.z,ry);
      reliefBudget.set(budgetKey,used+1);
    }

    const b = (detailed ? K.detail : K.chunks).at(s);
    // 接地影（近景のみ）
    if (near&&!osaka?.removed.has(row)) { const sb = K.shadowChunks.at(s); sb.parent = parent; sb.add('shadow', P.plane, M(0, .025, 0, 0, w + 4, d + 4, 1, -Math.PI / 2)); }
    b.parent = parent;
    const h = hash(Math.round(s * 7), Math.round(lat * 3));
    const existing=priorBuildingModel(near,type,w,d,lv);
    const local=senshu&&s>=senshu.from&&s<=senshu.to&&g<85&&existing!=='house'&&(type==='a'||type==='c'&&lv>=3);
    const q=minato?.physical(s)??0, byMinato=senshuParcel(q);
    const extra=restored.has(row);
    const city=corners&&urbanFrontage(row,extra,g);
    // Discard only generated houses on the fenced former school grounds.
    // Keep their place in the lot and appearance generators, as at Nansan.
    const inEmi=terminal.emi.length>0 && !midriseOrigin(row) && inPolyF(terminal.emi,s,lat);
    const traced=inEmi || corners&&(eastBlock(ctx,row)||eaveCheck?.onNansan(row));
    const retired=osaka?.removed.has(row)??false;
    const eligible=city||local||(byMinato||northFrame&&(s-n0)*(s-n1)<=0) && g<=123 && (type==='h'||type==='a'||type==='c'&&lv>=3);
    if(retired||traced||eligible){
      const rail=track.at(s,(span(s)[0]+span(s)[1])/2,0);
      const face=railFacingWall(rail.x-p.x,rail.z-p.z,ry);
      // Narrow yards between Suminoe and Kishinosato. Inset only where
      // the full oriented lot would cross another wall or the street.
      // A shallow setback keeps the adjoining roof and fence clear.
      // The rail viaduct gradients do not imply sloping parcels below.
      const compact=!!city||(byMinato?g<(q<5580?62:74):local||!!northFrame&&g<58&&(s-northFrame.mapS(3210))*(s-northFrame.mapS(6010))<=0);
      const fits=(inset:number)=>{
        const u=w-inset*2,v=d-inset*2;
        return u>3&&v>3&&!originalLots(row,inset)&&!viaducts.obstructs(s,lat,u,v,a,Math.max(12,lv*3.1+4))&&
          !(city&&(corners?.(s,lat,u,v,a)||eaveCheck?.blocked(row,inset)))&&!(byMinato&&besideRoad(s,lat,u,v,a))&&!roadBlocksFootprint(s,lat,u,v,a)&&
          (placeFrontage(ctx.scene,parent,city,u,v)||fitHome(ctx.scene,parent,s,g,u,v,lv,type,face,h,byMinato,retired));
      };
      const inSuburb=byMinato&&q<5580;
      const level=!inSuburb||[-.48,.48].every(i=>[-.48,.48].every(j=>
        Math.abs(y-T.terrainY(s+i*w*Math.cos(a)-j*d*Math.sin(a),lat+i*w*Math.sin(a)+j*d*Math.cos(a)))<.08));
      const fitted=traced||eligible&&level&&Math.abs(y-T.terrainY(s,lat))<.09&&(fits(0)||compact&&(fits(.55)||fits(1.05)||(lv>=4&&Math.min(w,d)>=18&&fits(2.5))));
      if(retired||fitted){
        if(extra)continue;
        // Consume the original draws but never enqueue local-space panes
        // from the discarded house at the origin, outside Namba station.
        const previous=()=>K.kit(discarded,rnd,s,type,g,reliefFace,true);
        if(existing==='house')K.house(previous(),Math.min(w,13),Math.min(d,12));
        else if(existing==='apartment')K.apartment(previous(),w,d);
        else if(existing==='mansion')K.mansion(previous(),w,d,lv);
        else if(existing==='shop')K.shop(previous(),w,d);
        else if(g<160&&(type==='a'||type==='c')&&midrises.get(row)?.kind!=='neutral'){
          if(!fitted&&g<82)cityBlock?.(s,parent,w,d,lv,.4+lv*3.1+.7,true);
          for(let j=1;j<Math.min(lv,14);j++)rnd();
        }
        continue;
      }
    }
    if(extra)continue; // A restored parcel never falls through to a larger generic house.
    if(existing==='house') {
      const fit=eaveCheck?.houseScale(row)??1;
      if(fit<1)b.parent=parent.clone().scale(new THREE.Vector3(fit,1,fit));
      let target=b;
      if(type==='h' && g<42 && g>7 && w>=5.4 && w<=13 && d>=6 && d<=12 && southern(s)){
        const group=Math.floor(s/240);
        if(!lots.has(group))lots.set(group,southFixtures(ctx,ctx.scene));
        // Keep the random stream of the previous house for the next lots.
        if(lots.get(group)!.home(h<.39?0:h<.78?1:2,parent,w,d)){
          target=discarded;
          if(gardenFrame&&(s-gardenFrame.mapS(180))*(s-gardenFrame.mapS(17700))<0){
            courtyard(s,lat,a,w,d,sd,h,y);
            if(g<26) courtyard(s,lat,a,w,d,sd,1,y,true);
          }
        }
      }
      K.house(K.kit(target,rnd,s,type,g,reliefFace,target===discarded),Math.min(w,13),Math.min(d,12));
      continue;
    }
    if(existing==='apartment') {K.apartment(K.kit(b,rnd,s,type,g,reliefFace),w,d);continue;}
    if(existing==='shop') {K.shop(K.kit(b,rnd,s,type,g,reliefFace),w,d);continue;}
    if(existing==='mansion') {
      copings?.add(s,g,parent,w+.1,d+.1,.4+lv*2.95+1);
      K.mansion(K.kit(b,rnd,s,type,g,reliefFace),w,d,lv);continue;}
    // 箱と屋根だけ（遠景・大きな建物・工場・社寺・学校）
    const H = type === 'h' ? .35 + lv * 2.8 : type === 'i' ? 6 + lv * 1.5 : .4 + lv * 3.1;
    let wall = type === 'h' ? WALL[Math.floor(h * WALL.length)] : BLOCK[Math.floor(h * BLOCK.length)];
    if (type === 'i') wall = 0xb7bcbd;
    // Emboss only the surviving industrial lots on the port branch. Keep
    // the existing box and gable dimensions; leave the access road clear.
    if (type==='i' && portFrame && g>13 && g<140 && w>=6 && d>=6 && w<=56 && d<=56 &&
        (s-portFrame.mapS(13800))*(s-portFrame.mapS(15240))<0) {
      const group=Math.floor(s/240);
      if(!lots.has(group))lots.set(group,southFixtures(ctx,ctx.scene));
      lots.get(group)!.factory(parent,w,d,H);
    }
    if (type === 'p') wall = 0xe3dfd2;
    if (type === 'r') wall = 0xd9cdb8;
    const finish = pilot && g < 100;
    const midrise=reliefFace<0?midrises.get(row):undefined;
    if(midrise){
      const rail=track.at(s,(span(s)[0]+span(s)[1])/2,0);
      const face=railFacingWall(rail.x-p.x,rail.z-p.z,ry);
      const detail=K.detail.at(s), base=K.chunks.at(s);
      detail.parent=parent;
      base.parent=parent;
      buildTracksideMidrise(detail,w,d,H,lv,face,wall,midrise);
      buildMidriseBase(base,w,d,H,wall,midrise);
      // 用途不明ビルのみ旧切妻を止める。a/c は従来の屋上・既存0面の窓を保持する。
      if(midrise.kind==='neutral')continue;
    }
    // 近中景だけ、既存の箱/屋根をそのまま材質替え。記録の無い開口を追加しない。
    const urban = midriseOrigin(row)?.[0]==='namba';
    const lod1 = materialFacades && (urban ? g<255 && H<84 : g<105 && H<45) && Math.max(w,d)<82;
    const finishType = type==='i'?'factory':type==='c'?'commercial':type==='a'||type==='h'?'house':'other';
    if(midrise) { /* 下地と近距離ディテールは生成済み */ }
    else if (reliefFace>=0) {
      for(let f=0;f<4;f++){
        if(f===reliefFace) { representativeBalcony(b,f,w,d,H,lv,wall,Math.floor(h*37)); continue; }
        const side=f%2===1, sg=f<2?-1:1;
        b.add('buildingMass',P.plane,M(side?sg*w/2:0,H/2,side?0:sg*d/2,
          side?sg*Math.PI/2:sg<0?Math.PI:0,side?d:w,H,1),
          new THREE.Color(wall).multiplyScalar(1.62).getHex(),massTile(2));
      }
      // 箱で描いていた屋上面と外形を保存。追加の構造物は敷地外へ出さない。
      b.add('body',P.plane,M(0,H,0,0,w,d,1,-Math.PI/2),0x94928b);
    } else if (lod1 && finishType!=='other') {
      const tint=new THREE.Color(wall).multiplyScalar(finishType==='house'?1.38:1.52).getHex();
      b.add(finishType==='house'?'photoFacade':'buildingMass',P.boxB,M(0,0,0,0,w,H,d),tint,
        finishType==='house'?photoTile(h>.5?8:10):massTile(finishType==='factory'?1:2));
    } else b.add('body', P.boxB, M(0,0,0,0,w,H,d), wall, undefined, finish?'wall':undefined);
    if (type === 'h' || type === 'r' || type === 'g') {
      // 切妻（社寺は濃い色の大きな屋根）
      const rh = Math.min(5.8, Math.min(w, d) * (type === 'r' ? .45 : .32)), along = w >= d;
      b.add('body', P.gable, M(0, H, 0, along ? Math.PI / 2 : 0, (along ? d : w) + .8, rh, (along ? w : d) + .8), type === 'r' ? 0x3b3a36 : ROOF[Math.floor(h * 17 % 1 * ROOF.length)], undefined, finish ? 'roof' : undefined);
    } else if (type === 'i') {
      // 工場: ゆるい切妻の屋根
      b.add('body', P.gable, M(0, H, 0, w >= d ? Math.PI / 2 : 0, Math.min(w, d) + .4, 1.6, Math.max(w, d) + .4), 0x8d9497, undefined, finish ? 'roof' : undefined);
    } else {
      // 陸屋根: パラペットと塔屋
      b.add('body', P.boxB, M(0, H, 0, 0, w + .2, .7, d + .2), 0xa8a59d, undefined, finish ? 'wall' : undefined);
      if (type==='a' && lv>=2)copings?.add(s,g,parent,w+.2,d+.2,H+.7);
      if (lv >= 4 && w > 10) b.add('body', P.boxB, M(w * .2, H + .7, 0, 0, Math.min(5, w * .3), 2.4, Math.min(5, d * .4)), 0xc8c8c4);
      const north=midriseOrigin(row);
      northPlant(b,north,w,d,H+.7);
      if(urban && !midrise && reliefFace<0 && g>15 && g<90 && lv>=3 && type!=='i'
         && !streets.intersectsBuilding(s,lat,w+2,d+2,a)){
        const rail=track.at(s,(span(s)[0]+span(s)[1])/2,0);
        const face=railFacingWall(rail.x-p.x,rail.z-p.z,ry), side=face%2===1;
        const bays=Math.min(5,Math.floor(((side?d:w)-1)/4));
        const front=parent.clone().multiply(M(0,0,0,(face-2)*Math.PI/2));
        for(let k=0;k<bays;k++)for(let j=1;j<Math.min(lv,9);j++)
          northPart(ctx.scene,'Balcony',front.clone().multiply(M((k-(bays-1)/2)*4,.4+j*3.1,(side?w:d)/2+.03,0,1,1.015,.85)));
      }
      if (g < 82) cityBlock?.(s, parent, w, d, lv, H + .7);
      // 窓の帯（線路側の面、近い大きな建物だけ）
      if (g < 160 && lv >= 2) {
        const n = Math.min(lv, 14), wins = Math.max(1, Math.floor(w / 4));
        for (let f = 1; f < n; f++) {
          const yy = .4 + f * 3.1 + 1.4;
          const litStrip = rnd() < .4; // 地形・後続建物の乱数列を保持。
          if (reliefFace!==0) b.add(litStrip ? 'lit' : 'body', P.plane, M(0, yy, -d / 2 - .03, Math.PI, w * .86, 1.2, 1), 0x2b343d);
          if (reliefFace!==0 && wins > 1 && f === 1) for (let i = 1; i < wins; i++) b.add('body', P.box, M(-w / 2 + i * w / wins, .4 + n * 1.55, -d / 2 - .06, 0, .18, n * 3.1, .08), wall);
        }
      }
    }
  }

  copings?.mount();
  // Residual strips by residential lots, from Hagurazaki to Hakotsukuri. Use
  // the Osaka parcel index and the same exclusions as the Minato yards.
  // The full crown fits inside a 6 m square. Do not consume town RNG.
  const yardRoots:THREE.Matrix4[]=[];
  if(gardenFrame)for(let base=2380;base<13000;base+=11){
    if(!gardenFrame.inR(base))continue;
    const s=gardenFrame.mapS(base);
    if(s<S0+6||s>S1-6||T.nearCrossing(s,16)||T.nearStation(s,8)||T.structureAt(s,8))continue;
    for(const side of [-1,1]){
      const seed=Math.abs(Math.sin(base*3.77+side)*8027)%1;
      if(seed<.32)continue;
      const l=gardenFrame.mapL(2+side*(11+Math.floor(seed*4)*3)),g=gap(s,l);
      if(g<8||occupiedYard(s,l,3,3)||underHill(s,l)||underNear(s,l,3)||inSea(s,l,3)||T.riverNear(s,l,4)||
         inReserved(s-3,s+3,l-3,l+3)||nearLine(s-3,s+3,l-3,l+3)||
         blocked(s-3,s+3,l-3,l+3,g-3)||waterFootprint(s,l,3,3,polys)||
         forecourt(s,l,6,6,0)||neighbours([s,l,6,6,0])||roadBlocksFootprint(s,l,6,6,0)||
         viaducts.obstructs(s,l,6,6,0,5)||roadNear0(s,l)||
         [-2,0,2].some(ds=>[-2,0,2].some(dl=>inArea(s+ds,l+dl,NOFILL))))continue;
      const group=Math.floor(s/240);
      if(!lots.has(group))lots.set(group,southFixtures(ctx,ctx.scene));
      const lot=lots.get(group)!;
      const p=track.at(s,l,0),y=T.terrainY(s,l);
      // Leave the ground around these trees open. Low shrubs belong in
      // the mapped beds and hedges, not scattered over every spare lot.
      const broad=hash(base,side)>.58;
      const k=hash(base*3,side);
      const scale=broad?1.4+.46*k:1.14+.52*k;
      if(lot.place(broad?'Tree':'Spire',p.x,y,p.z,hash(base+17,side)*6.28,scale)){
        const size=1.48*scale;
        yardRoots.push(M(p.x,y+.073,p.z,0,size,size,1,-Math.PI/2).clone());
      }
    }
  }
  groveContacts(ctx,yardRoots);
  for(const lot of lots.values())lot.build();
  // ================= 地面: 道路・公園・緑地・川 =================
  // 道路が川の溝（水面の多角形の内側と、橋の下の溝）にかかる所は橋にする: 溝の深さ 0 → 1.5m で路面を地面から 0.5m 持ち上げ、
  // 持ち上げた所に橋桁・高欄、桁の下と地面の間に橋台（隙間が 2m 以下）または橋脚を作る。多角形の外では地面の高さに戻る
  const DECK = .5, GIRDER = 1.15;
  /** 路面の持ち上げ（0..1）: 道路の中心と両縁の川の溝の深さの最大から。dir = 道路の向き（s-lat 平面の単位ベクトル） */
  const riseAt = (s: number, l: number, ds: number, dl: number, w: number) => {
    let d = T.riverDepth(clampS(s), l);
    if (d < 6) {
      const hs = -dl * w / 2, hl = ds * w / 2;
      d = Math.max(d, T.riverDepth(clampS(s + hs), l + hl), T.riverDepth(clampS(s - hs), l - hl));
    }
    // 地上の線路（高架でない）の近くは橋の溝の上でも路面を持ち上げない（線路の帯と、その両側 w/2+4m まで平ら。w/2+10m で全部）
    const near = elevated(clampS(s)) ? 1 : smooth01((gap(clampS(s), l) - (w / 2 + 4)) / 6);
    return smooth01(d / 1.5) * near;
  };
  /** s-lat の折れ線を細かく分ける位置（頂点の番号 i と区間内の割合 t）。川の近くは 4m ごと、ほかは 20m ごとで線路の曲がりに沿わせる */
  const resample = (pts: number[], w: number) => {
    const out: { i: number; t: number }[] = [];
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const s0 = pts[i], l0 = pts[i + 1], s1 = pts[i + 2], l1 = pts[i + 3], len = Math.hypot(s1 - s0, l1 - l0);
      const step = T.riverNear(clampS((s0 + s1) / 2), (l0 + l1) / 2, w / 2 + len / 2 + 8) || underNear((s0 + s1) / 2, (l0 + l1) / 2, len / 2 + 10) ? 3 : 20;
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = i ? 1 : 0; k <= n; k++) out.push({ i, t: k / n });
    }
    return out;
  };
  const pointAt = (pts: number[], k: { i: number; t: number }): [number, number] =>
    [pts[k.i] + (pts[k.i + 2] - pts[k.i]) * k.t, pts[k.i + 1] + (pts[k.i + 3] - pts[k.i + 1]) * k.t];
  const dirOf = (P2: [number, number][], i: number): [number, number] => {
    const a = P2[Math.max(0, i - 1)], c = P2[Math.min(P2.length - 1, i + 1)], ds = c[0] - a[0], dl = c[1] - a[1], L = Math.hypot(ds, dl) || 1;
    return [ds / L, dl / L];
  };
  /** 川の溝にかかる道路の橋桁・高欄・橋台・橋脚（路面は中心線に沿って持ち上げている） */
  const kyoshiBank=sectionFrame(misakiWakayamako,route);
  const roadBridge = (
    b: GeoBatch, P2: [number,number][], w: number, road: THREE.Vector3[], dy: number,
    along: number[], rises: number[], joins?: Opening[],
  ) => {
    let acc = 12;
    for (let i = 0; i + 1 < P2.length; i++) {
      const [sa, la] = P2[i], [sb, lb] = P2[i + 1], len = Math.hypot(sb - sa, lb - la), ds = (sb - sa) / (len || 1), dl = (lb - la) / (len || 1);
      const r = (rises[i] + rises[i+1]) / 2;
      if (r < .02) { acc = 12; continue; }
      const A = road[i], B = road[i+1], L = Math.hypot(B.x - A.x, B.z - A.z);
      if (L < .5) continue;
      const yA = A.y - dy, yB = B.y - dy, y = (yA + yB) / 2;
      const yaw = Math.atan2(B.x - A.x, B.z - A.z), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, cx = Math.cos(yaw), sx = Math.sin(yaw);
      const pitch = -Math.atan2(yB - yA, L), Ls = Math.hypot(L, yB - yA) + .2;
      b.add('body', P.box, M(mx, y - .55, mz, yaw, w + .6, 1.2, Ls, pitch), 0xa5a49c); // 桁
      if (r > .3 && len > 0) for (const sd of [-1, 1]) {
        // 箱の横軸は舗装帯の法線と逆。分割は橋の縁の各側で別々に行う。
        const a = along[i] + innerRailInset(road, i, -sd, w/2+.15) * len/L;
        const bEnd = along[i+1] - innerRailInset(road, i+1, -sd, w/2+.15) * len/L;
        for (const [left, right] of railPanels(a, bEnd, -sd, joins)) {
          // Inside edge at the oblique T-junction on the Hakotsukuri side.
          // One arm terminates at the bank, before its centre reaches the other lane.
          const isEnd=(s:number,l:number)=>hakotsukuriBank&&Math.abs(s-hakotsukuriBank.mapS(13068.4))<.1 &&
            Math.abs(l-hakotsukuriBank.mapL(157.9))<.1;
          const setback=sd*Math.sign(lb-la)>0 ? 1.17*len/L : 0;
          const start=left+(isEnd(sb,lb)?setback:0),end=right-(isEnd(sa,la)?setback:0);
          if(end<=start)continue;
          const t = ((start + end) / 2 - along[i]) / len;
          const railLength = Math.hypot(L, yB - yA) * (end - start) / len;
          const x = A.x + (B.x-A.x)*t + cx * sd * (w / 2 + .15);
          const z = A.z + (B.z-A.z)*t - sx * sd * (w / 2 + .15);
          // 勇橋のOSMは上下別の中心線。両車道の重なる側は共通の床で、外縁だけに高欄を置く。
          if(northFrame&&Math.abs(sa-northFrame.mapS(42))<23&&Math.abs(la-northFrame.mapL(158))<14){
            const q=track.trackAt(sa),lat=northFrame.mapL((x-q.x)*q.rx+(z-q.z)*q.rz);
            const s=42+(sa-northFrame.mapS(42))*(northFrame.rev?-1:1);
            if(Math.abs(lat-(162.1-.218*(s-24)))<3.5)continue;
          }
          b.add('body', P.box, M(x, yA + (yB-yA)*t + .55, z, yaw, .3, 1.0, railLength+.05, pitch), 0xc9c8c0);
        }
      }
      // 桁の下の地面（路面の幅と両端の最も低い所）
      let low = Infinity;
      for (const [q, l] of [[sa, la], [(sa + sb) / 2, (la + lb) / 2], [sb, lb]]) for (const o of [-w / 2, 0, w / 2]) low = Math.min(low, T.terrainY(clampS(q - dl * o), l + ds * o));
      const bottom = Math.max(yA, yB) - GIRDER, gap = bottom - low;
      if (gap <= .05) continue;
      if (gap <= 2) b.add('body', P.boxB, M(mx, low - .2, mz, yaw, w * .96, gap + .25, L + .1), 0x9c9b93); // 橋台（地面との隙間が小さい所は埋める）
      else {
        acc += L;
        if (acc >= 12) { acc = 0; b.add('body', P.boxB, M(mx, low - .5, mz, yaw, w * .6, gap + .5, 1.6), 0x9c9b93); } // 橋脚
      }
    }
  };
  // The trunk street on the west side stops at the station reservation.
  // Inside it, only the rebuilt hall has a through opening. Connect its
  // mouths to the last paved section and the Nambanaka 2 intersection.
  // Leave parcel selection and the random vehicle sequence unchanged.
  const underStation:Street|null=nambaRoads&&shichido&&hasNorthPart(ctx.scene,'NM_CityPassage')&&
    route.stations.some(s=>s.name==='なんば')?{
      pc:[shichido.mapS(9883.9),shichido.mapL(-69.6),shichido.mapS(9882.64),shichido.mapL(-64),
          shichido.mapS(9810.3),shichido.mapL(82)],cls:2,w:8.4,first:11.6,last:8.4,
    }:null;
  if(underStation)lanes.push(underStation);
  if(passages)for(const road of passages.joins)lanes.push(road);
  const openings = streetOpenings(lanes, (s, l) => !underNear(s, l, 2) && !T.riverNear(s, l, 3));
  // 河岸の道路は近景の白線を描く範囲より先でも橋の高欄と干渉しうる。
  // 立体交差・河川上の別桁には丁字路を作らない。
  // 近木川の河岸。川の溝は河岸の平面交差にも広がるため、深さだけで
  // 街路の合流を棄却しない。実際に中心線が交差する側に限って高欄を分割。
  const kogi=(s:number)=>south&&Math.abs(s-south.mapS(4033))<110;
  const riverJoins = streetOpenings(lanes, (s, l) =>
    !underNear(s, l, 2) && T.riverNear(clampS(s), l, 16) && (!!kogi(s)||T.riverDepth(clampS(s), l) < 2.5), 320, 1);
  continueBankJoins(lanes, riverJoins);
  // 西岸の斜交部では曲線内側の 1 m が実空間で約 0.8 m になる。
  // 交点の両端で高欄を後退させ、車道の角を確保する。
  if(south)for(const [lane,openings] of riverJoins){
    if(!lane.pc.some((s,i)=>i%2===0&&Math.abs(s-south.mapS(4037.2))<.1&&Math.abs(lane.pc[i+1]-south.mapL(-227.1))<.1))continue;
    for(const opening of openings){opening.from-=1.32;opening.to+=1.32;}
  }
  const streetPaint=nambaRoads&&shichido&&route.stations.some(st=>st.name==='なんば')?nambaCrosswalks(shichido):undefined;
  for (const lane of lanes) {
    const { pc, cls, w, first, last } = lane;
    const b = K.chunks.at(pc[0]); b.parent = null;
    const sl = resample(pc, w).map(k => pointAt(pc, k));
    const dy = .09 + (3 - cls) * .012;
    const along: number[] = [], rises: number[] = [], joins = riverJoins.get(lane);
    const aboveWalk = cls !== 4 && kyoshiBank && sl.some(([s,l]) =>
      Math.abs(s-kyoshiBank.mapS(10271.6))<.1 && Math.abs(l-kyoshiBank.mapL(18.9))<.1);
    const road = sl.map(([s, l], i) => {
      const [ds, dl] = dirOf(sl, i), v = track.at(s, l, 0);
      along[i] = i ? along[i-1] + Math.hypot(s - sl[i-1][0], l - sl[i-1][1]) : 0;
      rises[i] = riseAt(s, l, ds, dl, w);
      const lift = DECK * rises[i] * junctionRise(along[i], joins);
      v.y = ground(s) + T.reliefY(s, l) + lift - (aboveWalk && Math.abs(l-kyoshiBank!.mapL(18.9))<10 ? 0 : T.cutDepth(clampS(s), l)) + dy;
      return v;
    });
    // 勾配のある区間を横切る場合は、道路の両縁も地面に沿わせる。
    const crossGrade: number[] = [];
    // 井原里東側の大きく折れる取付道路を、大阪市内と同じ面取りで接続。
    const ihara=south&&w>=8&&pc.some((s,i)=>i%2===0&&Math.abs(s-south.mapS(6400.8))<.1&&Math.abs(pc[i+1]-south.mapL(174.7))<.1);
    // West service road at the T-junction south of Haginochaya.
    const hagi=shichido&&cls===2&&w===9&&pc.some((s,i)=>i%2===0&&
      Math.abs(s-shichido.mapS(7766.4))<.05&&Math.abs(pc[i+1]-shichido.mapL(-9.7))<.05);
    const envelope = paveRoad(b, road, sl, w, cls, (i, nx, nz) => {
      const s = sl[i][0], t = track.trackAt(s);
      const tilt = (nx * t.rz - nz * t.rx) * (ground(s + 1) - ground(s - 1)) * .5;
      // 路面は進行方向と直交する法線 (-tz,tx)、車のローカル +X はその逆。
      crossGrade[i] = -tilt / (Math.hypot(nx,nz) || 1);
      return tilt;
    }, first, last, openings.get(lane),!!ihara||w>=7&&(
      !!northFrame&&Math.abs(pc[0]-northFrame.mapS(5100))<5100 ||
      !!minato&&senshuParcel(minato.physical(pc[0]))),!!hagi);
    streetPaint?.(b,lane,road,sl,along,openings.get(lane));
    // The parking deck and its planters cross this passage on the
    // level above. Keep the whole occupied height up to the transfer slab.
    reserveRoad(ctx, road, envelope, lane===underStation?ground(pc[0])+9.34:undefined);
    // No poles, vehicle spawns or secondary decks in the station hall
    // or on a short link between two already registered road sections.
    if(lane===underStation||passages?.joins.has(lane))continue;
    registerPilotRoad(ctx, road, sl, w, clearSpan, false, crossGrade);
    roadBridge(b, sl, w, road, dy, along, rises, joins);
    utilityPoles?.(pc, w);
  }
  // 駅のペデストリアンデッキ: 地面から 6.5m（駅の2階の改札の高さの概形）の床・手すり・柱。線路の帯の上は描かない（駅の通路は駅のモジュール）
  const rinku=bridge && route.stations.find(st=>st.name==='りんくうタウン');
  const deckLevel=(s:number,l:number,height:number)=>{
    const y=ground(s)+height;
    if(!rinku)return y;
    // The coastal expressway ramps rise above grade at both sides of Rinku.
    // Resolve the same height for each shared deck endpoint, including reverse.
    const ds=Math.abs(s-(rinku.platform.from+rinku.platform.to)/2), x=Math.abs(l-2);
    const rise=Math.max(0,Math.min(1,(x-9)/36,(170-x)/65,(520-ds)/80));
    return y+3.6*rise;
  };
  for (const dk of data.decks ?? []) {
    const DECK_H = typeof dk[2]==='number' ? dk[2] : 6.5;
    const w = dk[0] as number, pts = dk[1] as number[];
    let acc = 6;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const s0 = pts[i], l0 = pts[i + 1], s1 = pts[i + 2], l1 = pts[i + 3], L0 = Math.hypot(s1 - s0, l1 - l0), n = Math.max(1, Math.ceil(L0 / 4));
      for (let k = 0; k < n; k++) {
        const sa = s0 + (s1 - s0) * k / n, la = l0 + (l1 - l0) * k / n, sb = s0 + (s1 - s0) * (k + 1) / n, lb = l0 + (l1 - l0) * (k + 1) / n;
        if (sa < S0 || sa > S1 || gap(sa, la) < 2 || gap(sb, lb) < 2) { acc = 6; continue; }
        const A = track.at(sa, la, 0), B = track.at(sb, lb, 0), L = Math.hypot(B.x - A.x, B.z - A.z);
        if (L < .05) continue;
        const ya=deckLevel(sa,la,DECK_H), yb=deckLevel(sb,lb,DECK_H);
        const y=rinku ? (ya+yb)/2 : ground((sa+sb)/2)+DECK_H;
        const pitch=rinku ? -Math.atan2(yb-ya,L) : 0;
        const length=rinku ? Math.hypot(L,yb-ya)+.09 : L+.05;
        const yaw = Math.atan2(B.x - A.x, B.z - A.z), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, cx = Math.cos(yaw), sx = Math.sin(yaw);
        const b = K.chunks.at(sa); b.parent = null;
        // Rinku's pedestrian paths are separate from the highway deck.
        // Reuse their as-built spans for tree clearance, including the slope.
        approachDecks?.add({x:mx,z:mz,nx:cx,nz:-sx,rw:w/2,rl:length/2,
          bottom:Math.min(ya,yb)-.71,top:Math.max(ya,yb)+1.2});
        b.add('body', P.box, M(mx, y - .35, mz, yaw, w, .7, length,pitch), 0xb9b7b0);         // 床版
        b.add('body', P.box, M(mx, y + .01, mz, yaw, w - .3, .04, length,pitch), 0x8f8d86);   // 舗装
        for (const sd of [-1, 1]) b.add('body', P.box, M(mx + cx * sd * (w / 2 - .1), y + .55, mz - sx * sd * (w / 2 - .1), yaw, .12, 1.1, length,pitch), 0xd6d8d4); // 手すり
        acc += L;
        if (acc >= 12 && !nearLine(sa - 1, sa + 1, la - 1, la + 1) && !onPavement(ctx, A, .55)) {
          acc = 0;
          approachDecks?.add({x:A.x,z:A.z,nx:cx,nz:-sx,rw:.35,rl:.35,bottom:ground(sa),top:ya});
          b.add('body', P.boxB, M(A.x, ground(sa), A.z, yaw, .7, (rinku?ya-ground(sa):DECK_H)-.7, .7), 0xb0aea7);
        } // 柱
      }
    }
  }
  // 地上駅のホームの範囲（前後 10m）。この範囲では面を線路の帯から PLATFORM_CLEAR 離す（片面ホームの外縁は線路の中心から約 6.7m。外縁から約 5m 空ける）
  const PLATFORM_CLEAR = 12;
  const groundPlatforms = route.stations.filter(st => !elevated((st.platform.from + st.platform.to) / 2)).map(st => ({ from: st.platform.from - 10, to: st.platform.to + 10 }));
  const parking = parkingBays(ctx, drawnLots, (s, l) => {
    const g = gap(s, l);
    return g >= 10 && g <= 180 && !inReserved(s - 3, s + 3, l - 3, l + 3) &&
      !nearLine(s - 3, s + 3, l - 3, l + 3) && !blocked(s - 3, s + 3, l - 3, l + 3, g - 3) &&
      !underNear(s, l, 3) && !underHill(s, l) && !inSea(s,l,3) && !T.riverNear(s,l,3) &&
      Math.abs(T.reliefY(s, l)) < .045 && !waterFootprint(s, l, 3, 3) &&
      !forecourt(s,l,5.8,5.8,0) && !roadBlocksFootprint(s, l, 5.8, 5.8, 0) && !viaducts.obstructs(s, l, 5.8, 5.8, 0, 1.9);
  });
  // 面（多角形）: s 方向 40m ごとに切って三角形分割し（線路の曲がりに沿わせる）地面に貼る。木を植える面は TreeSpot に
  const riverKeys = T.riverAreaKeys;
  const AREA_DY: Record<string, number> = { water: .075, lot: LOT_LEVEL, grass: .04, pitch: .045, school: .045, park: .05, grave: .055, shrine: .06, wood: .065 };
  const estuary = materialFacades && ctx.route.coastalLandmarks?.find(m=>m.label==='石津川橋梁');
  const lawns=estuary ? ctx.route.stations.filter(s=>s.name==='石津川'||s.name==='諏訪ノ森').map(s=>s.platform) : [];
  // A long through service can fill its map budget before reaching the
  // mainland parks at Rinku. Walk their grid from the Izumisano end even
  // inbound. Key jitter by the cell, independent of prior route and culling.
  const coast = bridge && sectionFrame(airport,route);
  // applyService moves startS for four cars. Use the original station datum.
  const coastStart = coast?.mapS(stationStopS(airport,0,{kind:'commuter-new',cars:BASE_CARS})) ?? 0;
  const mainland = (s:number) => bridge && coast && (coast.rev
    ? s<=coastStart && s>bridge.to : s>=coastStart && s<bridge.from);
  const shorePark=(type:string,s0:number,s1:number) =>
    type==='park' && mainland(s0) && mainland(s1);
  const treeAreas: { type: string; pts: number[] }[] = [];
  // 同じ斜面に公園と駐車場が重なると、別々の長い三角形が交差して芝が舗装を突き抜ける。
  // 両方の面を重なった区間だけ同じ短いピッチで分割し、既存の緑地と歩道は残す。
  const sharedCuts = new Map<number[], Set<number>>();
  for (const land of polys) {
    if (land.type === 'lot' || land.type === 'water') continue;
    for (const lot of parkingAreas) {
      if (land.l1 <= lot.l0 || land.l0 >= lot.l1 || land.s1 <= lot.s0 || land.s0 >= lot.s1) continue;
      const lo = Math.floor(Math.max(land.s0, lot.s0) / 4) * 4, hi = Math.min(land.s1, lot.s1) + 4;
      for (const area of [lot, land]) {
        let cuts = sharedCuts.get(area.pts);
        if (!cuts) sharedCuts.set(area.pts, cuts = new Set());
        for (let i = lo; i < hi && i < area.s1; i += 4) cuts.add(i);
      }
    }
  }
  for (const { type, pts, s0, s1, l0, l1 } of polys) {
    const col = AREA_COL[type];
    if (!col || pts.length < 6) continue;
    // 津田川の西側に重複する5頂点の水域。広い三角形が河床の上を
    // 横断していたため、既存の連続する70頂点の河道・水面を優先する。
    if(type==='water'&&south&&pts.length===10&&
       pts.some((s,i)=>i%2===0&&Math.abs(s-south.mapS(1697.5))<.1&&Math.abs(pts[i+1]-south.mapL(11.8))<.1))continue;
    if (type === 'water' && riverKeys.has(areaKey(pts))) continue; // 川の水面は地形側（terrain.ts）で、溝の形に沿って作る
    const poly: [number, number][] = [];
    for (let i = 0; i < pts.length; i += 2) poly.push([pts[i], pts[i + 1]]);
    const b = K.chunks.at(pts[0]); b.parent = null;
    const out: number[] = [];
    const dy = AREA_DY[type] ?? .04;
    // 地上駅のホームの範囲（前後 10m）は 10m ごとに切り、線路の帯から PLATFORM_CLEAR [m] 以内を除く（駐車場・広場の舗装がホームに接しない）
    const cuts = sharedCuts.get(pts) ?? new Set<number>();
    for (let q = Math.floor(s0 / 40) * 40; q < s1; q += 40) cuts.add(q);
    for (const z of groundPlatforms) if (z.to > s0 && z.from < s1) for (let q = Math.floor(z.from / 10) * 10; q < z.to; q += 10) cuts.add(q);
    const qs = [...cuts].sort((a, c) => a - c);
    for (let n = 0; n < qs.length; n++) {
      const q = qs[n], q1 = n + 1 < qs.length ? qs[n + 1] : q + 40;
      const piece0 = clipS(clipS(poly, q, 1), q1, -1);
      if (piece0.length < 3) continue;
      if (underHill((q + q1) / 2, piece0.reduce((a, p) => a + p[1], 0) / piece0.length)) continue;
      const atStation = groundPlatforms.some(z => (q + q1) / 2 > z.from && (q + q1) / 2 < z.to);
      const [lo, hi] = span((q + q1) / 2);
      const pieces = atStation ? [clipL(piece0, lo - PLATFORM_CLEAR, -1), clipL(piece0, hi + PLATFORM_CLEAR, 1)] : [piece0];
      for (const piece of pieces) {
        if (piece.length < 3) continue;
        const contour = piece.map(([x, y]) => new THREE.Vector2(x, y));
        const tri = THREE.ShapeUtils.triangulateShape(contour, []);
        const V = contour.map(v => { const p = track.at(v.x, v.y, 0); p.y = T.terrainY(clampS(v.x), v.y) - T.reliefY(clampS(v.x), v.y) + dy; return p; }); // 面は大きな三角形で山の斜面を横切るので、周囲の山（relief）には沿わせない（山は地面のメッシュで描く）
        for (const [i, j, k] of tri) out.push(V[i].x, V[i].y, V[i].z, V[j].x, V[j].y, V[j].z, V[k].x, V[k].y, V[k].z);
      }
    }
    if(type==='water' && gardenFrame){
      // The loader reverses area rings for inbound trains. Restore the
      // source winding for the bank normal only, never for the water mesh.
      const ring=gardenFrame.rev?reversePairs(pts):pts;
      if(Math.abs(ring[0]-gardenFrame.mapS(17165.1))<.2 && Math.abs(ring[1]-gardenFrame.mapL(-11.2))<.2){
        upFacing(out,true);
        if(tannowaPond(ctx,ring,out,ground))continue;
      }
    }
    upFacing(out, true);
    const midLot=senshu&&(s0+s1)/2>senshu.from&&(s0+s1)/2<senshu.to;
    const islandLot=bridge&&(bridge.islandAtStart?s1<bridge.from:s0>bridge.to);
    const meadow = midLot&&['grass','wood','park'].includes(type)||estuary && (Math.abs((s0+s1)/2-estuary.s)<425 || lawns.some(p=>s1>=p.from && s0<=p.to)) && ['grass','wood','park'].includes(type);
    const q=minato?.physical((s0+s1)/2)??0;
    // Use the actual land-use polygon. No grass on parking, water, pitches
    // or the airport apron; no new offset plane over a road or bridge.
    const surface=type==='grass'||shorePark(type,s0,s1)?'mapped-grass':(islandLot||midLot||senshuParcel(q)) && type==='lot'?'minato-lot':
      (midLot||senshuParcel(q)) && (type==='school'||type==='pitch')?'minato-soil':meadow?'grass-look':'road';
    if (out.length && type==='park' && osaka?.park(s0,s1,l0,l1))
      b.addTris(minato||bridge||senshu?'minato-soil':'road', out, 0xc9b596);
    else if (out.length) b.addTris(surface, out, meadow?new THREE.Color(col).multiplyScalar(.78):col);
    if (type === 'lot' && pts !== wakayama?.lot) parking.lot(b, pts, out);
    if (type === 'wood' || type === 'park' || type === 'shrine' || type === 'grave') treeAreas.push({ type, pts });
  }

  parking.draw();
  // ================= 木 =================
  const spacing: Record<string, number> = { wood: 12, shrine: 13, park: 22, grave: 30 };
  const mappedStart = trees.length;
  let nT = 0;
  const TREE_MAX = Math.min(TREE_CAP, Math.round((S1 - S0) / 1000 * TREE_PER_KM));
  // On long routes the mapped tree limit is shared with plots as far
  // away as Rinku. Reserved local slots cannot spill into another town.
  const reservedTrees=streams?.capacity??0;
  let localTrees=0;
  const roadNear = buildRoadIndex(data);
  const reservedAt = (s: number, l: number) => forecourt(s,l,3,3,0) || reserved.some(z => s > z.from && s < z.to && l > z.lat0 && l < z.lat1);
  const hamadera=route.stations.find(st=>st.name==='浜寺公園');
  const localSample = (s:number,l:number) => createRng(1+Math.floor(2e9*hash(
    Math.round(Math.abs(s-coastStart)),Math.round(coast!.mapL(l)))));
  // Keep the reservation independent of the presentation model picked on
  // each run. Use the same crown envelope, root shade and yaw as the gardens.
  const lawn=rinkuLawn(ctx.scene);
  const lagoon=lawn?[bounded('water',lawn.water)]:[];
  const shoreTree=(t:TreeSpot,sample:()=>number) => {
    const height=6.3*t.k, crown=height*(.28+.10*sample()), width=crown*2;
    const {s,lat}=t;
    const point=track.at(s,lat,0);
    if (onPavement(ctx,point,crown+.3) || neighbours([s,lat,width+1.5,width+1.5,0])) return false;
    const base=t.y;
    if (lawn) {
      const p=point.applyMatrix4(lawn.local);
      if (waterFootprint(-p.z,p.x,crown,crown,lagoon)) return false;
      if (inPolyF(lawn.land,-p.z,p.x)) t.y=Math.max(base,lawn.height);
    }
    const top=height+(t.y-base);
    if (viaducts.obstructs(s,lat,width,width,0,top) ||
        approachDecks?.obstructs(s,lat,width,width,0,top)) return false;
    t.height=t.gardenHeight=height;
    t.crown=crown;
    t.gardenYaw=sample()*Math.PI*2+(coast?.rev?Math.PI:0);
    return true;
  };
  // 森を先に（浜寺公園の松林など）、次に社寺・公園・墓地
  const order: Record<string, number> = { wood: 0, shrine: 1, park: 2, grave: 3 };
  treeAreas.sort((p, q) => order[p.type] - order[q.type]);
  for (const { type, pts } of treeAreas) {
    const rnd=streams?.park(pts[0])??ordinary;
    const terminal=reservedTrees>0&&streams?.near(pts[0]);
    let s0 = Infinity, s1 = -Infinity, l0 = Infinity, l1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { s0 = Math.min(s0, pts[i]); s1 = Math.max(s1, pts[i]); l0 = Math.min(l0, pts[i + 1]); l1 = Math.max(l1, pts[i + 1]); }
    // 大きな公園（浜寺公園の松林など）は森に近い密度
    const big = type === 'park' && (s1 - s0) * (l1 - l0) > 60000;
    const sp = big ? 14 : spacing[type];
    const rinkuPark = shorePark(type,s0,s1);
    const reverse = rinkuPark && coast?.rev;
    for (let s = s0 + sp / 2; s < s1; s += sp) for (let l = l0 + sp / 2; l < l1; l += sp) {
      if (!rinkuPark && (terminal?localTrees>=reservedTrees:nT-localTrees>=TREE_MAX-reservedTrees)) break;
      const a = reverse ? s1-(s-s0) : s, b = reverse ? l1-(l-l0) : l;
      const sample = rinkuPark ? localSample(a,b) : rnd;
      const step = reverse ? -sp : sp;
      const ss = a + (sample() - .5) * step * .8, ll = b + (sample() - .5) * step * .8;
      if (!inPolyF(pts, ss, ll) || waterFootprint(ss, ll, 2, 2, parkingAreas) || gap(ss, ll) < 9 || roadNear(ss, ll) || reservedAt(ss, ll) || waterFootprint(ss, ll, 2, 2) || T.riverNear(clampS(ss), ll, 3) || underHill(ss, ll) || inSea(ss, ll, 4) || underNear(ss, ll, 3)) continue;
      if (type === 'park' && sample() < (big ? .15 : .35)) continue; // 公園は広場を残す
      const [rs, rl] = toReal(ss, ll);
      // The large mapped park and woodland west of Hamadera station include pine stands.
      const pine=!!hamadera && (type==='wood'||big) && Math.abs(ss-hamadera.stopS)<630 &&
        (s1-s0)*(l1-l0)>60000 && Math.sin(ss*.17+ll*.23)>-.48;
      const t:TreeSpot={ s: rs, lat: rl, y: ground(ss) + T.reliefY(ss, ll), pine, small: !!bridge && (bridge.islandAtStart ? ss < bridge.from : ss > bridge.to), k: type === 'wood' || type === 'shrine' || big ? 1.05 + sample() * .5 : .8 + sample() * .4 };
      if (rinkuPark && !shoreTree(t,sample)) continue;
      trees.push(t);
      nT++;
      if(terminal)localTrees++;
    }
  }
  // 山あいの区間（route.noInfill）: OSM に森が無くても、線路際から斜面へ木を植える（実際は線路のすぐ脇まで樹木が迫る）。
  // 線路に近いほど密に。建物・道路・踏切・保守用の敷地は避ける。木の高さは地形（山・トンネルの上の山を含む）に合わせる
  {
    const MTN_MAX = 4400, mrnd = createRng(9091);
    const offs = [6.5, 11, 17, 26, 42, 70, 105];
    let nM = 0;
    for (const z of route.noInfill ?? []) {
      for (let s = Math.max(z.from, S0); s < Math.min(z.to, S1) && nM < MTN_MAX; s += 14) {
        for (const side of [-1, 1]) for (const off of offs) {
          const far = off > 30;
          if (mrnd() > (off < 20 ? .85 : off < 45 ? .6 : .45)) continue;
          const ss = s + (mrnd() - .5) * 12, [lo, hi] = span(ss);
          const ll = (side < 0 ? lo - off : hi + off) + (mrnd() - .5) * (far ? 14 : 4);
          const cs = clampS(ss);
          if (occ.has(ck(ss, ll)) || waterFootprint(ss, ll, 2, 2, parkingAreas) || roadNear(ss, ll) || reservedAt(ss, ll) || inSea(ss, ll, 4) || T.riverNear(cs, ll, 4) || T.nearCrossing(ss, 8) || nearLine(ss - 3, ss + 3, ll - 3, ll + 3) || underNear(ss, ll, 3)) continue;
          // The airport also uses noInfill to reserve its reclaimed land.
          // Keep the original placement random stream, never plant this synthetic forest there.
          trees.push({ s: ss, lat: ll, y: T.terrainY(cs, ll), fieldPlanted: !!bridge, k: 1.0 + mrnd() * .6 + (far ? .2 : 0) });
          nM++;
        }
      }
    }
    if (import.meta.env?.DEV) console.info(`OSM 景観: 山あいの木 ${nM}/${MTN_MAX}`);
  }
  // Existing short-course garden groups, fitted in the original map frame.
  // Each row is the site centre followed by triples of chainage, side and height.
  // Revalidate against the actual route, including its junctions and crossings.
  const gardens: TreeSpot[] = [];
  for (const { plots,frame } of mappedGardens) {
    for (const row of plots) {
      if (!frame.inR(row[0])) continue;
      const s = frame.mapS(row[0]);
      if (fieldContains(ctx,s,2) || district?.within(s, 10) || route.noInfill?.some(z => s > z.from && s < z.to) || T.nearCrossing(s, 12) || T.nearStation(s, 14) || T.structureAt(s, 6)) continue;
      const cluster: TreeSpot[] = [];
      for (let i = 1; i < row.length; i += 3) {
        const q = frame.mapS(row[i]), l = frame.mapL(row[i+1]), h = row[i+2];
        if (roadNear(q, l) || underNear(q, l, 3) || underHill(q, l) || inSea(q, l, 3) ||
            T.riverNear(clampS(q), l, 3) || gap(q, l) < 8.5 || blocked(q - 2, q + 2, l - 2, l + 2, gap(q, l)) ||
            nearLine(q - 2, q + 2, l - 2, l + 2) || roadBlocksFootprint(q, l, 6, 6, 0) || inArea(q, l, NOFILL) ||
            reservedAt(q,l) || viaducts.obstructs(q,l,4,4,0,h) || waterFootprint(q,l,2,2,polys)) continue;
        // The trunk and exposed roots must not come through a curb or drain.
        if (beds.some(b=>Math.abs(b.s-q)<2.4 && Math.abs(b.l-l)<b.half+.4)) continue;
        // The 8 m infill grid shifts with the journey origin. Use the actual
        // oriented parcel and its 0.75 m eaves instead. A tight corner can
        // hold a smaller specimen at the same root, never through a house.
        const fits = (r:number) => !neighbours([q,l,2*r+1.5,2*r+1.5,0]);
        let crown = h*(.28+.10*hash(row[i],row[i+1]));
        if (!fits(crown)) {
          crown = fits(crown*.76) ? crown*.76 : .7;
          if (!fits(crown)) continue;
        }
        cluster.push({ s:q, lat:l, y:ground(q) + T.reliefY(q,l), k:1, gardenHeight:h,
          height:h, crown, pine:hash(h,row[i+1])<.15, gardenYaw:6.28*hash(row[i],i)+(frame.rev?Math.PI:0) });
      }
      if (gardens.length + cluster.length <= TREE_MAX) gardens.push(...cluster);
    }
  }
  // 道路沿いの街路樹（幹線・主要道路、線路から 40m 以上）
  const street:TreeSpot[]=[];
  const vacant=reservedTrees-localTrees;
  const remaining = () => nT + vacant + gardens.length + street.length < TREE_MAX;
  for (const r of data.roads) {
    if ((r[0] as number) > 1) continue;
    const w = r[1] as number, pts = r[3] as number[];
    for (let i = 0; i + 3 < pts.length && (coast || remaining()); i += 2) {
      const s0 = pts[i], l0 = pts[i + 1], s1 = pts[i + 2], l1 = pts[i + 3], L = Math.hypot(s1 - s0, l1 - l0);
      for (let u = 8; u < L && (coast || remaining()); u += 40) {
        const ss = s0 + (s1 - s0) * u / L, ll = l0 + (l1 - l0) * u / L, ns = -(l1 - l0) / L, nl = (s1 - s0) / L;
        for (const side of [-1, 1]) {
          const ts = ss + ns * side * (w / 2 + 4), tl = ll + nl * side * (w / 2 + 4);
          const priority = mainland(ts) && gap(ts,tl)<=122;
          const rnd=streams?.road(ts)??ordinary;
          if (!priority && !remaining()) continue;
          if (guidedLot.length && waterFootprint(ts, tl, 3, 3, guidedLot)) continue;
          if (occ.has(ck(ts, tl)) || waterFootprint(ts, tl, 2, 2, parkingAreas) || reservedAt(ts, tl) || roadBlocksFootprint(ts, tl, 6.5, 6.5, 0)) continue;
          const sample = priority ? localSample(ts,tl) : rnd;
          if (bridge && (bridge.islandAtStart ? ts <= bridge.to : ts >= bridge.from) || gap(ts, tl) < 40 || underHill(ts, tl) || inSea(ts, tl, 4) || sample() < .3 || waterFootprint(ts, tl, 2, 2) || T.riverNear(clampS(ts), tl, 4) || underNear(ts, tl, 3)) continue;
          const [rs, rl] = toReal(ts, tl);
          const t:TreeSpot={ s: rs, lat: rl, y: ground(ts) + T.reliefY(ts, tl), k: .7 + sample() * .25 };
          if (!priority || shoreTree(t,sample)) street.push(t);
        }
      }
    }
  }
  // Preserve each group together. Only a saturated route needs to give back
  // slots. Prefer thinning distant dense stands over a small park by the line.
  const excess = nT + vacant + gardens.length + street.length - TREE_MAX;
  if (excess > 0) {
    const mapped = trees.slice(mappedStart, mappedStart+nT);
    const counts = new Map<number,number>();
    const rank = mapped.map(t => {
      const cell = Math.floor(t.s/160);
      counts.set(cell, (counts.get(cell) ?? 0)+1);
      return {t,cell,d:gap(t.s,t.lat)};
    });
    const score = ({cell,d}:typeof rank[number]) => (d>66?1000:0)+Math.min(counts.get(cell)!,50)*3+d;
    rank.sort((a,b) => score(b)-score(a));
    const thin = new Set(rank.slice(0,excess).map(x=>x.t));
    trees.splice(mappedStart,nT,...mapped.filter(t=>!thin.has(t)));
    nT -= excess;
  }
  trees.push(...gardens,...street);
  nT += gardens.length + street.length;

  if (import.meta.env?.DEV) console.info(`OSM 景観: 建物 ${nB}（補い ${filler.length} 候補）、道路 ${nR}、木 ${nT}/${TREE_MAX}`);
  return { roadCount: nR, buildings: nB, approaches };
}

/** 三角形の向きを上向きにそろえる */
function upFacing(t: number[], each = false) {
  for (let i = 0; i + 8 < t.length; i += 9) {
    const ux = t[i + 3] - t[i], uz = t[i + 5] - t[i + 2], vx = t[i + 6] - t[i], vz = t[i + 8] - t[i + 2];
    if (uz * vx - ux * vz < 0) for (let k = 0; k < 3; k++) { const x = t[i + 3 + k]; t[i + 3 + k] = t[i + 6 + k]; t[i + 6 + k] = x; }
    if (!each) continue;
  }
}

/** 木を道路の上に植えないための簡易索引（10m 格子） */
function buildRoadIndex(data: OsmData): (s: number, l: number) => boolean {
  const cells = new Set<string>();
  for (const r of data.roads) {
    const w = r[1] as number, pts = r[3] as number[];
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const L = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
      for (let u = 0; u <= L; u += 4) {
        const s = pts[i] + (pts[i + 2] - pts[i]) * u / (L || 1), l = pts[i + 1] + (pts[i + 3] - pts[i + 1]) * u / (L || 1);
        for (let dl = -w / 2; dl <= w / 2; dl += 4) cells.add(`${Math.floor(s / 4)},${Math.floor((l + dl) / 4)}`);
      }
    }
  }
  return (s, l) => cells.has(`${Math.floor(s / 4)},${Math.floor(l / 4)}`);
}
