import { groundBoards, groundPaving, groundStation, installGroundStations, platformFurniture, standingRoom } from './field/ground-stations';
import { installStationPilot, shichidoFloor, stationPilot } from './field/station-pilot';
import {boardBays} from './nameboard-layout';
import { terraceStation } from './field/minato-spans';
import { litConcourse } from './field/south-scope';
import { concourseLight } from './field/concourse-light';
import { southFixtures,releaseStation } from './field/south';
import { northSlab, northStation } from './north/surface';
import { hasNorthPart, northPart } from './north/field';
import { ebisuShelter } from './north/ebisu';
import { terminalSection } from './north/namba';
import { fitPlatform, recessEdge } from './field/railside';
import { mountEntry } from './field/station-entries';
import { planBench } from './field/seating';
import { PLATFORM_TOP, PLATFORM_RISE, PLATFORM_EDGE, TURNOUT_EDGE } from './platform-level';
import {midStation,midRoof} from './field/senshu-mid';
import { cullByDistance } from './cull';
import { recordStationFoot, stationFinish, stationFootMesh, type StationFoot } from './station-finish';
// 駅（ホーム・上屋・駅名標・ベンチ・柵・駅舎・駅前広場・人）。route.stations から生成
// ホーム照明の光源・発光体は環境担当（env/night-lights.ts）
import { shichidoRib } from './north/corridor';
import * as THREE from 'three';
import { stationPlaza } from './station-forecourt';
import { emitParkedCar } from './parked-car';
import { FONT } from '../core/config';
import type { GameContext } from '../core/context';
import type { Station, StationStructure } from '../route/types';
import { basePart, GeoBatch, M, P, onLight } from './batch';
import { registerNameboardFinish, registerPlatformFloor, registerPlatformTrim } from './scenery-pilot-cab-station';
import { canvasTex } from './canvas-tex';
import { addNambaDepartureBoards, registerDepartureBoard } from './station-departure-board';
import { getTerrain } from './terrain';
import { buildMountainStations } from './mountain-stations';
import { T3_GAP, hagoromoSpec } from './hagoromo-branch';
import { buildIndoorStations } from './indoor-station';
import { buildCustomStation } from './custom-stations';
import { buildElevatedConcourse, buildHeritageFacade, buildCoastalSpecialStations, coastalThirdTracks } from './coastal-stations';
import { addCanopyRoof, addCanopyBraces, addPlatformWall, architectureOf } from './station-architecture';
import { isDaigakumae } from '../route/routes/misaki-wakayamako-daigakumae';
import { sakaiAccessOpenings, sakaiConcourseLevel, sakaiSouthSign } from './sakai-station';
import { registerWaitingPassenger, type BoardingSlab } from './scenery-pilot-boarding';

const platMat = new THREE.MeshLambertMaterial({ name: 'platform-slab', color: 0xc9c5bc });
const southPlatform=stationFinish(new THREE.MeshLambertMaterial({name:'platform-slab',color:0xb6b2a9}));
const bodyMat = stationFinish(new THREE.MeshLambertMaterial({ vertexColors: true }));
const SHIRTS = [0x2d3a5a, 0xf0f0f0, 0x6a2a2a, 0x3a5a3a, 0xc8b89a, 0x222222, 0x8a9ab0, 0xd06a3a, 0x5a4a7a, 0xe8d0d8];
const PANTS = [0x22262e, 0x3a3f4a, 0x4a3a2e, 0x6a6a70, 0x1a2a4a];

// 肩から腰にかけて絞り、裾と袖口を細くする。全員が同じ形状を共有する。
const jacket = basePart(new THREE.LatheGeometry([
  [0, -.5], [.44, -.5], [.4, -.19], [.48, .21], [.49, .36], [.4, .44], [.14, .5], [0, .5],
].map(([r, y]) => new THREE.Vector2(r, y)), 10));
const hairCap = basePart(new THREE.SphereGeometry(.5, 12, 7, 0, Math.PI * 2, 0, Math.PI * .55));
const hand = basePart(new THREE.SphereGeometry(.5, 6, 4));
const limb = basePart(new THREE.CylinderGeometry(.5, .36, 1, 6));

function personStyle(rnd: () => number) {
  const h = 1.5 + rnd() * .32, shirtIndex = Math.floor(rnd() * SHIRTS.length), pantsIndex = Math.floor(rnd() * PANTS.length);
  const hair = rnd() < .8 ? 0x241d1a : 0x655448;
  const bag = rnd() < .4 ? [0x222222, 0x6a4a2a, 0xb0a090][Math.floor(rnd() * 3)] : undefined;
  return { h, shirtIndex, pantsIndex, hair, bag };
}

/** 人（立ち姿、ローカル座標 y=0 が床） */
export function person(b: GeoBatch, rnd: () => number, x: number, z: number, ry: number): void {
  standingPerson(b, personStyle(rnd), x, z, ry);
}

/** 配置済みの客を置き換える。床が確認できなければ従来の立ち姿のまま。 */
export function waitingPerson(b: GeoBatch, rnd: () => number, x: number, z: number, ry: number,
  ctx: GameContext, station: string, slabs: readonly BoardingSlab[], face: number, world: THREE.Vector3, yaw: number): void {
  const style = personStyle(rnd);
  if (!registerWaitingPassenger(ctx, station, slabs, face, world, yaw, SHIRTS[style.shirtIndex], style.bag != null))
    standingPerson(b, style, x, z, ry);
}

function standingPerson(b: GeoBatch, { h, shirtIndex, pantsIndex, hair, bag }: ReturnType<typeof personStyle>,
  x: number, z: number, ry: number): void {
  const shirt = SHIRTS[shirtIndex], pants = PANTS[pantsIndex];
  const legH = h * .46, torso = h * .35, shoulder = legH + torso;
  // 追加の乱数を使わず、服の組合せから姿勢だけを変えて同じ並びの再現性を保つ。
  const posture = (shirtIndex + pantsIndex) % 3, lean = [-.025, 0, .025][posture];
  const reading = posture === 2, tiltHead = reading ? .34 : .04;
  const cos = Math.cos(ry), sin = Math.sin(ry);
  const pose = (dx: number, y: number, dz: number, w: number, height: number, depth: number, tilt = 0) =>
    M(x + dx * cos + dz * sin, y, z - dx * sin + dz * cos, ry, w, height, depth, tilt);
  for (const side of [-1, 1]) {
    const step = side * .036;
    b.add('body', limb, pose(side * .083, legH / 2 + .03, step / 2, .155, legH - .04, .194, -step / legH), pants);
    b.add('body', P.cyl6, pose(side * .083, .04, step + .047, .122, .08, .255), 0x242327);
    // 丸い肩を胴体へつなぎ、腕を少し内側へ下げて手が自然に腰の横へ来るようにする。
    const armX = side * .193, elbowY = shoulder - .31 + lean * side;
    b.add('body', hand, pose(armX, shoulder - .09, 0, .124, .154, .151), shirt);
    b.add('body', limb, pose(armX, shoulder - .194, .014, .126, .255, .148, -.12), shirt);
    if (reading && side < 0) {
      b.add('body', limb, pose(armX, elbowY + .055, .136, .098, .262, .114, 1.1), shirt);
      b.add('body', hand, pose(armX, elbowY + .123, .26, .074, .116, .081, .55), 0xdab191);
      b.add('body', P.box, pose(armX, elbowY + .19, .283, .081, .15, .014, .42), 0x202731);
      b.add('body', P.box, pose(armX, elbowY + .194, .274, .07, .127, .006, .42), 0x8da7b4);
    } else {
      b.add('body', limb, pose(armX, elbowY - .105, .051, .097, .244, .114, -.18), shirt);
      b.add('body', hand, pose(armX, elbowY - .26, .081, .066, .131, .09, -.14), 0xdab191);
    }
  }
  b.add('body', jacket, pose(0, legH + torso / 2, 0, .418, torso, .265, lean), shirt);
  b.add('body', P.cyl6, pose(0, shoulder + .031, 0, .119, .09, .126), 0xdab191);
  const faceY = shoulder + .151, faceZ = reading ? .048 : .019;
  b.add('body', P.sphere, pose(0, faceY, faceZ, .19, .247, .206, tiltHead), 0xe0b896);
  b.add('body', hairCap, pose(0, faceY + .009, faceZ - .011, .218, .269, .237, tiltHead - .4), hair);
  b.add('body', hand, pose(0, faceY - .025, faceZ - .072, .194, posture === 1 ? .235 : .154, .115, tiltHead), hair);
  for (const side of [-1, 1]) {
    b.add('body', hand, pose(side * .091, faceY - .01, faceZ, .032, .057, .036), 0xd9ae90);
    b.add('body', hand, pose(side * .037, faceY + .009 - .094 * Math.sin(tiltHead), faceZ + .092 * Math.cos(tiltHead), .018, .009, .012), 0x493a32);
  }
  b.add('body', hand, pose(0, faceY - .019 - .1 * Math.sin(tiltHead), faceZ + .102 * Math.cos(tiltHead), .032, .043, .034, tiltHead), 0xd8ae8a);
  if (bag != null) {
    b.add('body', P.box, pose(.228, shoulder - .78 + lean, .081, .117, .27, .35), bag);
    for (const end of [-1, 1]) b.add('body', P.box, pose(.215, shoulder - .615 + lean, .081 + end * .043, .018, .098, .018, -end * .68), bag);
  }
}

type FixtureBox = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => void;

/** ベンチの鋼製の脚と梁に、独立した座面と背もたれを4組載せる。 */
function benchSeats(box: FixtureBox, x: number, z: number, facing: number, color: number) {
  for (const offset of [-.79, .79]) {
    box(x, 1.13, z + offset, .41, .06, .09, 0x545960);
    box(x, 1.31, z + offset, .085, .37, .08, 0x7f878e);
  }
  box(x, 1.47, z, .11, .09, 2.06, 0x525962);
  for (const dz of [-.81, -.27, .27, .81]) {
    box(x, 1.55, z + dz, .45, .075, .51, color);
    box(x - facing * .2, 1.79, z + dz, .062, .45, .51, color);
  }
}

/** 自販機はホーム側に商品棚、操作部、取り出し口を向ける。 */
function vendingMachine(box: FixtureBox, x: number, z: number, facing: number) {
  box(x, 2.015, z, .7, 1.83, .95, z < 0 ? 0xb73030 : 0x295089);
  const panel = (depth: number, y: number, offset: number, h: number, w: number, color: number) =>
    box(x + facing * depth, y, z + offset, .016, h, w, color);
  panel(.355, 2.38, 0, .9, .84, 0xdce8ee);
  const cans = [0x3384bc, 0xb74e36, 0x519762, 0xe5b738, 0x455671, 0xd39462];
  for (let i = 0; i < 3; i++) {
    panel(.367, 1.99 + i * .28, 0, .04, .8, 0x415469);
    for (let j = 0; j < 6; j++) panel(.367, 2.1 + i * .28, (j - 2.5) * .132, .16, .085, cans[(i + j) % cans.length]);
  }
  panel(.355, 1.74, .27, .28, .19, 0x252d34);
  panel(.367, 1.8, .27, .06, .13, 0x88bdba);
  panel(.355, 1.37, 0, .19, .67, 0x272e34);
}

/** 駅名標のテクスチャ。左に「← prevName」、右に「nextName →」（板を表から見て）。userData に左右の駅名（点検用） */
export function nameTex(sta: Station, prevName: string, nextName: string, ctx?: GameContext): THREE.CanvasTexture {
  // 南海の白地・黒文字、隣駅欄の灰色と線区色の下帯。
  const lineColor = ['りんくうタウン', '関西空港'].includes(sta.name) ? '#45368b' : '#25599b';
  const original = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#737679'; g.fillRect(0, 196, w, h - 196);
    g.fillStyle = lineColor; g.fillRect(0, 282, w, h - 282);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.font = `800 112px ${FONT}`; g.fillText(sta.name, w / 2, 130);
    if (sta.kana) { g.font = `600 34px ${FONT}`; g.fillText(sta.kana, w / 2, 178); }
    g.fillStyle = '#fff'; g.font = `600 40px ${FONT}`; g.textAlign = 'left'; g.fillText('← ' + prevName, 30, 268);
    g.textAlign = 'right'; g.fillText(nextName + ' →', w - 30, 268);
  };
  const tex = canvasTex(1024, 300, original);
  if (ctx) registerNameboardFinish(ctx, enabled => {
    const g = (tex.image as HTMLCanvasElement).getContext('2d')!;
    g.save();
    if (!enabled) original(g, 1024, 300);
    else {
      // 隣駅の左右は元の標識と同一。時刻や乗り場番号など推測が必要な表示は入れない。
      const panel = g.createLinearGradient(0, 0, 0, 196);
      panel.addColorStop(0, '#e3e5e5'); panel.addColorStop(.12, '#fff'); panel.addColorStop(1, '#f6f7f8');
      g.fillStyle = panel; g.fillRect(0, 0, 1024, 300);
      g.fillStyle = '#171819'; g.textAlign = 'center'; g.font = `800 110px ${FONT}`;
      g.fillText(sta.name, 512, sta.kana ? 123 : 140, 946);
      if (sta.kana) { g.font = `600 39px ${FONT}`; g.fillText(sta.kana, 512, 176, 942); }
      g.fillStyle = '#737679'; g.fillRect(0, 203, 1024, 97);
      g.fillStyle = lineColor; g.fillRect(0, 282, 1024, 18);
      g.fillStyle = '#fffef7'; g.font = `700 49px ${FONT}`;
      for (const [left, name] of [[true, prevName], [false, nextName]] as const) {
        if (!name) continue;
        g.textAlign = left ? 'left' : 'right'; g.fillText(name, left ? 92 : 932, 267, 397);
        const x = left ? 38 : 986, d = left ? 1 : -1;
        g.beginPath(); g.moveTo(x + d * 27, 225); g.lineTo(x, 247); g.lineTo(x + d * 27, 269);
        g.strokeStyle = '#f5eeee'; g.lineWidth = 9; g.stroke();
      }
      g.strokeStyle = '#53595a'; g.lineWidth = 8; g.strokeRect(4, 4, 1016, 292);
    }
    g.restore(); tex.needsUpdate = true;
  });
  tex.userData.nameSign = { left: prevName, right: nextName };
  return tex;
}

/** lat = ホームに面する線路の横位置（2面4線駅は待避線）、side = ホームの側、minimal = 駅舎・駅前広場を作らない（対向側ホーム） */
export interface StationBuildOpts { /** ホームを s 方向へずらす [m]（踏切を挟んだ対面ホーム） */ shift?: number; lat?: number; side?: 'L' | 'R'; minimal?: boolean; /** 高架駅: 地面までの高さ（負）。駅舎・広場を地面に置き、ホームを高架上に */ elevatedDy?: number;
  /** 駅舎のホーム上の位置・外観・連絡の種類（未指定は sta.structure。構成のわからない駅は標準の駅舎を中央に置く） */
  end?: StationStructure['end']; link?: StationStructure['link']; style?: StationStructure['style'] }

export function buildStation(ctx: GameContext, sta: Station, prevName: string, nextName: string, opt: StationBuildOpts = {}): THREE.Group {
  const { rng: rnd, track } = ctx;
  const ground = groundStation(ctx.scene, sta.name);
  const pilot = ground || (sta.name === '蛸地蔵' && stationPilot(ctx.scene, sta.name));
  const s0 = sta.platform.from + (opt.shift ?? 0), s1 = sta.platform.to + (opt.shift ?? 0);
  const len = s1 - s0, sc = (s0 + s1) / 2, t = track.trackAt(sc);
  // 右側ホームは左右反転（x と向きを反転）
  const sx = (opt.side ?? sta.platform.side) === 'L' ? 1 : -1;
  const X = (x: number) => sx * x; // ホーム側を負とする横位置
  const grp = new THREE.Group(); grp.position.copy(track.at(sc, opt.lat ?? 0, 0)); grp.rotation.y = -t.phi; ctx.scene.add(grp);
  // Keep the back wall and all furniture fixed. On the outside of a
  // turnout the end of a moving car can swing towards the platform.
  const edge = sta.layout === 'custom' || ctx.route.singleTrack ? TURNOUT_EDGE : 1.54;
  const wash=litConcourse(ctx.route,sta.name);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(6.6 - edge, PLATFORM_TOP, len), wash?concourseLight(ctx,false,true):releaseStation(ctx,sta.name)?southPlatform:platMat);
  plat.position.set(X(-(6.6 + edge) / 2), PLATFORM_TOP / 2, 0); grp.add(plat);
  plat.userData.platformStation = sta.name;
  if(ground)groundPaving(ground,sx,plat);
  else if(northStation(sta.name)||midStation(sta.name)) northSlab(ctx,plat,len*.7,false);
  else registerPlatformFloor(ctx, plat);
  const b = GeoBatch.station();
  const arch = sta.name==='みさき公園'&&!litConcourse(ctx.route,sta.name)?undefined:architectureOf(sta.name);
  const feet: StationFoot[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => { recordStationFoot(feet,X(x),y,z,w,h,d); b.add('body', P.box, M(X(x),y,z,0,w,h,d),col); };
  // 点字帯と白線は天端だけを描く。長さ220m・高さ1cmの側面は低解像度で手前の座席を透過する点を生む。
  registerPlatformTrim(ctx, grp, len, [{ tactile: X(-2.3), white: X(-edge - .125) }],wash?false:undefined);
  registerDepartureBoard(ctx, grp, sta.name, sc, (opt.lat ?? 0) + X(-1.6), sx, X(-3.55), -len * .23);
  b.add('body', P.plane, M(X(-2.3), PLATFORM_TOP + .01, 0, 0, .3, len, 1, -Math.PI / 2), 0xf2c200);
  b.add('body', P.plane, M(X(-edge - .125), PLATFORM_TOP + .008, 0, 0, .25, len, 1, -Math.PI / 2), 0xf4f4f4);
  if(fitPlatform(ctx,sta.name,grp,'RailEdge',len,[X(-edge)],[sx],1))recessEdge(plat,sx);
  else box(-edge - .03, .9 + PLATFORM_RISE, 0, .06, .3, len, 0x9a968c);
  const fittings=southFixtures(ctx,grp,sta.name);
  // 上屋（屋根・梁・柱）
  const rl = len * (arch && arch.kind !== 'hall' ? arch.roofRatio : .62);
  if(sta.name==='石津川'||terraceStation(sta.name))northSlab(ctx,plat,rl);
  if (!pilot && arch?.kind !== 'hall') {
    const roofY = arch ? arch.Yroof : 4.35;
    const fitted=!arch?.roofShape && fitPlatform(ctx,sta.name,grp,'RailRoof',rl,[X(-4.3)],[roofY],4.6);
    if (arch?.roofShape) addCanopyRoof(b, X(-4.3), 4.6, rl, arch);
    else if(!fitted) {
      box(-4.3, roofY, 0, 4.6, .14, rl, arch ? arch.roofColor : 0x6b7680);
      box(-4.3, roofY - .13, 0, 4.4, .12, rl, 0xdcdcd8);
    }
    midRoof(ctx,grp,sta.name,X(-4.3),roofY,4.6,rl,arch?.supportSpacing??10);
    if (arch) addCanopyBraces(b, X(-5), 4.2, rl, arch);
    if(!fitted)box(-2.0, roofY - .2, 0, .1, .35, rl, arch ? arch.roofColor : 0x6b7680);
    for (let z = -rl / 2 + 4; z <= rl / 2 - 4; z += arch ? arch.supportSpacing : 10) {
      if ((arch && sta.name!=='紀ノ川') || !fittings.place('Pier',X(-5),PLATFORM_TOP,z,0,(roofY-.33-PLATFORM_TOP)/2.51))
        box(-5.0, roofY - 1.7 + PLATFORM_RISE / 2, z, .2, 3.1 - PLATFORM_RISE, .2, arch ? arch.supportColor ?? 0x8a9096 : 0x8a9096);
      box(-4.3, roofY - .25, z, 4.2, .16, .14, arch ? arch.supportColor ?? 0x8a9096 : 0x8a9096);
    }
  }
  if (!ground && arch?.kind === 'platform-wall') {
    addPlatformWall(b, X(-6.6), rl, arch);
  }
  // 柵（ホーム裏側）。蛸地蔵は階段・スロープの踊り場を開けた専用柵。
  if (!pilot) {
    const stairOpening: number | undefined = undefined;
    for (let z = -len / 2; z <= len / 2; z += 2.5) if ((arch?.kind !== 'platform-wall' || Math.abs(z) > rl / 2) && (stairOpening === undefined || Math.abs(z - stairOpening) > 1.2)) box(-6.55, 1.75 + PLATFORM_RISE, z, .06, 1.3, .06, 0x8a9096);
    const segments = arch?.kind === 'platform-wall' ? [[-len / 2, -rl / 2], [rl / 2, len / 2]] : stairOpening === undefined ? [[-len / 2, len / 2]] : [[-len / 2, stairOpening - 1.2], [stairOpening + 1.2, len / 2]];
    for (const [from, to] of segments) {
      box(-6.55, 2.35 + PLATFORM_RISE, (from + to) / 2, .05, .06, to - from, 0x8a9096);
      box(-6.55, 1.8 + PLATFORM_RISE, (from + to) / 2, .02, .9, to - from, 0x9fb0a8);
    }
  }
  // ベンチ・自販機・ごみ箱・時計
  const fixture: FixtureBox = (x,y,z,w,h,d,col) => box(x,y + PLATFORM_RISE,z,w,h,d,col);
  const layout = ground && platformFurniture(ground, sx);
  if (layout) {
    for (const z of layout.benches) {
      if (!planBench(ctx,[plat],X(-5.36),z,sx,layout.colour)) benchSeats(fixture,-5.36,z,1,layout.colour);
    }
  } else for (let z = -rl / 2 + 8; z <= rl / 2 - 8; z += 16) {
    if(sta.name==='七道'&&northPart(ctx.scene,'Bench',M(X(-5.4),PLATFORM_TOP,z,sx>0?0:Math.PI),grp))continue;
    if (!planBench(ctx,[plat],X(-5.4),z,sx,0x2a6aa8)) benchSeats(fixture, -5.4, z, 1, 0x2a6aa8);
  }
  for (const z of layout?.machines ?? [-rl / 2 + 3, rl / 2 - 14]) {
    if(northStation(sta.name)&&northPart(ctx.scene,'Vending',M(X(-6),PLATFORM_TOP,z,0),grp))continue;
    if (!fittings.place(z<0?'Red':'Blue',X(-6),PLATFORM_TOP,z,sx<0?Math.PI:0)) vendingMachine(fixture, -6, z, 1);
    else feet.push({x:X(-6),z,w:.68,d:.93});
  }
  fittings.build();
  if (!pilot) box(-4.3, 3.7, 0, .1, .5, .5, 0x222222);
  const waitingZ=ground && standingRoom(ctx,ground,sx,len);
  const occupied:number[]=[];
  // 人（ホーム上、停車駅のみ多め）
  const n = opt.minimal ? 10 : sta.pass && !sta.loop && !sta.island ? 6 : 22;
  for (let k = 0; k < n; k++) {
    const sample = (rnd() - .5) * len * .8, x = -(3.0 + rnd() * 2.8);
    const z = waitingZ ? waitingZ(x,sample) : sample;
    if(Math.abs(x+4)<.48)occupied.push(z);
    b.parent = new THREE.Matrix4().makeTranslation(0, PLATFORM_TOP, 0);
    const ry = rnd() < .7 ? (sx > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd() * 6;
    if (k % 2 === 0) waitingPerson(b, rnd, X(x), z, ry, ctx, sta.name, [plat], sx,
      grp.localToWorld(new THREE.Vector3(X(x), PLATFORM_TOP, z)), grp.rotation.y + ry);
    else person(b, rnd, X(x), z, ry);
    b.parent = null;
  }

  // 駅舎・駅前広場（ホーム裏、中央付近）。高架駅は地上（gy）に置き、ホームへ上がる階段を付ける
  // 新今宮はJR高架を跨ぐ専用の駅舎と橋脚を持つ。既存ホーム、旅客、
  // 駅前の歩行者と車の位置および乱数の進み方はそのままにする。
  const shin = sta.name==='新今宮' && hasNorthPart(ctx.scene,'NM_Concourse') && terminalSection(ctx.route);
  const bd = 10, bx = -(7.2 + bd / 2), gy = opt.elevatedDy ?? 0;
  if (gy) {
    b.parent = new THREE.Matrix4().makeTranslation(0, gy, 0);
    // 高架下からホームへの階段室
    // The two divided carriageways below Shin-Imamiya have a through
    // span. Keep the same stair head and end its enclosure in the deck.
    const bottom = shin ? -gy-1.1 : 0;
    const top = -gy + 1.2 + PLATFORM_RISE;
    box(-5.2, (top+bottom)/2, len * .2, 2.6, top-bottom, 7, 0xd8d4ca);
    // This small roof belongs to the street-level enclosure. With the
    // through span it would hang by itself, 4.11 m over the pavement.
    if (!shin) box(-5.2, PLATFORM_TOP + 2.6, len * .2, 2.8, .2, 7.4, 0x6b7680);
  }
  // 駅舎の位置: 局所 +z = s の減る向き（なんば寄り）。構成（structure）が無ければ中央。ends = 両端に小さな駅舎を1棟ずつ
  const stc = sta.structure, endPos = opt.end ?? stc?.end ?? 'center', wood = (opt.style ?? stc?.style) === 'wood-western';
  const link = opt.link ?? stc?.link;
  const { bwU,bzs,pz,plazaX0,plazaX1,plazaL } = stationPlaza(len,endPos,wood);
  const entry = !shin && !opt.minimal && !stc && !wood && bwU===26 && bzs.length===1
    ? mountEntry(ctx,sta.name,grp,sx,gy,bzs[0]) : undefined;
  // 階段口（跨線橋・地下道への降り口）の位置: 駅舎の反対側の少し内側。構成が無い駅は従来どおり対向側ホームだけ（len の 18%）
  const linkZ = endPos === 'namba' ? bzs[0] - bwU / 2 - 14 : endPos === 'wakayama' ? bzs[0] + bwU / 2 + 14 : endPos === 'ends' ? 0 : len * .18;
  const drawStairs = !pilot && ((!stc && opt.minimal) || (!!stc && link === 'underpass'));
  // Place signs after recording the existing waiting positions; never move
  // passengers or consume extra random numbers to make room for a board.
  const signs:number[]=[];
  const spacing=arch&&arch.kind!=='hall'?arch.supportSpacing:10;
  const supports:number[]=[];
  for(let z=-rl/2+4;z<=rl/2-4;z+=spacing)supports.push(z);
  for(const target of layout ? [] : [-len*.3,0,len*.3]){
    for(let i=0;i<Math.ceil(len*2);i++){
      const z=target+Math.ceil(i/2)*(i%2?-.5:.5);
      if(Math.abs(z)>len/2-2||Math.abs(z)<4.5||signs.some(p=>Math.abs(p-z)<4))continue;
      if((drawStairs&&Math.abs(z-linkZ)<6.7)||(gy&&Math.abs(z-len*.2)<5.7))continue;
      if(supports.some(p=>Math.abs(p-z)<2.14)||occupied.some(p=>Math.abs(p-z)<2.05))continue;
      signs.push(z);break;
    }
  }
  const signParent=b.parent; b.parent=null;
  for (const z of signs) {
    for(const dz of [-1.5,1.5])box(-4,PLATFORM_TOP+.7,z+dz,.08,1.4,.08,0x777d84);
    box(-4,PLATFORM_TOP+1.9,z,.09,1.03,3.43,0x454c50);
  }
  b.parent=signParent;
  if (!opt.minimal && ground) {
    // The new entrances have their own courts. Preserve the draw order for people
    // and bike colours so the next station keeps its original passenger positions.
    for (let k=0;k<10;k++) { rnd(); rnd(); rnd(); personStyle(rnd); }
    const racks=pz-len*.3;
    for (let z=racks-6;z<racks+6;z+=.6) rnd();
  } else if (!opt.minimal) {
  if (!entry) {
    b.add('body', P.plane, M(X(-(plazaX0 + plazaX1) / 2), .083, pz, 0, plazaX1 - plazaX0, plazaL, 1, -Math.PI / 2), 0x6a6c70); // 広場の舗装
    for (let z = -plazaL * .35; z < plazaL * .35; z += 3) box(-28, .103, pz + z, 4.5, .02, .1, 0xeeeeee); // 駐車枠
  }
  for (const bz of bzs) {
    if (entry || shin) continue;
    if (wood) {
      // 洋風木造駅舎（淡輪: 1925年竣工。屋根は黒）
      b.add('body', P.boxB, M(X(bx), 0, bz, 0, bd - 1, 4.6, bwU), 0xe6dcc2);
      b.add('body', P.gable, M(X(bx), 4.6, bz, 0, bd + 1.2, 2.6, bwU + 1.2), 0x2a2c30);
      box(bx - (bd - 1) / 2 - .02, 1.7, bz, .04, 2.6, 6, 0x2b343d); // 出入口
      for (let z = -bwU / 2 + 2.5; z < bwU / 2 - 1; z += 3.4) if (Math.abs(z) > 3.2) box(bx - (bd - 1) / 2 - .02, 2.6, bz + z, .04, 1.3, 1.6, 0x2b343d);
      continue;
    }
    if (pilot) continue; // Both gatehouses have already been placed at the south end.
    b.add('body', P.boxB, M(X(bx), 0, bz, 0, bd, 7.5, bwU), 0xe8e4da);
    box(bx, 7.75, bz, bd + .6, .5, bwU + .6, 0x6b7680);
    box(bx - bd / 2 - .02, 2.0, bz, .04, 3.2, Math.min(8, bwU - 4), 0x2b343d); // 出入口ガラス
    box(bx - bd / 2 - 1.2, 3.8, bz, 2.4, .15, Math.min(10, bwU - 3), 0x8a9096); // 庇
    for (let z = -bwU / 2 + 2; z < bwU / 2 - 1; z += 3.2) if (Math.abs(z) > 5 || bwU < 18) box(bx - bd / 2 - .02, 5.4, bz + z, .04, 1.3, 2, 0x2b343d);
  }
  // 広場の人・タクシー・バス停
  for (let k = 0; k < 10; k++) person(b, rnd, X(-(19 + rnd() * 4)), pz + (rnd() - .5) * Math.min(40, plazaL), rnd() * 6);
  const taxiX=entry?.westLoop ? -25.8 : -24.4;
  for (const z of [-14, -9]) {
    emitParkedCar(b, X(taxiX), .083, pz + z, 0, 0xd8b63c, true, 0);
    box(taxiX, 1.603, pz + z - .25, .38, .16, .22, 0xf4f4f4);
  }
  box(-20, 1.3, pz + 14, .1, 2.6, .1, 0x777777); box(-20, 2.5, pz + 14, .05, .5, .5, 0x2a7ab8);
  // 駐輪場
  const shelterZ = shin ? sc-shin.mapS(8576) : pz-len*.3;
  const shelterX = shin ? -8.64 : -12;
  box(shelterX, 2.1, shelterZ, 3, .06, 14, 0x9aa4ae);
  const racks = pz - len*.3;
  for (let z = racks-6; z < racks+6; z += .6) box(shelterX, .5, shin?shelterZ+(z-racks):z, 1.6, .9, .05, [0x333333, 0x9a2a2a, 0x2a4a8a, 0xcccccc][Math.floor(rnd() * 4)]);
  }
  if (!gy && drawStairs) {
    // 跨線橋・地下道の階段口（簡易）。跨線橋の階段室と橋は buildFootbridge
    box(-4.6, 2.3 + PLATFORM_RISE, linkZ, 2.2, 2.4, 9, 0xd8d4ca);
    box(-4.6, 3.6 + PLATFORM_RISE, linkZ, 2.6, .2, 9.6, 0x6b7680);
  }
  b.parent = null;
  if (gy) {
    // 高架駅のホーム: 高架の外側に張り出した床（支柱付き）
    box(-4.1, -.2, 0, 5, .5, len, 0xb9b5ac);
    if (!shin) for (let z = -len / 2 + 5; z < len / 2; z += 15) box(-5.4, gy / 2 - .2, z, .7, -gy, .7, 0xb9b5ac);
  }
  b.build({ body: wash?concourseLight(ctx,false,false):bodyMat }, grp);
  const contact = stationFootMesh(feet, [{x:X(-4.1),z:0,w:5,d:len}]);
  if (contact) { grp.add(contact); contact.updateWorldMatrix(true,false); cullByDistance(ctx,contact,85); }

  // 駅名標（ホーム）・駅舎の看板
  // 板の表の右は、左側ホーム（sx = 1）では進行方向（次の駅）、右側ホームでは後ろ（前の駅）を向く
  if (ground) {
    groundBoards(ctx,ground,sta,grp,sx,prevName,nextName);
    return grp;
  }
  const tex = sx > 0 ? nameTex(sta, prevName, nextName, ctx) : nameTex(sta, nextName, prevName, ctx);
  const signMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .05 });
  for (const z of signs) {
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.0), signMat);
    bb.name="StationName_"+sta.name; bb.position.set(X(-3.952), 3.0 + PLATFORM_RISE, z); bb.rotation.y = sx * Math.PI / 2; grp.add(bb);
  }
  if (pilot) {
    // The platform signs stay, the two gatehouses supply their own lettering.
    onLight(ctx, f => { signMat.emissiveIntensity = .05 + f * .75; });
    return grp;
  }
  const bTex = canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#1d2a5a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = `800 ${entry?146:120}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sta.name + '駅', w / 2, h / 2 + 6);
  });
  const bsMat = new THREE.MeshLambertMaterial({ map: bTex, emissive: 0xffffff, emissiveMap: bTex, emissiveIntensity: .05 });
  // 駅舎の正面看板（広場側）と線路側
  if (!opt.minimal) {
  if (shin) {
    const front = new THREE.Mesh(new THREE.PlaneGeometry(6.12,1.15), bsMat);
    front.position.set(X(-13.69), gy+4.77, sc-shin.mapS(8505.98));
    front.rotation.y = -sx * Math.PI / 2; grp.add(front);
  } else {
  const front = new THREE.Mesh(entry?new THREE.PlaneGeometry(5.48,entry.fascia ? .89 : 1.02):new THREE.PlaneGeometry(9, 1.7), bsMat);
  front.position.set(X(bx - bd / 2 - .05), (wood ? 5.0 : 6.4) + gy, bzs[0]); front.rotation.y = -sx * Math.PI / 2; grp.add(front);
  if(entry) front.position.set(X(entry.fascia?-19.14:-17.46+entry.setback),gy+(entry.fascia?4.014:3.81),entry.center);
  const back = new THREE.Mesh(entry?new THREE.PlaneGeometry(5.6,1.05):new THREE.PlaneGeometry(9, 1.7), bsMat);
  back.position.set(X(bx + bd / 2 + .05), (wood ? 5.0 : 6.4) + gy, bzs[0]); back.rotation.y = sx * Math.PI / 2; grp.add(back);
  if(entry) back.position.y=gy+(entry.high?5.2:3.61);
  }
  }

  onLight(ctx, f => { signMat.emissiveIntensity = bsMat.emissiveIntensity = .05 + f * .75; });
  return grp;
}

/** 島式ホーム（幅 PW、両側に線路）。lat = ホーム中心の横位置。駅名標は rev で前後を入れ替え（対向側） */
const PW0 = 6;
export function buildIsland(ctx: GameContext, sta: Station, prevName: string, nextName: string, lat: number, PW = PW0,
  opt: { /** 設計線形での線路中心〜床端 */ setback?: number; /** 跨線橋への階段口 */ stairs?: boolean; /** 上屋の長さ（ホーム長に対する割合） */ roof?: number; /** 屋内式の駅: ホーム上屋と柱を作らない（大屋根が覆う。world/indoor-station.ts） */ indoor?: boolean; /** 直線勾配上の島式ホーム: 床と設備を同じ勾配に合わせる */ followGrade?: boolean } = {}): THREE.Group {
  const { rng: rnd, track } = ctx;
  const s0 = sta.platform.from, s1 = sta.platform.to;
  const len = s1 - s0, sc = (s0 + s1) / 2, t = track.trackAt(sc);
  const grp = new THREE.Group(); grp.position.copy(track.at(sc, lat, 0)); grp.rotation.y = -t.phi;
  if (opt.followGrade) {
    grp.rotateX(Math.atan2(track.trackAt(s1).y - track.trackAt(s0).y, len));
    // 床上面中心を線路上の基準標高＋PLATFORM_TOPに保つ。
    grp.position.add(new THREE.Vector3(0, PLATFORM_TOP, 0))
      .sub(new THREE.Vector3(0, PLATFORM_TOP, 0).applyQuaternion(grp.quaternion));
  }
  ctx.scene.add(grp);
  const below = ctx.route.airportBridge && sta.name === 'りんくうタウン';
  const above = ctx.route.airportBridge && sta.name === '関西空港';
  // 関西空港駅の明灰色タイル。屋内照明の反射を残し、通常駅の床材とは分ける。
  const terminal=litConcourse(ctx.route,sta.name);
  const platformMat=terminal?concourseLight(ctx,!!above,true):releaseStation(ctx,sta.name)?southPlatform:platMat;
  const accessZ = (ctx.route.airportBridge?.islandAtStart ? -1 : 1) * (below ? 5 : 9);
  const access = (z: number) => (below || above) && Math.abs(z - accessZ) < 6;
  const floors: BoardingSlab[] = [];
  // Widen only the track-facing sides of each slab, never a stair opening.
  const lip = (opt.setback ?? 1.7) - PLATFORM_EDGE;
  const slab = (x: number, width: number, from: number, to: number) => {
    const left = x - width / 2 <= -PW / 2 + 1e-6 ? lip : 0;
    const right = x + width / 2 >= PW / 2 - 1e-6 ? lip : 0;
    x += (right - left) / 2;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width + left + right, PLATFORM_TOP, to-from), platformMat);
    mesh.position.set(x,PLATFORM_TOP / 2,(from+to)/2); grp.add(mesh); floors.push(mesh);
    mesh.userData.platformStation = sta.name;
    if(!northStation(sta.name))registerPlatformFloor(ctx, mesh);
  };
  for (const face of [-1, 1]) {
    if (PW >= 3.5) registerDepartureBoard(ctx, grp, sta.name, sc, lat + face * PW / 2, face,
      face * (PW / 2 - 1.5), -len * .23);
  }
  const pilot = sta.name === '七道' && stationPilot(ctx.scene, sta.name);
  const sakai = sta.name === '堺';
  const sakaiSouth = sakai ? sakaiSouthSign(ctx.route) : 1;
  const sakaiOpenings = sakai ? sakaiAccessOpenings(ctx.route, len) : [];
  const slabWithSakaiOpenings = () => {
    let start = -len / 2;
    for (const o of [...sakaiOpenings].sort((a, b) => a.z - b.z)) {
      const from = o.z - o.depth / 2, to = o.z + o.depth / 2;
      slab(0, PW, start, from);
      for (const side of [-1, 1]) {
        const inner = o.x + side * o.width / 2, outer = side * PW / 2;
        slab((inner + outer) / 2, Math.abs(outer - inner), from, to);
      }
      start = to;
    }
    slab(0, PW, start, len / 2);
  };
  if (below) {
    slab(0,PW,-len/2,accessZ-4.6);
    slab(0,PW,accessZ+4.6,len/2);
    for (const side of [-1,1]) slab(side*(PW+2)/4,(PW-2)/2,accessZ-4.6,accessZ+4.6);
  } else if (sakai) slabWithSakaiOpenings();
  else slab(0,PW,-len/2,len/2);
  if (pilot) {
    shichidoFloor(floors[0].geometry, pilot.sign);
    // Use the existing local switch for a separately supplied roof and posts.
    // The station itself remains outdoors. No change to sta.indoor or the caller.
    opt = { ...opt, indoor: true };
  }
  const b = GeoBatch.station();
  const arch = sta.name==='みさき公園'&&!litConcourse(ctx.route,sta.name)?undefined:architectureOf(sta.name);
  const feet: StationFoot[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => { recordStationFoot(feet,x,y,z,w,h,d); b.add('body', P.box, M(x,y,z,0,w,h,d),col); };
  if (above) {
    // 目地は3mピッチの横目地と、ホーム中央・端の縦目地を薄い段差で表す。
    for (let z = -len / 2 + 3; z < len / 2; z += 3) box(0, PLATFORM_TOP + .005, z, PW - 1.8, .008, .045, 0x878a87);
    for (const x of [-PW / 2 + .94, 0, PW / 2 - .94]) box(x, PLATFORM_TOP + .006, 0, .045, .008, len - .08, 0x878a87);
  }
  registerPlatformTrim(ctx, grp, len, [-1, 1].map(sx =>
    ({ tactile: sx * (PW / 2 - .7), white: sx * (PW / 2 + lip - .125) })),terminal?!!above:undefined);
  for (const sx of [-1, 1]) {
    const e = sx * PW / 2;
    b.add('body', P.plane, M(e - sx * .7, PLATFORM_TOP + .01, 0, 0, .3, len, 1, -Math.PI / 2), 0xf2c200); // 点字ブロック
    b.add('body', P.plane, M(e + sx * (lip - .125), PLATFORM_TOP + .008, 0, 0, .25, len, 1, -Math.PI / 2), 0xf4f4f4); // 白線
    if (floors.length===1&&fitPlatform(ctx,sta.name,grp,'RailEdge',len,[e+sx*lip],[sx],1))recessEdge(floors[0],sx);
    else box(e + sx * (lip - .03), .9 + PLATFORM_RISE, 0, .06, .3, len, 0x9a968c);
  }
  const fittings=southFixtures(ctx,grp,sta.name);
  // 上屋（中央の柱1列）
  const rl = len * (sakai ? .85 : sta.layout === 'hamadera' ? .7 : (arch && arch.kind !== 'hall' ? arch.roofRatio : (opt.roof ?? .7)));
  if(sta.name==='湊'||terraceStation(sta.name))for(const floor of floors)northSlab(ctx,floor,rl);
  if(northStation(sta.name)||midStation(sta.name)) for(const f of floors) northSlab(ctx,f,rl,arch?.kind==='hall');
  const ebisu=sta.name==='今宮戎'&&hasNorthPart(ctx.scene,'NM_Gable')&&hasNorthPart(ctx.scene,'NM_Arch');
  const occupied:number[]=[];
  if (!sakai && !opt.indoor && !ebisu && arch?.kind !== 'hall') {
    const roofY = arch ? arch.Yroof : 4.35;
    midRoof(ctx,grp,sta.name,0,roofY,PW-.8,rl,arch?.supportSpacing??10,above?accessZ:undefined);
    if(northStation(sta.name)&&arch?.roofShape==='butterfly') {
      for(let z=-rl/2+5;z<=rl/2-5;z+=10)
        northPart(ctx.scene,'Bay',M(0,roofY,z,0,(PW-.8)/5.2,1,1),grp);
    }
    const fitted=!arch?.roofShape && fitPlatform(ctx,sta.name,grp,'RailRoof',rl,[0],[roofY],PW-.8);
    if (arch?.roofShape) addCanopyRoof(b, 0, PW - .8, rl, arch);
    else if(!fitted) {
      const spans = above ? [[-rl/2, accessZ-6],[accessZ+6,rl/2]] : [[-rl/2, rl/2]];
      for (const [a,b] of spans) {
        box(0, roofY, (a+b)/2, PW - .8, .14, b-a, arch ? arch.roofColor : 0x6b7680);
        box(0, roofY - .13, (a+b)/2, PW - 1, .12, b-a, 0xdcdcd8);
      }
    }
    if (arch) addCanopyBraces(b, 0, PW - 1.2, rl, arch);
    if(!fitted)for (const sx of [-1, 1]) box(sx * (PW / 2 - .45), roofY - .2 + (arch?.roofShape === 'butterfly' && sta.layout === 'custom' ? .55 : 0), 0, .1, .35, rl, arch ? arch.roofColor : 0x6b7680);
    for (let z = -rl / 2 + 4; z <= rl / 2 - 4; z += arch ? arch.supportSpacing : 10) {
      if (access(z) || (sakai && sakaiOpenings.some(o => Math.abs(z - o.z) < o.depth / 2 + 1))) continue;
      if (arch || !fittings.place('Pier',0,PLATFORM_TOP,z,0,(roofY-.33-PLATFORM_TOP)/2.51))
        box(0, roofY - 1.7 + PLATFORM_RISE / 2, z, .22, 3.1 - PLATFORM_RISE, .22, arch ? arch.supportColor ?? 0x8a9096 : 0x8a9096);
      if (arch?.roofShape === 'butterfly' && sta.layout === 'custom' && (PW === 6 || sta.name === '岸里玉出'))
        shichidoRib(b, z, roofY, sta.name === '住吉大社' ? arch.supportColor : undefined, (PW - .8) / 5.2);
      else box(0, roofY - .25, z, PW - 1.2, .16, .14, arch ? arch.supportColor ?? 0x8a9096 : 0x8a9096);
    }
  }
  const {boards:signs}=boardBays(len,rl,arch&&arch.kind!=='hall'?arch.supportSpacing:10,
    len*(sakai?.26:.3),!!below,sakai?sakaiOpenings:[]);
  // ベンチ（背中合わせ）・自販機・時計
  const fixture: FixtureBox = (x,y,z,w,h,d,col) => box(x,y + PLATFORM_RISE,z,w,h,d,col);
  for (let z = -rl / 2 + 8; z <= rl / 2 - 8; z += 16) for (const sx of [-1, 1]) {
    if (access(z) || (sakai && sakaiOpenings.some(o => Math.abs(z - o.z) < o.depth / 2 + 1))) continue;
    if(signs.some(board=>Math.abs(board-z)<2.9))continue;
    if (below && Math.abs(z - (Math.round((z + 78) / 12) * 12 - 78)) < 1.5) continue;
    const bench = above ? 0xe78043 : below ? 0xc8beb0 : 0x2a6aa8;
    if(sta.name==='七道'&&northPart(ctx.scene,'Bench',M(sx*.55,PLATFORM_TOP,z,sx>0?0:Math.PI),grp))continue;
    if (!planBench(ctx,floors,sx*.55,z,sx,bench)) benchSeats(fixture, sx * .55, z, sx, bench);
  }
  for (const z of [-rl / 2 + 3, rl / 2 - 14]) {
    if(northStation(sta.name)&&northPart(ctx.scene,'Vending',M(0,PLATFORM_TOP,z,0),grp))continue;
    if (!fittings.place(z<0?'Red':'Blue',0,PLATFORM_TOP,z,z<0?Math.PI:0)) vendingMachine(fixture, 0, z, z < 0 ? -1 : 1);
    else feet.push({x:0,z,w:.68,d:.93});
  }
  for(const z of signs){
    if(below&&fittings.place('RinkuBoard',0,PLATFORM_TOP,z,0)){
      for(const dz of [-1.49,1.49])feet.push({x:0,z:z+dz,w:.36,d:.32});
    }else{
      for(const dz of [-1.5,1.5])box(0,PLATFORM_TOP+.7,z+dz,.08,1.4,.08,0x777d84);
      box(0,PLATFORM_TOP+1.9,z,below?.144:.09,1.03,3.43,0x454c50);
    }
  }
  fittings.build();
  if (!pilot) box(0, 3.7, below || above ? 22 : 6, .5, .5, .1, 0x222222);
  // 階段口（跨線橋へ。ホーム中央）
  if (sakai) {
    const terrain = getTerrain(ctx);
    const sakaiFloor = sakaiConcourseLevel(terrain.groundY(sc) - terrain.trackY(sc));
    for (const opening of sakaiOpenings.filter(o => o.kind === 'stairs')) {
      const count = Math.ceil((PLATFORM_TOP - sakaiFloor) / .17);
      const stepDepth = opening.depth / count, stepHeight = (PLATFORM_TOP - sakaiFloor) / count;
      for (let i = 0; i < count; i++) {
        const z = opening.z + sakaiSouth * ((i + .5) * stepDepth - opening.depth / 2);
        const top = PLATFORM_TOP - stepHeight * (i + 1);
        box(0, top - stepHeight / 2, z, opening.width, stepHeight, stepDepth, 0xaaa79f);
        // 中央改札側では階段とエスカレーターが並ぶ。
        if (opening.z === 0) {
          box(sakaiSouth * .7, top + .01, z, .95, .02, stepDepth - .02, 0x626966);
          for (const x of [.17, 1.23]) {
            box(sakaiSouth * x, top + .44, z, .08, .88, stepDepth, 0xaebdba);
            box(sakaiSouth * x, top + .9, z, .11, .07, stepDepth, 0x454b49);
          }
        }
      }
      for (const side of [-1, 1]) {
        const x = side * (opening.width / 2 + .12);
        box(x, .9 + PLATFORM_RISE, opening.z, .18, 1.3, opening.depth + .3, 0x8e918f);
        box(x, 2.02 + PLATFORM_RISE, opening.z, .08, .08, opening.depth, 0x6b7072);
        for (const z of [opening.z - opening.depth / 2, opening.z, opening.z + opening.depth / 2]) box(x, 1.7 + PLATFORM_RISE, z, .08, .7, .08, 0x6b7072);
      }
    }
    const ev = sakaiOpenings.find(o => o.kind === 'elevator')!;
    box(ev.x, (3.7 + sakaiFloor) / 2, ev.z, ev.width, 3.7 - sakaiFloor, ev.depth, 0x96a8a7);
    for (const level of [PLATFORM_TOP, sakaiFloor]) for (const side of [-1, 1]) {
      box(ev.x + side * .32, level + 1.04, ev.z + sakaiSouth * (ev.depth / 2 + .015),
        .62, 2.08, .035, 0x69797c);
    }
  } else if (!pilot && !below && !above && (opt.stairs ?? true)) {
    box(0, 1.6 + PLATFORM_RISE, 0, 2.6, 1.0, 14, 0xd8d4ca);
    for (const sx of [-1, 1]) box(sx * 1.32, 2.6 + PLATFORM_RISE, 0, .06, 1.0, 14, 0x9aa0a6);
  }
  // 人（両側の乗車位置付近）
  for (let k = 0; k < 26; k++) {
    const randomZ = (rnd() - .5) * len * .8, randomSide = rnd() < .5 ? -1 : 1;
    // 頭端駅では短い編成にも乗れるよう、同じ側の待ち客を一定間隔で分散。
    // 左右とも移動客と立ち客を混ぜ、客同士が重なる初期位置を作らない。
    const z = opt.followGrade ? ((Math.floor(k / 2) + .5) / 13 - .5) * len * .92 + (k % 2 === 1 ? 2.4 : 0) : randomZ;
    const sx = opt.followGrade ? (Math.floor(k / 2) % 2 === 0 ? -1 : 1) : randomSide;
    if (sakai && sakaiOpenings.some(o => Math.abs(z - o.z) < o.depth / 2 + 1.5)) continue;
    if (Math.abs(z) < 8) continue;
    b.parent = new THREE.Matrix4().makeTranslation(0, PLATFORM_TOP, 0);
    // 人の腕・かばんまで黄色線の内側。狭いホームも幅に追従する。
    const x = sx * Math.min(1.0 + rnd(), Math.max(0, PW / 2 - 1));
    if(ebisu&&Math.abs(Math.abs(x)-1.315)<.65)occupied.push(z);
    const ry = rnd() < .7 ? (sx > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd() * 6;
    if (k % 2 === 0) waitingPerson(b, rnd, x, z, ry, ctx, sta.name, floors, sx,
      grp.localToWorld(new THREE.Vector3(x, PLATFORM_TOP, z)), -t.phi + ry);
    else person(b, rnd, x, z, ry);
    b.parent = null;
  }
  if(ebisu)ebisuShelter(ctx,grp,rl,occupied);
  const furnishing=terminal?concourseLight(ctx,!!above,false):bodyMat;
  b.build({ body: furnishing }, grp);
  const contact = stationFootMesh(feet, floors.map(f => {
    const {width,depth}=f.geometry.parameters;
    return {x:f.position.x,z:f.position.z,w:width,d:depth};
  }));
  if (contact) { grp.add(contact); contact.updateWorldMatrix(true,false); cullByDistance(ctx,contact,85); }

  // 左（-X）を向く面は表の右が後ろ（前の駅）、右（+X）を向く面は表の右が進行方向（次の駅）
  // At Rinku the inward faces serve JR (platforms 2/3). Only the
  // neighbouring name on that side changes, including on reversed routes.
  const label = (name: string, side: number) =>
    below && (lat - 2) * side < 0 && name === '泉佐野' ? '日根野' : name;
  const tex = nameTex(sta, label(nextName,-1), label(prevName,-1), ctx);
  const tex2 = nameTex(sta, label(prevName,1), label(nextName,1), ctx);
  const signMats = [tex, tex2].map(tx => new THREE.MeshLambertMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .05 }));
  for (const z of signs) for (const [k, sx] of [[0, -1], [1, 1]] as const) {
    // 島式ホームでは、それぞれの線路に表示面を向ける。
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.0), signMats[k]);
    bb.name="StationName_"+sta.name; bb.position.set(sx * (below?.075:.048), 3.0 + PLATFORM_RISE, z); bb.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2; grp.add(bb);
  }
  onLight(ctx, f => { for (const m of signMats) m.emissiveIntensity = .05 + f * .75; });
  return grp;
}

/** 島式駅の駅舎（自線側の最も外の線路 loopLat の外）と跨線橋。centers = 跨線橋が階段でつながる島式ホームの中心の横位置。compact = 駅舎・広場を小さくする（島式1面2線） */
function buildIslandConcourse(ctx: GameContext, sta: Station, loopLat: number, centers: number[], compact = false): void {
  if (sta.elevated) { buildElevatedConcourse(ctx, sta, centers, loopLat, { noScreen: sta.indoor }); return; }
  const { track } = ctx;
  const sc = (sta.platform.from + sta.platform.to) / 2, t = track.trackAt(sc);
  const grp = new THREE.Group(); grp.position.copy(track.at(sc, 0, 0)); grp.rotation.y = -t.phi; ctx.scene.add(grp);
  const b = GeoBatch.station();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => b.add('body', P.box, M(x, y, z, 0, w, h, d), col);
  // 駅舎（外側の線路の外、2階で跨線橋につながる）
  const bd = compact ? 10 : 12, bw = compact ? 22 : 24, bx = loopLat - (compact ? 2.8 : 3.2) - bd / 2, plazaW = compact ? 16 : 24;
  b.add('body', P.boxB, M(bx, 0, 0, 0, bd, 11.5, bw), 0xe8e4da);
  box(bx, 11.75, 0, bd + .6, .5, bw + .6, 0x6b7680);
  box(bx - bd / 2 - .02, 2.0, 0, .04, 3.2, 8, 0x2b343d);
  box(bx - bd / 2 - 1.2, 3.8, 0, 2.4, .15, 10, 0x8a9096);
  for (let z = -bw / 2 + 2; z < bw / 2 - 1; z += 3.2) if (Math.abs(z) > 5) box(bx - bd / 2 - .02, 8.5, z, .04, 1.6, 2, 0x2b343d);
  b.add('body', P.plane, M(bx - bd / 2 - plazaW / 2, .04, 0, 0, plazaW, 60, 1, -Math.PI / 2), 0x6a6c70);
  // 跨線橋（駅舎 → 両方の島式ホーム。架線の上を通す）
  const x0 = bx + bd / 2, x1 = centers[centers.length - 1] + 2, yb = 8.4, w = 4;
  box((x0 + x1) / 2, yb + 1.5, 0, x1 - x0, 3, w, 0xdedad0); // 通路
  box((x0 + x1) / 2, yb + 3.1, 0, x1 - x0 + .4, .2, w + .4, 0x6b7680); // 屋根
  for (let x = x0 + 2; x < x1; x += 2.2) for (const sz of [-1, 1]) box(x, yb + 1.9, sz * (w / 2 + .01), 1.6, .9, .02, 0x2b343d); // 窓
  // 階段（島式ホームの階段口から上がる）と橋脚
  for (const c of centers) {
    box(c, (PLATFORM_TOP + yb) / 2 + .6, 0, 2.6, yb - PLATFORM_TOP, 3, 0xd8d4ca);
    for (const sz of [-1, 1]) box(c, yb / 2, sz * (w / 2 - .2), .4, yb, .4, 0x9aa0a6);
  }
  for (const x of [x1 - .3]) for (const sz of [-1, 1]) box(x, yb / 2, sz * (w / 2 - .2), .4, yb, .4, 0x9aa0a6);
  b.build({ body: bodyMat }, grp);
  const bTex = canvasTex(1024, 192, (g, w2, h) => {
    g.fillStyle = '#1d2a5a'; g.fillRect(0, 0, w2, h);
    g.fillStyle = '#fff'; g.font = `800 120px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sta.name + '駅', w2 / 2, h / 2 + 6);
  });
  const bsMat = new THREE.MeshLambertMaterial({ map: bTex, emissive: 0xffffff, emissiveMap: bTex, emissiveIntensity: .05 });
  for (const [x, ry] of [[bx - bd / 2 - .05, -Math.PI / 2], [(x0 + x1) / 2, 0]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), bsMat);
    if (ry === 0) { m.position.set(x, yb + 4.1, 0); m.rotation.y = Math.PI; m.scale.set(.8, .8, 1); }
    else { m.position.set(x, 10, 0); m.rotation.y = ry; }
    grp.add(m);
  }
  onLight(ctx, f => { bsMat.emissiveIntensity = .05 + f * .75; });
}

/** 跨線橋（地上駅）: 階段室（各ホーム）と、線路・架線の上を渡る屋根つきの通路。lats = つなぐホームの中心の横位置。位置はホーム中央（駅舎の位置に応じてずらす） */
export function buildFootbridge(ctx: GameContext, sta: Station, lats: number[]): void {
  const { track } = ctx;
  const lo = Math.min(...lats) - 1.4, hi = Math.max(...lats) + 1.4;
  const sc = (sta.platform.from + sta.platform.to) / 2, len = sta.platform.to - sta.platform.from;
  const e = sta.structure?.end;
  const z = e === 'namba' ? len * .25 : e === 'wakayama' ? -len * .25 : 0;
  const s = sc - z, t = track.trackAt(s);
  const grp = new THREE.Group(); grp.name = 'footbridge'; grp.position.copy(track.at(s, 0, 0)); grp.rotation.y = -t.phi; ctx.scene.add(grp);
  const b = GeoBatch.station(), yb = 7.6, H = 3.0;
  const box = (x: number, y: number, zz: number, w: number, h: number, d: number, col: number) => b.add('body', P.boxB, M(x, y, zz, 0, w, h, d), col);
  box((lo + hi) / 2, yb, 0, hi - lo, H, 3.4, 0xdedad0); // 通路（壁）
  box((lo + hi) / 2, yb + H, 0, hi - lo + .6, .3, 4.0, 0x6b7680); // 屋根
  for (let x = lo + 2; x < hi - 1; x += 3) b.add('body', P.box, M(x, yb + 1.6, 1.72, 0, 2.0, 1.0, .06), 0x2b343d); // 窓
  for (const l of lats) { // 階段室（ホーム上）
    box(l, PLATFORM_TOP, 0, 3.4, yb - PLATFORM_TOP, 4.2, 0xd8d4ca);
    box(l, yb + .0, 0, 3.8, .3, 4.6, 0x6b7680);
    b.add('body', P.box, M(l, 2.6 + PLATFORM_RISE, 2.12, 0, 2.2, 1.8, .06), 0x2b343d);
  }
  b.build({ body: bodyMat }, grp);
}

export function buildStations(ctx: GameContext): void {
  const st = ctx.route.stations, T = getTerrain(ctx);
  if (ctx.route.theme === 'mountain') { buildMountainStations(ctx); return; }
  installStationPilot(ctx);
  installGroundStations(ctx);
  st.forEach((sta, i) => {
    const prev = st[i - 1]?.name ?? ctx.route.prevName ?? '';
    const next = st[i + 1]?.name ?? ctx.route.nextName ?? '';
    if (sta.layout === 'custom') { buildCustomStation(ctx, sta, prev, next); return; }
    if (sta.layout === 'hamadera') buildHeritageFacade(ctx, sta);
    buildCoastalSpecialStations(ctx, sta);
    if (sta.layout === 'hamadera') {
      const [izumi, sakai] = coastalThirdTracks(ctx.route, sta);
      // 泉大津方面: 本線と副線の間が島式ホーム（2線）。堺方面: 待避線の外側に片面ホーム。両方向で鏡像の同じ駅。
      buildIsland(ctx, sta, prev, next,
        (izumi.main + izumi.outer) / 2, Math.abs(izumi.outer - izumi.main) - 3.2, { setback: 1.6, stairs: false });
      buildStation(ctx, sta, prev, next,
        { lat: sakai.outer, side: sakai.outer < sakai.main ? 'L' : 'R', minimal: true });
      return;
    }
    if (sta.island) {
      // 島式1面2線: 下り線と上り線の間に島式ホーム1本（線路は駅の前後で両側へ開く）。幅 = 線間 + 2×spread − 3.4（ホーム端から線路中心 1.7m）
      const L0 = Math.min(...ctx.route.tracks), L1 = Math.max(...ctx.route.tracks), sp = sta.island.spread;
      const mid = (L0 + L1) / 2;
      buildIsland(ctx, sta, prev, next, mid, L1 - L0 + 2 * sp - 3.4);
      buildIslandConcourse(ctx, sta, L0 - sp, [mid], true);
      return;
    }
    if (sta.loop) {
      // 島式2面4線: 自線（本線と待避線の間）と対向線（同）に島式ホーム
      const L1 = Math.max(...ctx.route.tracks), lp = sta.loop.lat;
      buildIsland(ctx, sta, prev, next, lp / 2, PW0, { setback: Math.abs(lp) / 2 - PW0 / 2, indoor: sta.indoor });
      // 駅名標の左右は板の向きで決まる（buildIsland / buildStation の中で決める）ので、呼び出しは常に 前の駅・次の駅 の順
      buildIsland(ctx, sta, prev, next, L1 - lp / 2, PW0, { setback: Math.abs(lp) / 2 - PW0 / 2, indoor: sta.indoor });
      buildIslandConcourse(ctx, sta, lp, [lp / 2, L1 - lp / 2]);
      return;
    }
    if (sta.layout === 'hagoromo') {
      // 2面3線: 本線の外側に島式ホーム（3番線＝高師浜線との間）、もう一方の本線の外側に片面ホーム。下り・上りで同じ物理配置。
      const h = hagoromoSpec(ctx.route);
      if (h) {
        const sc2 = (sta.platform.from + sta.platform.to) / 2, dy2 = T.groundY(sc2) - T.trackY(sc2);
        buildIsland(ctx, sta, prev, next, h.island, T3_GAP - 3.2, { setback: 1.6, roof: .8 });
        buildStation(ctx, sta, prev, next, { lat: h.mainOuter, side: h.side < 0 ? 'R' : 'L', minimal: true, elevatedDy: dy2 });
        buildElevatedConcourse(ctx, sta, [h.island, h.mainOuter - h.side * 4.1], -4.3, { noScreen: true });
        return;
      }
    }
    const sc = (sta.platform.from + sta.platform.to) / 2;
    const dy = sta.elevated ? T.groundY(sc) - T.trackY(sc) : 0;
    // 和歌山大学前: 橋上駅舎・駅ビル・駅前は専用モジュール（world/wakayamadaigakumae.ts）が描くので、標準の駅舎・駅前広場は作らない
    // 駅舎の位置（Station.structure）: 下りホーム（左）か上りホーム（右）か、ホームごとか。構成の不明な駅は従来どおり下りホームの中央
    const L1 = Math.max(...ctx.route.tracks), S = sta.structure;
    const fullDown = !S || S.building === 'down' || S.building === 'both', fullUp = !!S && (S.building === 'up' || S.building === 'both');
    buildStation(ctx, sta, prev, next, { elevatedDy: dy, minimal: isDaigakumae(sta.name) || !fullDown });
    // 相対式ホーム: 対向線側にもホーム（上りの運転で使う）
    if (L1 > 0) buildStation(ctx, sta, prev, next, { lat: L1, side: sta.platform.side === 'L' ? 'R' : 'L', minimal: !fullUp, elevatedDy: dy, shift: sta.platformOpp });
    if (S?.link === 'footbridge' && L1 > 0) buildFootbridge(ctx, sta, [-4.1, L1 + 4.1]);
  });
  buildIndoorStations(ctx); // 屋内式の駅の大屋根・室内（Station.indoor）
  addNambaDepartureBoards(ctx);
}
