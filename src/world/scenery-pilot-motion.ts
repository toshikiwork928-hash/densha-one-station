// 比較対象の街路にだけ動きを加える。運転・踏切・時刻表・景観配置の共有乱数には触れない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { appearanceRng } from './north/appearance';
import { supportsSceneryPilot, type SceneryPilotLayer } from '../render/scenery-pilot-switch';
import { MAX_CARS, MAX_WALKERS, pilotActors } from './scenery-pilot-actors';
import { pilotAtmosphere } from './scenery-pilot-atmosphere';
import { platformClearance } from './platform-clearance';
import { pilotBoarding } from './scenery-pilot-boarding';
import { mobileDisplay } from '../env/settings';
import { streetOccupancy } from './street-occupancy';

interface Road {
  points: THREE.Vector3[];
  lengths: number[];
  length: number;
  width: number;
  bounds: THREE.Box3;
  platformSide?: number;
  crossGrade?: number[];
}
const roads = new WeakMap<GameContext, Road[]>();
const paints = [0xe3e4df, 0xb2bdc6, 0x3f5773, 0x763e43, 0x495951, 0x48505c, 0xf6f0df];
const coats = [0xc7ab83, 0xb7c7cd, 0x95544b, 0x46545e, 0x5b7465, 0x51485f, 0xe3d8c7];

/** 欠落した道を推測で延ばさず、実際に描いた路面の切れ目・高さを引き継ぐ。 */
export function registerPilotRoad(ctx: GameContext, points: THREE.Vector3[], sl: [number, number][], width: number,
  clearSpan?: (s0: number, l0: number, s1: number, l1: number, pad: number) => boolean, generatedRoad = false, crossGrade?: number[]) {
  if (!supportsSceneryPilot(ctx.route.id) || width < 4.5) return;
  const paths = roads.get(ctx) ?? [];
  roads.set(ctx, paths);
  let start = 0, length = 0, lengths = [0];
  function split(end: number) {
    if (length >= 25) {
      const part = points.slice(start, end + 1);
      paths.push({ points: part, lengths, length, width, crossGrade: crossGrade?.slice(start, end+1), bounds: new THREE.Box3().setFromPoints(part) });
    }
    start = end; length = 0; lengths = [0];
  }
  const prev = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 1; i < points.length; i++) {
    const la = sl[i - 1][1], lb = sl[i][1];
    const step = dir.subVectors(points[i], points[i - 1]).length();
    // 踏切、分岐線・高架直下と急な坂を避ける。カーブが急なら別の経路として扱う。
    if (la * lb <= 0 || Math.min(Math.abs(la), Math.abs(lb)) < (generatedRoad ? 9 : 12) + width / 2 ||
        Math.max(Math.abs(la), Math.abs(lb)) > 105 || step < .05 || Math.abs(dir.y) > step * .07 ||
        (clearSpan && !clearSpan(sl[i - 1][0], la, sl[i][0], lb, width / 2 + 3))) {
      split(i - 1); start = i; continue;
    }
    dir.normalize();
    if (length && dir.dot(prev) < .9) split(i - 1);
    prev.copy(dir);
    length += step; lengths.push(length);
  }
  split(points.length - 1);
}

export function sampleStreet(road: Road, d: number, p: THREE.Vector3) {
  let i = 1;
  while (i < road.lengths.length - 1 && road.lengths[i] < d) i++;
  const a = road.lengths[i - 1], b = road.lengths[i];
  const t = (d-a)/(b-a);
  p.lerpVectors(road.points[i - 1], road.points[i], t);
  return road.crossGrade ? (road.crossGrade[i-1] ?? 0)*(1-t) + (road.crossGrade[i] ?? 0)*t : 0;
}

// 等速部分の前後を等加速度でつなぐ。始点と終点で速度が 0 になり、終端を越えない。
function travel(t: number, speed: number, duration: number, ramp: number) {
  if (t <= 0) return 0;
  if (t < ramp) return speed * t * t / (2 * ramp);
  if (t <= duration - ramp) return speed * (t - ramp / 2);
  const left = Math.max(0, duration - t);
  return speed * (duration - ramp - left * left / (2 * ramp));
}

// 通常のホームでは既存の乗客は中央 80% に配置される。端の空きだけを使い、
// 階段の開口などで分割された床・細いホームには置かない。点字ブロックの内側で列車を待つ。
function platformPaths(ctx: GameContext, clear: ReturnType<typeof platformClearance>): Road[] {
  const out: Road[] = [];
  ctx.scene.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o.material.name !== 'platform-slab' || !(o.geometry instanceof THREE.BoxGeometry)) return;
    const { width, height, depth } = o.geometry.parameters;
    if (depth < 200 || width < 5) return;
    const side = o.position.x > 0 ? -1 : 1;
    const lane = clear.walk(o as THREE.Mesh<THREE.BoxGeometry>, side);
    if (!lane) return;
    // place は両端に2.5mの余白を取る。実際に歩く範囲は検査済みの z0〜z1。
    const points = [lane.z0-2.5,lane.z1+2.5].map(z => o.localToWorld(new THREE.Vector3(lane.x, height / 2, z)));
    const length = points[0].distanceTo(points[1]);
    out.push({ points, lengths: [0, length], length, width, bounds: new THREE.Box3().setFromPoints(points), platformSide: side });
  });
  return out;
}

// 車線の幅が変わる路肩・折返し側の余裕を残す。
export function driveOffset(width: number) { return Math.min(1.35, width * .2); }

export function takePilotStreets(ctx: GameContext, clear = platformClearance(ctx)) {
  const paths = roads.get(ctx) ?? [];
  roads.delete(ctx);
  // 交差する経路には同時に車を配置しない。長い通りを先に確保する。
  const reserve = streetOccupancy();
  const selected = paths.sort((a, b) => b.length - a.length)
    .filter(road => reserve(road.bounds.clone().expandByScalar(2)));
  const next = appearanceRng(ctx.route, 'street', selected.length, 274683);
  return [...selected, ...platformPaths(ctx, clear)].map(road => {
    const rng = next();
    const dir = rng() > .5 ? 1 : -1;
    const drive = road.width >= 7 ? 6.2 + 2 * rng() : 4.1 + 1.6 * rng();
    return {
      road, dir, drive, carTime: 0, delay: rng() * 3,
      car: !road.platformSide && road.length > 56, van: rng() < .38, paint: paints[Math.floor(rng() * paints.length)],
      pedestrian: !!road.platformSide || road.length <= 56 || rng() < .54, bag: rng() < .4,
      pace: 1.08 + .46 * rng(), phase: rng(), coat: coats[Math.floor(rng() * coats.length)],
    };
  });
}

// 世界座標のセルごとに、表示半径内へ来うる街路だけを持つ。長い通しコースでも
// 毎フレーム全線を調べず、候補順は従来の街路順のままなので描画上限の挙動も同じ。
type Street = ReturnType<typeof takePilotStreets>[number];
const STREET_RADIUS = 190, STREET_CELL = 190;
function streetCells(streets: Street[]): Map<string, Street[]> {
  const cells = new Map<string, Street[]>();
  for (const street of streets) {
    const { min, max } = street.road.bounds;
    for (let x = Math.floor((min.x - STREET_RADIUS) / STREET_CELL); x <= Math.floor((max.x + STREET_RADIUS) / STREET_CELL); x++) {
      for (let z = Math.floor((min.z - STREET_RADIUS) / STREET_CELL); z <= Math.floor((max.z + STREET_RADIUS) / STREET_CELL); z++) {
        const key = x + ':' + z, cell = cells.get(key);
        if (cell) cell.push(street); else cells.set(key, [street]);
      }
    }
  }
  return cells;
}

export function attachPilotMotion(ctx: GameContext): SceneryPilotLayer {
  if (!supportsSceneryPilot(ctx.route.id)) return { setEnabled() {} };
  const clear = platformClearance(ctx);
  const streets = takePilotStreets(ctx, clear), cells = streetCells(streets);
  const mobile = mobileDisplay(), frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4();
  const bounds = new THREE.Box3();
  let moving = new Set<Street>(), active = new Set<Street>();
  const air = pilotAtmosphere(ctx), boarding = pilotBoarding(ctx, clear);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let actors: ReturnType<typeof pilotActors> | undefined;
  let enabled = false;

  // 路肩を歩く人と、反対側を左側通行で走る車。向きは車軸間の接線に合わせる。
  function place(road: Road, d: number, lateral: number, turn: number, car: boolean) {
    const half = car ? 1.25 : .48;
    const slope = sampleStreet(road, d, p);
    const start = sampleStreet(road,d-half,a), end = sampleStreet(road,d+half,b);
    a.y += lateral*start; b.y += lateral*end;
    b.sub(a);
    const heading = Math.atan2(b.x, b.z);
    p.x += lateral * Math.cos(heading); p.z -= lateral * Math.sin(heading); p.y += lateral * slope + (car ? .004 : .016);
    const pitch = -Math.atan2(b.y, Math.hypot(b.x, b.z)) * Math.cos(turn);
    actors!.place(p, heading + turn, pitch, car, true, car ? Math.atan(slope) * Math.cos(turn) : 0);
  }

  let skippedTime = 0;
  ctx.events.on('reset', () => { skippedTime = 0; for (const s of moving) s.carTime = 0; moving.clear(); });
  ctx.events.onTrafficFrame(({ time, dt }, skipping) => {
    if (!enabled || !actors) return;
    // 停車中はカメラが固定。街路の車には着地時に経過秒を渡し、乗客は毎刻みで進める。
    if (skipping) { skippedTime += dt; boarding(null, time); return; }
    dt += skippedTime;
    skippedTime = 0;
    air.update();
    const camera = ctx.camera.position;
    let nc = 0;
    actors.begin(ctx.light.night);
    let np = boarding(actors, time);
    if (mobile) {
      // スマホでは動的な街路の影は無いので、画面外の車体・歩行者パーツは転送しない。
      ctx.camera.updateWorldMatrix(true, false);
      frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse));
    }
    const nearby = cells.get(Math.floor(camera.x / STREET_CELL) + ':' + Math.floor(camera.z / STREET_CELL));
    if (nearby) for (const s of nearby) {
      const { road, pace, dir, drive } = s;
      const distance = road.bounds.distanceToPoint(camera);
      if (distance > STREET_RADIUS) continue;
      if (s.carTime > 0) active.add(s);
      const visible = !mobile || frustum.intersectsBox(bounds.copy(road.bounds).expandByScalar(Math.max(3.5, road.width / 2 + 1.1)));
      if (s.car && nc < MAX_CARS) {
        // 走行後は路端で停車。カメラから十分に離れるまで始点へ戻さない。
        if (distance < 120 || s.carTime > 0) s.carTime += dt;
        if (s.carTime > 0) active.add(s);
        const t = s.carTime - s.delay, duration = (road.length - 10) / drive + 2.5;
        const d = 5 + travel(t, drive, duration, 2.5);
        if (visible) {
          place(road, dir > 0 ? d : road.length - d, dir * driveOffset(road.width), dir > 0 ? 0 : Math.PI, true);
          actors.car(s.paint, s.van, t > duration - 2.5 && t < duration + 1);
          nc++;
        }
      }
      if (!visible || !s.pedestrian || distance > 130 || np >= MAX_WALKERS) continue;
      const duration = (road.length - 5) / pace + .65;
      const half = duration + (road.platformSide ? 10 : 2.1), cycle = (time + s.phase * 2 * half) % (2 * half);
      const t = cycle % half, d = travel(t, pace, duration, .65);
      const back = cycle >= half;
      let turn = Math.PI * (Number(back) + THREE.MathUtils.smoothstep(t, duration + .6, duration + 1.8));
      if (road.platformSide) {
        const faceTrack = THREE.MathUtils.smoothstep(t, duration, duration + .8) + THREE.MathUtils.smoothstep(t, half - .8, half);
        turn = road.platformSide * Math.PI * (back ? 1 - faceTrack / 2 : faceTrack / 2);
      }
      const moving = THREE.MathUtils.clamp(Math.min(t, duration - t) / .65, 0, 1);
      place(road, back ? road.length - 2.5 - d : 2.5 + d, road.platformSide ? 0 : -dir * (road.width / 2 - .45), turn, false);
      actors.walk(s.coat, d * Math.PI / .62, moving, s.bag, time);
      np++;
    }
    for (const street of moving) if (!active.has(street)) street.carTime = 0;
    moving.clear();
    [moving, active] = [active, moving];
    actors.end();
  });
  return {
    setEnabled(value) {
      if (value && !actors) {
        actors = pilotActors();
        ctx.scene.add(actors.group);
      }
      enabled = value;
      if (actors) actors.group.visible = enabled;
      if (!value) air.restore();
    },
  };
}
