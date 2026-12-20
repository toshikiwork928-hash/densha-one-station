import type { GameContext } from '../core/context';
import { customPlatformSide } from '../route/service';
import { airportJrPath, createJrEncounter, rapidDestination, type JrTraffic } from './airport-jr-plan';
import { placeCar } from './emu';
import { createJrTrain } from './trains/jr-airport';

/** 共用区間ですれ違うJR列車。南海側の閉そく制御や車種抽選には影響しない。 */
export function airportJrView(ctx: GameContext) {
  const path = airportJrPath(ctx.route);
  if (!path) return;
  const encounter = createJrEncounter(path);
  const pool = new Map<string, ReturnType<typeof createJrTrain>>();
  let active: ReturnType<typeof createJrTrain> | undefined;
  const hide = () => {
    if (active) active.group.visible = false;
    active = undefined;
  };
  const update = (traffic: JrTraffic) => {
    const ps = ctx.state.train.s;
    const pose = encounter.update(ctx.route.startClock + ctx.state.t, ps, ctx.route.trainLength, traffic);
    if (!pose) { hide(); return 0; }
    if (!active) {
      const dest = pose.type === 'rapid' ? rapidDestination(path.toKix, pose.anchor) : '';
      const key = pose.type + dest;
      if (!pool.has(key)) {
        const model = createJrTrain(pose.type, path.toKix, dest, ctx.renderer);
        pool.set(key, model);
        ctx.scene.add(model.group);
      }
      active = pool.get(key)!;
      active.group.visible = true;
    }
    const station = pose.head < path.low.platform.to ? path.low : path.high;
    const side = pose.doors > 0 ? customPlatformSide(station, path.lat((pose.head + pose.tail) / 2)) : null;
    const rail = (s: number) => ctx.track.at(s, path.lat(s), .38);
    let front = pose.head;
    for (const car of active.cars) {
      placeCar(car.object, rail(front + 2.85), rail(front + car.length - 2.85));
      car.setDoors(side !== null, side === 'L' ? 'R' : 'L', side ? pose.doors : 0);
      front += car.length;
    }
    active.lights(ctx.light.night);
    const gap = Math.max(0, pose.head - ps, ps - pose.tail);
    return Math.max(0, 1 - gap / 60) * Math.min(1, (ctx.state.train.v + pose.v) / 8);
  };
  return { update, reset() { encounter.reset(); hide(); } };
}
