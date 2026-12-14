// 乗降は描画だけ。プレイヤー車両の実際の開扉材質と、ホーム床版がそろう場合だけに限定する。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import type { TrainKind } from '../route/types';
import type { pilotActors } from './scenery-pilot-actors';

type Actors = ReturnType<typeof pilotActors>;
type Slab = THREE.Mesh<THREE.BoxGeometry>;
interface Door {
  sill: THREE.Vector3;
  outward: THREE.Vector3;
  along: THREE.Vector3;
  gap: number; drop: number; side: number;
  alighted: boolean;
}

// 同じ駅の隣り合う客用扉に、同じ服・髪形の人が並ばないようにする。
const alightingColors = [0x425d78, 0xa67563, 0x56655c, 0x655872];
const boardingColors = [0x9c624b, 0xbdac82, 0x566e7c, 0x635760];

// 各側面シートが使う先頭車の客用扉中心（乗務員扉を除外）。形式不明・異形式混結なら省略。
function doorLayout(kind: TrainKind) {
  switch (kind) {
    case 'commuter-new': case 'commuter-6300': // trains/commuter.ts の HEAD_SHIFT
      return { z: [-6.8, -2.4, 2.4, 7.2], sill: 1.16 };
    case 'commuter-old': case 'commuter-7100-restored': // trains/c7100-side.ts
      return { z: [.185, .417, .649, .88].map(u => (u - .5) * 19.5), sill: 1.19 };
    case 'commuter-1000': // trains/c1000.ts
      return { z: [-7.2, -2.4, 2.4, 7.2], sill: 1.16 };
    case 'commuter-9000': // trains/c9000.ts
      return { z: [.187, .416, .646, .882].map(u => (u - .5) * 19.5), sill: 1.16 };
  }
}

// ホーム群の結合済み頂点から、待ち列の範囲に柱・ベンチ・既存客がいないことを調べる。
// 調べるのは開扉直後の一度だけ。点字ブロックや上屋は判定の高さの外。
function clearLane(slab: Slab, local: THREE.Vector3, side: number) {
  const z = slab.position.z + local.z;
  const floor = slab.position.y + slab.geometry.parameters.height / 2;
  const edge = slab.position.x - side * slab.geometry.parameters.width / 2;
  for (const obj of slab.parent!.children) {
    if (!(obj instanceof THREE.Mesh) || obj.name !== 'body') continue;
    const pos = obj.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) - floor;
      if (y < .1 || y > 1.92 || Math.abs(pos.getZ(i) - z) > 1.28) continue;
      const x = (pos.getX(i) - edge) * side;
      if (x >= 0 && x < 2.01) return false;
    }
  }
  return true;
}

function findDoors(ctx: GameContext, slabs: Slab[], shell: THREE.Mesh, side: number) {
  const kind = ctx.service?.kind ?? 'commuter-new';
  const layout = doorLayout(kind);
  const doors: Door[] = [];
  if (!layout || ctx.service?.unitKinds?.some(k => k !== kind)) return doors;
  shell.updateWorldMatrix(true, false);
  const outward = new THREE.Vector3(side, 0, 0).transformDirection(shell.matrixWorld);
  const along = new THREE.Vector3(0, 0, 1).transformDirection(shell.matrixWorld);
  if (Math.abs(along.y) > .005) return doors;
  for (const z of layout.z) {
    const sill = new THREE.Vector3(1.45 * side, layout.sill, z).applyMatrix4(shell.matrixWorld);
    for (const slab of slabs) {
      const local = slab.worldToLocal(sill.clone());
      const { width, height, depth } = slab.geometry.parameters;
      const gap = -side * local.x - width / 2, drop = local.y - height / 2;
      if (gap < .02 || gap > .48 || drop < -.03 || drop > .52 || Math.abs(local.z) > depth / 2 - 3) continue;
      const normal = new THREE.Vector3(side, 0, 0).transformDirection(slab.matrixWorld);
      if (normal.dot(outward) < .999 || !clearLane(slab, local, side)) continue;
      doors.push({ sill, outward, along, gap, drop, side, alighted: false });
      break;
    }
    if (doors.length === 2) break;
  }
  return doors;
}

export function pilotBoarding(ctx: GameContext) {
  const train = ctx.scene.getObjectByName('playerTrain');
  const slabs: Slab[] = [];
  ctx.scene.traverse(o => {
    if (o instanceof THREE.Mesh && o.material.name === 'platform-slab' &&
        o.geometry instanceof THREE.BoxGeometry && o.geometry.parameters.width >= 4.8 &&
        o.geometry.parameters.depth >= 20) slabs.push(o as Slab);
  });
  let opened = -1, at = 0, doors: Door[] | undefined;
  const clear = () => { opened = -1; doors = undefined; };
  ctx.events.on('reset', clear);
  ctx.events.on('serviceChange', clear);
  ctx.events.on('doorOpen', ({ index, station }) => {
    clear();
    if (station.pass || ctx.state.dwellT < 7) return;
    opened = index; at = ctx.state.t;
  });
  const p = new THREE.Vector3(), ease = THREE.MathUtils.smoothstep;

  return (actors: Actors, time: number) => {
    if (opened < 0 || !train?.visible || ctx.cameraMode !== 'outside') return 0;
    const st = ctx.state;
    if (st.state === 'title' || st.state === 'result') return 0;
    const side = ctx.route.stations[opened].platform.side === 'L' ? -1 : 1;
    const elapsed = st.t - at;
    const shell = train.children[0]?.getObjectByName('train-shell');
    const open = st.state === 'dwell' && st.target === opened && st.doors === 'open' && st.train.v === 0 &&
      shell instanceof THREE.Mesh && Array.isArray(shell.material) &&
      shell.material[side > 0 ? 0 : 1]?.userData.doorsOpen === true;
    if (!doors && open && elapsed >= 0 && elapsed < 6.4) doors = findDoors(ctx, slabs, shell, side);
    if (!doors?.length) return 0;
    let count = 0;
    for (let i = 0; i < doors.length; i++) {
      const door = doors[i], t = elapsed - .38 * i;
      if (door.sill.distanceToSquared(ctx.camera.position) > 135 ** 2) continue;
      // 先に降りる。乗る人は脇で待ち、正面が空いてから扉中央に合流。
      // ゲームの扉は車内を描いた不透明な面。敷居の内側は既存の外板が自然に隠す。
      for (let j = 0; j < 2; j++) {
        const boarding = j === 1;
        if (!open && (boarding || !door.alighted)) continue;
        const u = boarding ? ease(t, 3.15, 6.0) : open ? ease(t, .25, 2.95) : 1;
        if (boarding && u === 1 || !boarding && u === 0) continue;
        if (!boarding && u === 1) door.alighted = true;
        const dist = THREE.MathUtils.lerp(-.56, door.gap + 1.5, boarding ? 1 - u : u);
        const turn = ease(dist, .59, door.gap + 1.47);
        const shift = (boarding ? .82 : -.82) * turn;
        p.copy(door.sill).addScaledVector(door.outward, dist).addScaledVector(door.along, shift);
        p.y -= door.drop * ease(dist, .47, .94);
        const angle = Math.atan2(door.outward.x, door.outward.z);
        // 待つ人は車両を向き、降りる人を避けて扉の中央に向き直る。
        const bend = boarding ? .42 + .7 * ease(u, 0, .21) : 1.1;
        const yaw = angle + (boarding ? Math.PI : 0) + (boarding ? -1 : 1) * side * turn * bend;
        actors.place(p, yaw, 0, false, dist > .95);
        const moving = Math.min(1, 8 * u * (1 - u));
        const stepUp = ease(dist, .28, .6) * (1 - ease(dist, .74, 1.2));
        const stride = (u * (2.06 + door.gap) + .34 * (boarding ? 1 - turn : turn)) / .6;
        const coat = (boarding ? boardingColors : alightingColors)[(opened + i) % 4];
        actors.walk(coat, stride * Math.PI, moving, boarding !== (i === 1), time, stepUp);
        count++;
      }
    }
    return count;
  };
}
