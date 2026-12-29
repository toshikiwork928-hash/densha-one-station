import { disposeIntercarGangway } from './trains/intercar-gangways';
import { DOOR_CLOSE_TIME } from '../core/config';
import { openingDoors, playerClosingDoors } from '../core/door-motion';
// 自列車の外観（運転台視点以外で表示）。運行種別ごとに車種・両数を組み替え、2面4線駅では待避線の経路に沿う
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { onLight } from './batch';
import { placeCar } from './emu';
import { destOf, kindsKey } from '../route/service';
import { bogieOffset, carLenOf, createTrainSet, front7169ForRoute, setTrainNight, type TrainCar } from './train-models';



export interface PlayerTrain {
  readonly group: THREE.Group;
  /** 編成両数 */
  readonly cars: number;
}

export function createPlayerTrain(ctx: GameContext): PlayerTrain {
  const { scene, track, route } = ctx;
  const group = new THREE.Group(); group.name = 'playerTrain'; scene.add(group);
  let cars: TrainCar[] = [];
  let built = '';

  /** 種別に合わせて編成を作り直す（車種・両数・種別表示） */
  function build() {
    const svc = ctx.service;
    const kind = svc?.kind ?? 'commuter-new', units = svc?.units;
    const n = svc?.cars ?? Math.max(2, Math.round(route.trainLength / carLenOf(kind)));
    const key = `${svc ? kindsKey(svc) : kind}:${units?.join('+') ?? n}:${svc?.name ?? ''}:${destOf(route, svc)}`;
    if (key === built) return;
    built = key;
    for (const c of cars) { disposeIntercarGangway(c.object); group.remove(c.object); }
    cars = createTrainSet(kind, n, ctx.renderer, { dest: destOf(route, svc), label: svc?.name, units, unitKinds: svc?.unitKinds, nambaFirst: front7169ForRoute(route.id), own7100: true, own1000: true });
    for (const c of cars) group.add(c.object);
  }
  build();
  ctx.events.on('serviceChange', build);
  ctx.events.on('reset', build);

  // 線路を照らす前照灯の光源は環境担当（env/night-lights.ts）。ここは灯具の発光・窓明かりのみ
  onLight(ctx, (n, t) => setTrainNight(Math.max(n, t)));

  const p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  // デモ編成は初めて表示するときにだけ作る。材質・形状は実際の列車と共有する。
  const demos = new Map<'rapit' | 'southern', TrainCar[]>();
  let visible = cars;
  function demoCars(model: 'rapit' | 'southern') {
    const cached = demos.get(model);
    if (cached) return cached;
    const nambaFirst = front7169ForRoute(route.id);
    const set = model === 'rapit'
      ? createTrainSet('limited', 6, ctx.renderer, { label: '特急ラピート', dest: nambaFirst ? 'なんば' : '関西空港', nambaFirst })
      : createTrainSet('southern-10000', 8, ctx.renderer, {
        label: '特急サザン', dest: nambaFirst ? 'なんば' : '和歌山市', nambaFirst, units: [4, 4],
        unitKinds: nambaFirst ? ['commuter-old', 'southern-10000'] : ['southern-10000', 'commuter-old'],
      });
    demos.set(model, set);
    return set;
  }
  let openedAt = -Infinity;
  ctx.events.on('doorOpen', () => { openedAt = ctx.state.t; });
  ctx.events.on('reset', () => { openedAt = -Infinity; });
  ctx.events.onTrafficFrame(({ titleHead, titleModel, dt }, skipping) => {
    // 自車は停止したまま。開き切った扉は乗客が参照できる状態を維持する。
    if (skipping && openingDoors(ctx.state.t - openedAt - dt) === 1) return;
    const shown = titleModel ? demoCars(titleModel) : cars;
    if (shown !== visible) {
      group.clear();
      for (const c of shown) group.add(c.object);
      visible = shown;
    }
    const s = titleHead ?? ctx.state.train.s;
    group.visible = titleHead != null || ctx.cameraMode !== 'cab';
    // 運転台でも、停車時は窓から見える乗客が実際の開扉位置へ歩く。
    if (!group.visible && ctx.state.doors === 'closed') return;
    let sc = s;
    const open = ctx.state.doors === 'open';
    const amount = titleHead != null ? 0 : open ? openingDoors(ctx.state.t - openedAt)
      : ctx.state.doors === 'closing' ? playerClosingDoors(DOOR_CLOSE_TIME - ctx.state.doorCloseT) : 0;
    // ホーム側（進行方向に対して）だけ開ける。待避線に入ると右側
    const side = route.stations[ctx.state.target]?.platform.side;
    for (const c of shown) {
      c.setDoors(open, side, amount);
      sc -= c.length / 2;
      const bogie = bogieOffset(c.length), a = sc + bogie, b = sc - bogie;
      p1.copy(track.pathAt(a, 0, .38)); p2.copy(track.pathAt(b, 0, .38));
      placeCar(c.object, p1, p2);
      sc -= c.length / 2;
    }
  });
  return { group, get cars() { return cars.length; } };
}
