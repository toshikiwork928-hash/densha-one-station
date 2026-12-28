// 踏切（route.crossings）: 道路・遮断機・警報灯・踏切警標。自列車/対向列車の接近で鳴動し crossing イベントを出す
import * as THREE from 'three';
import { emitParkedCar } from './parked-car';
import { crossingSpans, type RoadApproaches } from './crossing-roads';
import type { GameContext } from '../core/context';
import type { GameStateName } from '../game/state';
import { GeoBatch, M, P, basePart, onLight } from './batch';
import { glowTexture } from './emu';
import { cullByDistance } from './cull';
import type { OncomingSystem } from './oncoming';
import { getTerrain, gridAlong } from './terrain';
import { CROSSING_END, STREET } from './road-profile';
import { onPavement, reserveRoad } from './road-verge';

const APPROACH = 600; // 自列車の鳴動開始距離 [m]
const ONCOMING_APPROACH = 450;
const ARM_DELAY = 3, ARM_TIME = 4.5;

interface CrossingRt {
  id: string; s: number; w: number;
  active: boolean; t: number; arm: number; emitT: number;
  arms: THREE.Object3D[]; lensA: THREE.MeshBasicMaterial; lensB: THREE.MeshBasicMaterial;
  glowA: THREE.Sprite[]; glowB: THREE.Sprite[]; glowMat: THREE.SpriteMaterial; car: THREE.Object3D; reaction?: THREE.MeshBasicMaterial;
}

const YEL = 0xf2c200, BLK = 0x1a1a1a;
const LENS = basePart(new THREE.CircleGeometry(.15, 16));

/** X形の旧型反応灯を外観試作。仮置き地点が実設備の設置場所という意味ではない。 */
function buildReactionPreview() {
  const grp = new THREE.Group(); grp.name = 'crossing-reaction-preview';
  const b = new GeoBatch();
  const head = basePart(new THREE.CylinderGeometry(.453, .453, .13, 28).rotateX(Math.PI / 2));
  const bezel = basePart(new THREE.RingGeometry(.081, .106, 16));
  const lens = basePart(new THREE.CircleGeometry(.08, 16));
  const frame = 0x242726, y = 3.67;
  b.add('body', P.cyl, M(0, 1.88, 0, 0, .128, 3.76, .128), 0x383c3a);
  b.add('body', P.box, M(0, .10, 0, 0, .46, .20, .46), 0x807a6d);
  b.add('body', head, M(0, y, .04), 0x171a19);
  for (const [x, dy] of [[-.204,-.204],[-.204,.204],[0,0],[.204,-.204],[.204,.204]]) {
    b.add('body', bezel, M(x, y + dy, .109), frame);
    const diagonal = x * dy < 0; // 実写の左上・右下は通常時も点灯。
    b.add(diagonal ? 'steady' : 'lens', lens, M(x, y + dy, .106), 0xffffff);
  }
  for (const x of [-.21, -.065]) b.add('body', P.box, M(x, 1.7, -.10, 0, .025, 3.18, .025), frame);
  for (let r=.24; r<3.3; r+=.31) b.add('body', P.box, M(-.1375, r, -.10, 0, .15, .021, .021), frame);
  const lamp = new THREE.MeshBasicMaterial({ color: 0x313639, name: 'crossing-reaction-confirm' });
  const steady = new THREE.MeshBasicMaterial({ color: 0xf4a447, name: 'crossing-reaction-steady' });
  b.build({ body: new THREE.MeshLambertMaterial({ vertexColors: true }), lens: lamp, steady }, grp);
  return {grp, lamp};
}

/** 自列車が前方の踏切を作動させる接近判定。停車しても判定を維持する。 */
export function crossingApproachActive(state: GameStateName, distance: number): boolean {
  return (state === 'run' || state === 'dwell') && distance > 0 && distance < APPROACH;
}

/** 遮断機・警報機1基（ローカル: -x = 道路の外向き, -z = 遮断かんが伸びる向き, 原点 = 地面） */
function buildMachine(withArm: boolean, armLen: number, lensA: THREE.Material, lensB: THREE.Material, glowA: THREE.Sprite[], glowB: THREE.Sprite[], glowMat: THREE.SpriteMaterial): { grp: THREE.Group; arm?: THREE.Object3D } {
  const grp = new THREE.Group(), b = new GeoBatch();
  // 柱（下部は黄黒しま）
  b.add('body', P.cyl, M(0, 1.9, 0, 0, .13, 3.8, .13), 0x30343a);
  for (let i = 0; i < 6; i++) b.add('body', P.cyl, M(0, .15 + i * .3, 0, 0, .15, .3, .15), i % 2 ? BLK : YEL);
  // 踏切警標（X）
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    b.add('body', P.box, M(0, 3.45, 0, 0, .05, 1.25, .26, a), BLK);
    b.add('body', P.box, M(0, 3.45, 0, 0, .07, 1.15, .18, a), YEL);
  }
  // 警報灯（外向き・内向きに各2灯）
  b.add('body', P.box, M(0, 2.65, 0, 0, .12, .1, 1.0), 0x222222);
  for (const dir of [-1, 1]) for (const dz of [-.38, .38]) {
    b.add('body', P.box, M(dir * .1, 2.65, dz, 0, .1, .4, .4), 0x111111);
    b.add('body', P.box, M(dir * .2, 2.78, dz, 0, .22, .04, .42), 0x111111); // ひさし
    const isA = dz < 0;
    b.add(isA ? 'lensA' : 'lensB', LENS, M(dir * .16, 2.65, dz, dir * Math.PI / 2));
    const sp = new THREE.Sprite(glowMat); sp.position.set(dir * .25, 2.65, dz); sp.scale.setScalar(1.6); sp.visible = false; grp.add(sp);
    (isA ? glowA : glowB).push(sp);
  }
  // 全方位警報灯
  b.add('body', P.cyl, M(0, 3.95, 0, 0, .22, .25, .22), 0xb01810);
  let arm: THREE.Object3D | undefined;
  if (withArm) {
    b.add('body', P.boxB, M(.35, 0, 0, 0, .4, 1.15, .4), YEL);
    b.add('body', P.box, M(.35, 1.0, 0, 0, .42, .15, .42), BLK);
    const ab = new GeoBatch(), seg = .5;
    for (let y = 0, i = 0; y < armLen; y += seg, i++) ab.add('body', P.box, M(0, y + seg / 2, 0, 0, .07, seg, .07), i % 2 ? BLK : YEL);
    ab.add('body', P.box, M(0, -.35, 0, 0, .1, .6, .1), 0x333333); // 釣り合いおもり
    const pivot = new THREE.Group(); pivot.position.set(.6, 1.0, 0);
    ab.build({ body: armMat }, pivot); grp.add(pivot); arm = pivot;
  }
  b.build({ body: bodyMat, lensA, lensB }, grp);
  return { grp, arm };
}

const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const armMat = new THREE.MeshLambertMaterial({ vertexColors: true });

/** 踏切手前の待機車両 */
function buildCar(color: number): THREE.Group {
  const b = new GeoBatch(), g = new THREE.Group();
  emitParkedCar(b, 0, 0, 0, 0, color);
  b.build({ body: bodyMat }, g);
  return g;
}

export function buildCrossings(ctx: GameContext, oncoming: OncomingSystem, approaches: RoadApproaches): void {
  const { scene, track, route, events } = ctx, T = getTerrain(ctx);
  const list = route.crossings ?? [];
  if (!list.length) return;
  const roadMat = new THREE.MeshLambertMaterial({ name: 'crossing-road', color: STREET });
  const lineMat = new THREE.MeshLambertMaterial({ color: 0xdddcd3 });
  const rts: CrossingRt[] = [];
  const reactionPreview = route.theme !== 'mountain' && (route.lineId === 'shiokaze' || route.lineId === 'airport');

  for (const { c, lo: L0, hi: L1 } of crossingSpans(ctx)) {
    const w = c.roadWidth ?? 6, g = T.groundY(c.s);
    // 踏切がまたぐ線路の範囲（本線と、並んで走る追加の線路。羽倉崎の車庫への線など）
    const [leftRoad, rightRoad] = approaches.get(c.id) ?? [false, false];
    const sideLat = [L0 - 3.6, L1 + 3.6];
    // 路面（線路上はレール面まで持ち上げる）
    // 周囲の山（route.relief）がある所は、道路も山の斜面に沿わせる（山あいの踏切で道路が空中や地中に伸びない）
    // 地図が途切れた側を一律160m延ばすと、宅地や別の道路を貫く。地図がある場合は
    // 取り付け部のみ補う。地図のない区間では、線路に並行する生活道路までつなぐ。
    const end = (connected: boolean) => connected ? CROSSING_END + .07 : c.foot ? 12 : 18;
    const left = L0 - end(leftRoad), right = L1 + end(rightRoad);
    const prof = (s: number): [number, number][] => {
      const roadY = T.groundY(s) + .085, railY = T.trackY(s) + .36;
      return [[left, roadY + T.reliefY(s, left)], [L0 - 6.5, roadY], [L0 - 2.6, railY],
        [L1 + 2.6, railY], [L1 + 6.5, roadY], [right, roadY + T.reliefY(s, right)]];
    };
    scene.add(gridAlong(track, c.s - w / 2, c.s + w / 2, 1, prof, roadMat));
    // 地図上の接続フラグがない時は踏切自体の舗装を登録する前に周囲を調べる。
    const waitLeft = leftRoad || !rightRoad && (onPavement(ctx, track.at(c.s,left,0),.55) ||
      !onPavement(ctx, track.at(c.s,right,0),.55));
    reserveRoad(ctx, [track.at(c.s, left, 0), track.at(c.s, right, 0)], w);
    // 踏切板（ゴム）
    // 和歌山市のJRと本線の間は十数mの舗装路。線路がない所に黒いゴム板を延ばさない。
    const mats = /mw120(?:43|59)$/.test(c.id)
      ? L0 < -1 ? [[L0, L0], [0, L1]] : [[L0, 4], [L1, L1]]
      : [[L0, L1]];
    const rubber = new THREE.MeshLambertMaterial({ color: 0x3a3a3a });
    for (const [a, b] of mats) scene.add(gridAlong(track, c.s - w / 2 - .3, c.s + w / 2 + .3, 1,
      s => [[a - 1.2, T.trackY(s) + .375], [b + 1.2, T.trackY(s) + .375]], rubber));
    // 進入する左側の車線にのみ停止線。生活道路に白線を並べず、歩行者用には描かない。
    const t = track.trackAt(c.s);
    if (!c.foot) {
      const lines = new GeoBatch();
      for (const side of [-1, 1]) {
        const s = c.s - side * w / 4, l = side < 0 ? L0 - 7.4 : L1 + 7.4;
        const p = track.at(s, l, 0), y = T.groundY(s) + .094;
        const tilt = Math.atan((T.groundY(s + 1) - T.groundY(s - 1)) * .5);
        lines.add('l', P.box, M(p.x, y, p.z, -t.phi, .32, .01, w * .5 - .24, tilt), 0xffffff);
      }
      lines.build({ l: lineMat }, scene);
    }

    const lensA = new THREE.MeshBasicMaterial({ color: 0x3a0c08 }), lensB = lensA.clone();
    const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .5 });
    const glowA: THREE.Sprite[] = [], glowB: THREE.Sprite[] = [], arms: THREE.Object3D[] = [];
    const cg = new THREE.Group(); cg.name = 'crossing-' + c.id; scene.add(cg); // 機器一式（距離カリング単位）
    // 各側: 遮断機付き1基（手前側）＋警報機のみ1基（対角）
    sideLat.forEach((lat, k) => {
      const flip = k === 1;
      for (const withArm of [true, false]) {
        const ds = (withArm ? -1 : 1) * (flip ? -1 : 1) * (w / 2 + .7);
        const { grp, arm } = buildMachine(withArm, w + .6, lensA, lensB, glowA, glowB, glowMat);
        grp.position.copy(track.at(c.s + ds, lat, 0)); grp.position.y = g;
        grp.rotation.y = -track.trackAt(c.s).phi + (flip ? Math.PI : 0);
        cg.add(grp); if (arm) arms.push(arm);
      }
    });
    // 待機車両（鳴動中のみ表示）
    const car = buildCar([0xd8dde2, 0x2b2f36, 0x9a2020, 0x3a5a8a, 0xf0f0f0][rts.length % 5]);
    // 生活道路のみの区間も、車道のある踏切では車を待たせる。
    const side = waitLeft ? -1 : 1;
    car.name = 'waiting-car';
    // 紀伊神谷の林道は単車線。急カーブに後輪を乗り上げず、停止線のすぐ手前で待つ。
    const forestLane = c.id.endsWith('x6620');
    const stopS = c.s - side * (forestLane ? .48 : w / 4);
    const stopL = (side < 0 ? L0 : L1) + side * (forestLane ? 9.8 : 10.7);
    car.position.copy(track.at(stopS, stopL, 0));
    // 取付道路のない側は prof の 6.5m 地点から外端までが直線勾配。
    const approachY = (s: number, l: number) => {
      if (forestLane) return T.trackY(s) + .046;
      if (waitLeft ? leftRoad : rightRoad) return T.groundY(s) + T.reliefY(s,l) + .095;
      const delta = Math.abs(l - (waitLeft ? L0 : L1));
      return T.groundY(s) + .086 + T.reliefY(s,waitLeft ? left : right) * (delta - 6.5) / (end(false) - 6.5);
    };
    car.position.y = approachY(stopS, stopL);
    car.rotation.order = 'YXZ';
    car.rotation.y = -track.trackAt(stopS).phi - side * Math.PI / 2; // +Z を線路へ
    car.rotation.x = -Math.atan2(approachY(stopS,stopL-side)-approachY(stopS,stopL+side),2);
    car.rotation.z = -side * Math.atan2(approachY(stopS+1,stopL)-approachY(stopS-1,stopL),2);
    car.visible = false;
    if (!c.foot) cg.add(car); // 歩行者専用の踏切には車を出さない
    let reaction: THREE.MeshBasicMaterial | undefined;
    if (reactionPreview && /^(?:[abu])*suwanomori$/.test(c.id)) {
      // 道路端より6m外の軌道外側。既存機械や車道・遮断かんに重ねない展示位置。
      const ds = c.s + w / 2 + 6, lat = L1 + 2.9;
      const preview = buildReactionPreview();
      preview.grp.position.copy(track.at(ds, lat, 0));
      preview.grp.position.y = T.groundY(ds);
      preview.grp.rotation.y = -track.trackAt(ds).phi;
      cg.add(preview.grp); reaction = preview.lamp;
    }
    cullByDistance(ctx, cg, 1000);
    rts.push({ id: c.id, s: c.s, w, active: false, t: 0, arm: 0, emitT: 0, arms, lensA, lensB, glowA, glowB, glowMat, car, reaction });
  }

  const ON = new THREE.Color(0xff2a1a), OFF = new THREE.Color(0x3a0c08);
  let night = 0;
  onLight(ctx, n => { night = n; });
  events.on('reset', () => { for (const r of rts) { if (r.active) events.emit('crossing', { id: r.id, s: r.s, active: false, distance: r.s - ctx.state.train.s }); r.active = false; r.car.visible = false; r.arm = 0; } });

  events.onTrafficFrame(({ dt, time }, skipping) => {
    const { s } = ctx.state.train;
    const spans = oncoming.activeSpans();
    for (const r of rts) {
      const d = r.s - s, half = r.w / 2 + 2;
      const occupied = d <= half && s - route.trainLength <= r.s + half;
      // 駅へ進入して停車しても、再発車まで鳴動を維持する。
      const approach = crossingApproachActive(ctx.state.state, d);
      const onc = spans.some(o => (o.head > r.s - half && o.head - r.s < ONCOMING_APPROACH) || (o.head <= r.s + half && o.tail >= r.s - half));
      const act = occupied || approach || onc;
      if (act !== r.active) {
        r.active = act; r.t = 0; r.emitT = 0;
        events.emit('crossing', { id: r.id, s: r.s, active: act, distance: d });
        r.car.visible = act;
      }
      r.t += dt;
      if (r.active) {
        r.emitT -= dt;
        if (r.emitT <= 0) { r.emitT = .2; events.emit('crossing', { id: r.id, s: r.s, active: true, distance: d }); }
        if (r.t > ARM_DELAY) r.arm = Math.min(1, r.arm + dt / ARM_TIME);
      } else r.arm = Math.max(0, r.arm - dt / ARM_TIME);
      if (skipping) continue; // 位置・点滅は再描画時に最新の遮断状態を使う。
      for (const a of r.arms) a.rotation.x = -Math.PI / 2 * (r.arm * r.arm * (3 - 2 * r.arm)) * .985;
      // 交互点滅（約 50 回/分）
      const ph = r.active ? Math.floor(time / .6) % 2 : -1;
      r.lensA.color.copy(ph === 0 ? ON : OFF); r.lensB.color.copy(ph === 1 ? ON : OFF);
      for (const sp of r.glowA) sp.visible = ph === 0;
      for (const sp of r.glowB) sp.visible = ph === 1;
      r.glowMat.opacity = .35 + night * .65;
      // 遮断かん位置の既存状態を可視化するだけ。警報・信号・進行判断へ書き込まない。
      if (r.reaction) r.reaction.color.setHex(r.active && r.arm >= .999 ? 0xf4a447 : 0x313639);
    }
  });
}
