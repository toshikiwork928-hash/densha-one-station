import type { Route } from '../route/types';
import { airport } from '../route/routes/airport';
import { sectionFrame } from './section-frame';
import type { RoadRow } from './road-collision';

type Bridge = NonNullable<Route['airportBridge']>;
export function airportLinkRoadLat(bridge: Bridge, s: number, side: number): number {
  const flare = Math.max(0, 1 - Math.min(s - bridge.from, bridge.to - s) / 520);
  return 2 + side * (7.4 + 17 * flare ** 2);
}

// airport.json の本土側10m道路・島側13.5m道路の接続断面。
// 島側は、OSM の折れ線を10m以下に細分して旧桁を省くときの端点。
const LINK_ENDS = [
  { land: 'main', ds: -266.8, lat: -35.7, slope: 2.2 / 54.4, width: 10 },
  { land: 'main', ds: -267.3, lat: -23, slope: 2.8 / 55.9, width: 10, rise: 16.738 },
  { land: 'island', ds: 402.825, lat: 204.375, slope: 10.3 / 34.5, width: 13.5 },
  { land: 'island', ds: 400.766666667, lat: 236.933333333, slope: 7.7 / 23.2, width: 13.5 },
] as const;

export function bridgeApproaches(bridge: Bridge) {
  return LINK_ENDS.map(({land, ds, lat, slope, width, ...opts}, i) => {
    const shore = land === 'main' ? bridge.from : bridge.to, side = i % 2 ? 1 : -1;
    const start = airportLinkRoadLat(bridge, shore, side);
    const count = Math.ceil(Math.abs(ds) / 10), fromTangent = -Math.abs(ds) * side * 34 / 520;
    return Array.from({length: count + 1}, (_, j) => {
      const u = j / count, blend = u * u * (3 - 2 * u);
      // 両端の接線も既存の桁に合わせる。
      const l = start + (lat - start) * blend + fromTangent * u * (1-u)**2 + slope * ds * u**2 * (u-1);
      return {s: shore + ds * u, lat: l, width: 14.72 + (width - 14.72) * blend,
        blend, slope, rise: 'rise' in opts ? opts.rise : 12};
    });
  });
}

/** 専用桁に置き換えたOSM道路だけを外し、りんくうJCTの交差路と分岐を残す。 */
export function bridgeReplacesHighway(bridge: Bridge, s: number, lat: number, width: number): boolean {
  const d = bridge.islandAtStart ? bridge.to - s : s - bridge.from;
  if (width === 13.5) return d >= -25 && d <= bridge.to - bridge.from + 400;
  const l = bridge.islandAtStart ? 4 - lat : lat;
  return width === 10 && d >= -267 && d < 110 && l > -42 && l < 0;
}

export function airportLinkRoads(route: Route): RoadRow[] {
  const base = route.airportBridge?.islandAtStart ? airport : route;
  if (!base.airportBridge) return [];
  const frame = base === route ? null : sectionFrame(base, route);
  return bridgeApproaches(base.airportBridge).flatMap(points => points.slice(1).map((b, i) => {
    const a = points[i];
    return [1, Math.max(a.width, b.width), 'airport-approach', [a,b].flatMap(p =>
      frame ? [frame.mapS(p.s), frame.mapL(p.lat)] : [p.s, p.lat])];
  }));
}

export function airportHighwayRows(data: { highways?: (number | number[])[][] }, bridge: Bridge): RoadRow[] {
  return (data.highways ?? []).flatMap(([w, raw]) => {
    const pts = raw as number[], width = w as number, rows: RoadRow[] = [];
    for (let i = 0; i + 5 < pts.length; i += 3) {
      const [s, l,, t, m] = pts.slice(i, i + 6);
      if (!bridgeReplacesHighway(bridge, (s+t)/2, (l+m)/2, width))
        rows.push([1, width, 'highway', [s, l, t, m]]);
    }
    return rows;
  });
}
