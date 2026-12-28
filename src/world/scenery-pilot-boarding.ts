import { platformDemand } from './platform-demand';
import { insidePlatform } from './platform-end';
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { lineHits, platformClearance } from './platform-clearance';
import type { pilotActors } from './scenery-pilot-actors';
import type { PassengerDoor } from './trains/common';

type Actors = ReturnType<typeof pilotActors>;
export type BoardingSlab = THREE.Mesh<THREE.BoxGeometry>;
type Face = -1 | 1;
interface Journey {
  points: THREE.Vector3[];
  pace: number; start: number; length: number;
  train: THREE.Object3D;
  slot: Slot;
}
interface Passenger {
  station: string;
  slab: BoardingSlab;
  face: Face;
  origin: THREE.Vector3;
  world: THREE.Vector3;
  yaw: number;
  coat: number;
  bag: boolean;
  gone?: boolean;
  alighted?: boolean;
  journey?: Journey;
  priority?: number;
}
interface Slot { shell: THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>; material: number; edge: THREE.Vector3; entry: THREE.Vector3; ordinal: number }

const passengers = new WeakMap<THREE.Scene, Passenger[]>();
interface PlatformTrain { train: THREE.Object3D; station: number; left: number }
const arrivals = new WeakMap<THREE.Scene, PlatformTrain[]>();
const counter = new WeakMap<THREE.Scene, PlatformTrain[]>();

/** 画面外での歩行も含む。登録順を保ったまま乗降計画の作成・照合に使う。 */
export function platformPassengers(ctx: GameContext): readonly Passenger[] {
  return passengers.get(ctx.scene) ?? [];
}

/** 表示された停車列車のみ。次のフレームで車両側が空にして、動き出した列車を取り除く。 */
export function platformBoardingTrains(ctx: GameContext, opposing = false) {
  const source = opposing ? counter : arrivals;
  let list = source.get(ctx.scene);
  if (!list) { list = []; source.set(ctx.scene, list); }
  return list;
}
const referenceMat = new THREE.MeshBasicMaterial();
const MAX_DRAW = 16, CELL = 165, MAX_WALK = 8.6;
const margin = .36;

// 一部の専用駅では元の床が結合メッシュ。その箱と同じ行列の判定面だけを作る。
export function boardingReference(parent: THREE.Object3D, width: number, height: number, depth: number,
  x: number, y: number, z: number): BoardingSlab {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), referenceMat);
  slab.visible = false;
  slab.userData.boardingReference = true;
  slab.position.set(x, y, z);
  parent.add(slab);
  return slab;
}

export function registerWaitingPassenger(ctx: GameContext, station: string, possible: readonly BoardingSlab[], face: number,
  world: THREE.Vector3, yaw: number, coat: number, bag: boolean): boolean {
  const origin = new THREE.Vector3();
  const slab = possible.find(s => {
    const {width, height, depth} = s.geometry.parameters;
    s.worldToLocal(origin.copy(world));
    return Math.abs(origin.y - height / 2) <= .12 && Math.abs(origin.x) <= width / 2 - margin &&
      Math.abs(origin.z) <= depth / 2 - margin;
  });
  if (!slab) return false;
  origin.y = slab.geometry.parameters.height / 2;
  const all = passengers.get(ctx.scene) ?? [];
  if (!passengers.has(ctx.scene)) passengers.set(ctx.scene, all);
  all.push({ station, slab, face: face < 0 ? -1 : 1, origin: origin.clone(), world: slab.localToWorld(origin), yaw, coat, bag });
  return true;
}

// 開口を描いた側面シートのUVから、実際の外板三角形上の敷居を求める。
export function paintedDoorSill(shell: THREE.BufferGeometry, material: number, door: PassengerDoor): THREE.Vector3 | undefined {
  const group = shell.groups.find(g => g.materialIndex === material);
  const uv = shell.attributes.uv, p = shell.attributes.position, ix = shell.index;
  if (!group || !ix || !uv) return;
  for (let i = group.start; i < group.start + group.count; i += 3) {
    const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2);
    const u0 = uv.getX(a), v0 = uv.getY(a);
    const bu = uv.getX(b) - u0, bv = uv.getY(b) - v0, cu = uv.getX(c) - u0, cv = uv.getY(c) - v0;
    const d = bu * cv - bv * cu;
    if (Math.abs(d) < 1e-9) continue;
    const x = door.u - u0, y = door.v - v0;
    const wb = (x * cv - y * cu) / d, wc = (bu * y - bv * x) / d, wa = 1 - wb - wc;
    if (wb < -1e-6 || wc < -1e-6 || wa < -1e-6) continue;
    return new THREE.Vector3(p.getX(a) * wa + p.getX(b) * wb + p.getX(c) * wc,
      p.getY(a) * wa + p.getY(b) * wb + p.getY(c) * wc, p.getZ(a) * wa + p.getZ(b) * wb + p.getZ(c) * wc);
  }
}

function slotAt(slab: BoardingSlab, face: Face, sill: THREE.Vector3, normal: THREE.Vector3, ordinal: number, shell: Slot['shell'], material: number): Slot | undefined {
  const {width, height} = slab.geometry.parameters;
  const v = slab.worldToLocal(sill.clone());
  const sign = new THREE.Vector3(face, 0, 0).transformDirection(slab.matrixWorld);
  const gap = face * v.x - width / 2, step = v.y - height / 2;
  if (gap < .015 || gap > .36 || step < -.12 || step > .18 || !insidePlatform(slab, v.z) || sign.dot(normal) > -.985) return;
  return {
    ordinal, shell, material,
    edge: new THREE.Vector3(face * (width / 2 - .74), height / 2, v.z),
    // 敷居を越えて腕や荷物が外板に隠れる位置で非表示にする。外板が描かれる視点では先に車体に隠れる。
    entry: slab.worldToLocal(sill.clone().addScaledVector(normal, -.39)),
  };
}

function openSlots(train: THREE.Object3D, waiting: Passenger[], floors: BoardingSlab[]) {
  const slots = new Map<BoardingSlab, Map<Face, Slot[]>>();
  for (const p of waiting) {
    let faces = slots.get(p.slab);
    if (!faces) slots.set(p.slab, faces = new Map());
    if (!faces.has(p.face)) faces.set(p.face, []);
  }
  // A car may stop alongside a piece of floor with no waiting passengers.
  for (const floor of floors) slots.set(floor, new Map([[-1, []], [1, []]]));
  let ordinal = 0;
  for (const car of train.children) {
    const shell = car.getObjectByName('train-shell');
    if (!(shell instanceof THREE.Mesh) || !Array.isArray(shell.material)) continue;
    shell.updateWorldMatrix(true, false);
    for (let m = 0; m < 2; m++) {
      const mat = shell.material[m];
      const doors: readonly PassengerDoor[] | undefined = mat?.userData.doorsOpen ? mat.userData.passengerDoors : undefined;
      if (!doors) continue;
      const normal = new THREE.Vector3(m === 0 ? 1 : -1, 0, 0).transformDirection(shell.matrixWorld);
      for (const door of doors) {
        const sill = paintedDoorSill(shell.geometry, m, door)?.applyMatrix4(shell.matrixWorld);
        if (!sill) continue;
        for (const [slab, faces] of slots) for (const [face, values] of faces) {
          const slot = slotAt(slab, face, sill, normal, ordinal, shell, m);
          if (slot) values.push(slot);
        }
        ordinal++;
      }
    }
  }
  return slots;
}

function journeyFor(p: Passenger, slot: Slot, people: Passenger[], clear: ReturnType<typeof platformClearance>, afterExits?: THREE.Object3D): THREE.Vector3[] | undefined {
  const { slab, origin } = p, { edge, entry } = slot;
  // AABB の近くを通る斜め横断も調べる。スロープの最後はこの開口に対して垂直。
  function usable(a: THREE.Vector3, b: THREE.Vector3, crossing = false) {
    if (!clear.boardingSegment(slab, a, b, crossing)) return false;
    return people.every(q => {
      if (q === p || q.gone || q.slab !== slab) return true;
      if (lineHits(a, b, { x0:q.origin.x, x1:q.origin.x, z0:q.origin.z, z1:q.origin.z }, .84)) return false;
      // 先に動き始める他の客の歩行帯と重ねない。
      const path = afterExits && q.alighted && q.journey?.train === afterExits ? undefined : q.journey?.points;
      return !path || path.slice(1).every((to, i) => !lineHits(a, b,
        { x0: Math.min(path[i].x, to.x), x1: Math.max(path[i].x, to.x),
          z0: Math.min(path[i].z, to.z), z1: Math.max(path[i].z, to.z) }, .84));
    });
  }
  if (!usable(edge, entry, true)) return;
  const { width, depth } = slab.geometry.parameters, e = p.face * width / 2;
  const withWaypoint = [
    new THREE.Vector3(e - p.face * 1.35, origin.y, origin.z),
    new THREE.Vector3(e - p.face * 1.52, origin.y, edge.z),
  ];
  const inside = (v: THREE.Vector3) => Math.abs(v.x) <= width / 2 - margin && Math.abs(v.z) <= depth / 2 - margin;
  // Keep longitudinal travel behind the tactile strip. Approach perpendicularly.
  const approach = withWaypoint[1];
  const candidates = Math.abs(origin.z - edge.z) < .8 ? [[origin, edge]] : [];
  if (inside(approach)) candidates.push([origin, approach, edge], [origin, ...withWaypoint, edge]);
  return candidates.find(nodes => nodes.slice(1).every((b, i) => usable(nodes[i], b)))?.concat(entry);
}

function nearCells(all: readonly Passenger[]) {
  const cells = new Map<string, Passenger[]>();
  for (const p of all) for (let x = Math.floor((p.world.x - CELL) / CELL); x <= Math.floor((p.world.x + CELL) / CELL); x++)
    for (let z = Math.floor((p.world.z - CELL) / CELL); z <= Math.floor((p.world.z + CELL) / CELL); z++) {
      const key = x + ':' + z, list = cells.get(key);
      if (list) list.push(p); else cells.set(key, [p]);
    }
  return cells;
}

// Only finalise positions after the external stair towers, seats and canopies exist.
function safeWaiting(ctx: GameContext, candidates: readonly Passenger[], clear: ReturnType<typeof platformClearance>) {
  const accepted: Passenger[] = [];
  const byFloor = new Map<BoardingSlab, Passenger[]>();
  const stops = new Map((ctx.route.stations ?? []).map(station => [station.name, station.stopS]));
  const head = new THREE.Vector3(), rear = new THREE.Vector3();
  for (const p of candidates) {
    const {slab, face, origin} = p, {width, depth} = slab.geometry.parameters;
    const others = byFloor.get(slab) ?? [];
    const rank = others.filter(q => q.face === face).length;
    if (rank >= Math.min(platformDemand(p.station).waiting, Math.ceil(depth / 20))) continue;
    // Keep the area ahead of a short train clear. Reserve a waiting place
    // near the first car on the passing track, without assuming a door pitch.
    const stop = stops.get(p.station);
    let front: number | undefined, direction = 1;
    if (stop != null && slab.userData.platformStation && depth >= 70) {
      slab.worldToLocal(head.copy(ctx.track.pathAt(stop, 0, 0)));
      if (Math.abs(head.x * face - width / 2 - 1.51) < .55 && Math.abs(head.z) <= depth / 2) {
        slab.worldToLocal(rear.copy(ctx.track.pathAt(stop - 6, 0, 0)));
        front = head.z;
        direction = Math.sign(rear.z - head.z);
      }
    }
    const position = origin.clone();
    const spot = (x: number, dz: number) => {
      position.set(x, origin.y, origin.z + dz);
      return Math.abs(x) <= width / 2 - 1.27 && insidePlatform(slab, position.z)
        && (front === undefined || (position.z - front) * direction >= 1)
        && clear.boardingSegment(slab, position, position, false)
        && others.every(q => q.origin.distanceToSquared(position) > 1.15);
    };
    // Distribute a few regulars along short platforms, even when a two-car
    // train stops well away from the random cluster. No extra RNG calls.
    const offsets = [0, 1.25, -1.25, 2.6, -2.6, 4, -4];
    if (depth >= 70 && slab.userData.platformStation && rank < 4) {
      // なんばの長い頭端式ホームは短編成も停まる中央から埋める。
      const fractions = p.station === 'なんば' ? [-.08, .07, -.15, .19] : [-.21, .19, -.08, .07];
      const z = rank === 0 && front !== undefined ? front + 5.6 * direction : depth * fractions[rank] + 1.8 * face;
      offsets.unshift(z - origin.z, z - origin.z + 2, z - origin.z - 2);
    }
    if (!offsets.some(dz => [origin.x, face * (width / 2 - 1.5), 0].some(x => spot(x, dz)))) continue;
    origin.copy(position);
    p.world.copy(position).applyMatrix4(slab.matrixWorld);
    const look = new THREE.Vector3(face, 0, 0).transformDirection(slab.matrixWorld);
    p.yaw = Math.atan2(look.x, look.z) + .34 * Math.sin(p.yaw + origin.z);
    others.push(p); byFloor.set(slab, others);
    accepted.push(p);
  }
  return accepted;
}

export function pilotBoarding(ctx: GameContext, clear = platformClearance(ctx),
  trace?: (person: Passenger, journey: Journey) => void, waitingTrace?: (person: Passenger) => void) {
  const train = ctx.scene.getObjectByName('playerTrain');
  const all = safeWaiting(ctx, platformPassengers(ctx), clear);
  passengers.set(ctx.scene, all); // 駅設備との照合を通った待ち客だけを記録する。
  const cells = nearCells(all), byStation = new Map<string, Passenger[]>(), floors = new Map<string, BoardingSlab[]>();
  ctx.scene.traverse(o => {
    const name = o.userData.platformStation;
    if (!name || !(o instanceof THREE.Mesh) || !(o.geometry instanceof THREE.BoxGeometry)) return;
    if (!floors.has(name)) floors.set(name, []);
    floors.get(name)!.push(o);
  });
  if (!all.length && !floors.size) return () => 0;
  for (const p of all) {
    waitingTrace?.(p);
    const list = byStation.get(p.station);
    if (list) list.push(p); else byStation.set(p.station, [p]);
  }
  const other = platformBoardingTrains(ctx), opposing = platformBoardingTrains(ctx, true), calls: PlatformTrain[] = [];
  const planned = new Set<THREE.Object3D>(), active = new Set<Passenger>();
  const exits: Passenger[] = [];
  let opened = -1;
  const reset = () => {
    opened = -1; planned.clear(); active.clear(); exits.length = 0;
    for (const p of all) { p.gone = false; p.journey = undefined; }
  };
  ctx.events.on('reset', reset);
  ctx.events.on('serviceChange', reset);
  ctx.events.on('doorClose', () => { opened = -1; });
  ctx.events.on('doorOpen', ({index}) => { opened = index; });

  const pWorld = new THREE.Vector3(), pLocal = new THREE.Vector3(), d = new THREE.Vector3();
  const corner = new THREE.Vector3(), body = new THREE.Sphere(new THREE.Vector3(), 1.15);
  function plan(calling: PlatformTrain, tout: number) {
    const station = ctx.route.stations[calling.station].name;
    const demand = platformDemand(station);
    const waiting = (byStation.get(station) ?? []).filter(p => !p.gone);
    const people = waiting.concat(exits.filter(p => p.station === station));
    const slots = openSlots(calling.train, waiting, floors.get(station) ?? []);
    function schedule(p: Passenger, slot: Slot, points: THREE.Vector3[], delay: number, pace: number) {
      const length = points.slice(1).reduce((sum, b, i) => sum + b.distanceTo(points[i]), 0);
      const end = delay + length / pace;
      if (length > MAX_WALK || end + .8 > calling.left) return;
      p.journey = {points, slot, pace, start: tout + delay, length, train: calling.train};
      active.add(p);
      trace?.(p, p.journey);
      return end;
    }

    // A departing service at the very beginning of the route has no inbound riders.
    // Reserve a clear path from the sill into the platform, then along the platform.
    let ready = 0, off = 0;
    const limit = calling.train === train && calling.station === 0 ? 0 : demand.alight;
    const openings = [...slots].flatMap(([slab, faces]) => [...faces].flatMap(([face, values]) =>
      values.map(slot => ({slab, face, slot})))).sort((a, b) => a.slot.ordinal - b.slot.ordinal);
    for (const {slab, face, slot} of openings) {
      if (off >= limit || exits.filter(p => p.station === station).length >= 4) break;
      const {width} = slab.geometry.parameters;
      if (width < 2.9) continue;
      const coat = [0x854941, 0x536c85, 0xb2946e, 0x617462][(calling.station + off) % 4];
      const across = slot.edge.clone().setX(face * (width / 2 - 1.55));
      for (const dz of [2.3, -2.3, 1.4, -1.4]) {
        const origin = across.clone(); origin.z += dz;
        if (!insidePlatform(slab, origin.z)) continue;
        const dir = new THREE.Vector3(0, 0, dz).transformDirection(slab.matrixWorld);
        const p: Passenger = {station, slab, face, coat, bag: off === 1, alighted: true,
          origin, world: slab.localToWorld(origin.clone()), yaw: Math.atan2(dir.x, dir.z)};
        const path = journeyFor(p, slot, people, clear);
        if (!path) continue;
        const end = schedule(p, slot, path.reverse(), .16 + off * .41, 1.32 + off * .08);
        if (!end) continue;
        exits.push(p); people.push(p); off++;
        ready = Math.max(ready, end);
        break;
      }
    }
    const used = new Set<number>();
    const ranked = waiting.flatMap(p => (slots.get(p.slab)?.get(p.face) ?? []).flatMap(slot => {
      const distance = slot.edge.distanceTo(p.origin);
      return distance <= MAX_WALK ? [{ p, slot, distance }] : [];
    })).sort((a, b) => a.distance - b.distance);
    for (const { p, slot } of ranked) {
      if (used.size >= demand.board) break;
      if (p.journey || used.has(slot.ordinal)) continue;
      // After everyone has cleared the platform edge, the same door can be reused.
      const points = journeyFor(p, slot, people, clear, calling.train);
      if (!points) continue;
      const pace = 1.24 + (p.coat % 11) * .019, delay = ready + .42 + (p.coat % 7) * .11;
      if (schedule(p, slot, points, delay, pace)) used.add(slot.ordinal);
    }
  }

  return (actors: Actors | null, time: number, view?: THREE.Frustum) => {
    const s = ctx.state, replay = ctx.cameraMode === 'replay';
    calls.length = 0;
    if (s.state === 'dwell' && s.train.v === 0 && !replay && train && opened >= 0 &&
        opened === s.target && s.doors === 'open') calls.push({ train, station: opened, left: s.dwellT });
    if (!replay && (s.state === 'dwell' || s.state === 'run')) {
      for (const list of [other, opposing]) for (const call of list) {
        if (call.train.visible && (call.station === s.target || planned.has(call.train))) calls.push(call);
      }
    }
    const valid = (group: THREE.Object3D) => calls.some(c => c.train === group);
    for (const group of planned) if (!valid(group)) planned.delete(group);
    for (const p of active) {
      const j = p.journey!;
      const stillOpen = valid(j.train) && j.slot.shell.material[j.slot.material].userData.doorsOpen;
      if (!stillOpen || (s.t - j.start) * j.pace >= j.length) {
        p.gone = p.alighted ? !stillOpen : !!stillOpen;
        p.journey = undefined; active.delete(p);
      }
    }
    for (const call of calls) if (!planned.has(call.train)) {
      if (!call.train.children.some(car => {
        const shell = car.getObjectByName('train-shell');
        return shell instanceof THREE.Mesh && Array.isArray(shell.material)
          && shell.material.some(mat => mat.userData.doorsOpen);
      })) continue;
      plan(call, s.t); planned.add(call.train);
    }

    // スキップ中も扉ごとの計画・歩行・乗車完了を進め、表示用の並べ替えだけ省く。
    if (!actors) return 0;
    const camera = ctx.camera.position;
    const nearby = cells.get(Math.floor(camera.x / CELL) + ':' + Math.floor(camera.z / CELL));
    if (!nearby && !exits.length) return 0;
    // Keep a person on the platform after they step off the train. Giving
    // their slot straight back to someone behind the camera makes them pop
    // out and back in as other riders board. Keep the same 16-person budget.
    const visible = (nearby ?? []).concat(replay ? [] : exits.filter(p => !p.journey || s.t >= p.journey.start))
      .filter(p => (!p.gone || replay) && p.world.distanceToSquared(camera) < CELL ** 2);
    if (visible.length > MAX_DRAW) {
      for (const p of visible) {
        body.center.copy(p.world).y += .85;
        const tier = p.journey || p.alighted ? 0 : view && !view.intersectsSphere(body) ? 2 : 1;
        p.priority = tier * CELL ** 2 + p.world.distanceToSquared(camera);
      }
      visible.sort((a, b) => a.priority! - b.priority!);
    }
    let count = 0;
    for (const p of visible) {
      if (count >= MAX_DRAW) break;
      let yaw = p.yaw, stride = 0, swing = 0, contact = true, step = 0;
      pWorld.copy(p.world);
      if (p.journey) {
        const j = p.journey, t = s.t - j.start;
        if (t > -.35) {
          let walk = Math.max(0, t) * j.pace;
          stride = walk * Math.PI / .6;
          swing = Math.min(1, Math.max(0, t * 3));
          for (let i = 1; i < j.points.length; i++) {
            const a = j.points[i - 1], b = j.points[i], len = a.distanceTo(b);
            if (walk > len && i + 1 < j.points.length) { walk -= len; continue; }
            const u = len < 1e-6 ? 1 : Math.min(1, walk / len);
            pLocal.lerpVectors(a, b, u);
            pWorld.copy(pLocal).applyMatrix4(p.slab.matrixWorld);
            d.subVectors(b, a).transformDirection(p.slab.matrixWorld);
            // Look into the turn, then finish rotating during the following stride.
            if (i > 1 && walk < .32) {
              corner.subVectors(a, j.points[i - 2]).transformDirection(p.slab.matrixWorld);
              d.lerp(corner, .5 * (1 - THREE.MathUtils.smoothstep(walk, 0, .32)));
            }
            if (i + 1 < j.points.length && len - walk < .32) {
              corner.subVectors(j.points[i + 1], b).transformDirection(p.slab.matrixWorld);
              d.lerp(corner, .5 * (1 - THREE.MathUtils.smoothstep(len - walk, 0, .32)));
            }
            const wanted = Math.atan2(d.x, d.z), delta = THREE.MathUtils.euclideanModulo(wanted - yaw + Math.PI, Math.PI * 2) - Math.PI;
            yaw += delta * THREE.MathUtils.smoothstep(t, -.35, .12);
            if (p.alighted) {
              yaw = wanted;
              swing *= Math.min(1, (j.length - t * j.pace) * 3);
            }
            if (p.alighted ? i === 1 : i === j.points.length - 1) {
              contact = p.alighted ? u >= .85 : u <= .15;
              step = Math.sin(u * Math.PI) * Math.min(1, Math.abs(b.y - a.y) * 3);
            }
            break;
          }
        }
      }
      actors.place(pWorld, yaw, 0, false, contact, 0, true);
      actors.walk(p.coat, stride, swing, p.bag, time, step);
      count++;
    }
    return count;
  };
}
