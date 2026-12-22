import type { Route, Station } from './types';
import { loopShape, loopZone, seaSideOf, type LoopZone } from './service';

// Physical sidings and platform faces, in the route's increasing-s coordinates.
const IZUMI_SIDING_LAT = 9.2;
const SAKAI_SIDING_LAT = 4;
const TURNOUT = 90;
export interface HamaderaTrack {
  main: number; outer: number; from: number; to: number; lat(s: number): number;
  reach: number; island: boolean; counterZone: LoopZone;
}

export function hamaderaTracks(route: Route, sta: Station) {
  if (sta.layout !== 'hamadera') return [];
  const reverse = seaSideOf(route) === 1, lo = Math.min(...route.tracks), hi = Math.max(...route.tracks);
  const zone = (own: boolean) => own ? loopZone({ ...sta, loop: { lat: 0, turnoutLength: TURNOUT, turnoutLimitKmh: 45 } })! : {
    inFrom: sta.platform.from - 70 - TURNOUT, inTo: sta.platform.from - 70,
    outFrom: sta.platform.to + 10, outTo: sta.platform.to + 10 + TURNOUT, lat: 0, limit: 45,
  };
  const make = (main: number, outer: number, own: boolean, island: boolean, reach: number): HamaderaTrack => {
    const z = zone(own);
    return { main, outer, from: z.inFrom, to: z.outTo, lat: s => main + (outer - main) * loopShape(z, s), reach, island,
      counterZone: { ...z, lat: main - outer } };
  };
  // 堺・なんば方面と泉大津・和歌山市方面で物理配置は鏡像。自線はルート進行方向左（lo）。
  const izumiMain = reverse ? lo : hi, sakaiMain = reverse ? hi : lo;
  return [
    make(izumiMain, izumiMain + (reverse ? -IZUMI_SIDING_LAT : IZUMI_SIDING_LAT), reverse, true, 2.9),
    make(sakaiMain, sakaiMain + (reverse ? SAKAI_SIDING_LAT : -SAKAI_SIDING_LAT), !reverse, false, 7.4),
  ];
}

export function hamaderaPlatformSide(route: Route, sta: Station, lat: number, direction: 1 | -1): 'L' | 'R' | null {
  for (const track of hamaderaTracks(route, sta)) {
    const outerSide = Math.sign(track.outer - track.main);
    const towardPlatform = Math.abs(lat - track.outer) < .5 ? (track.island ? -outerSide : outerSide)
      : track.island && Math.abs(lat - track.main) < .5 ? outerSide : 0;
    if (towardPlatform) return towardPlatform * direction > 0 ? 'R' : 'L';
  }
  return null;
}
