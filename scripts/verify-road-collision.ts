import { Vector3 } from 'three';
import { GeoBatch } from '../src/world/batch';
import { clippedStreets, joinCrossing, paveRoad } from '../src/world/road-profile';
import { buildRoadCollisionIndex } from '../src/world/road-collision';
import { airport, airportThrough } from '../src/route/routes/airport';
import { airportInbound } from '../src/route/routes/airport-inbound';
import { sectionFrame } from '../src/world/section-frame';
import { airportLinkRoads, bridgeApproaches } from '../src/world/airport-link-roads';
import data from '../src/data/osm/airport.json';

const roads = [[2, 8, 'residential', [0, 0, 100, 0]]] as (number | string | number[])[][];
const index = buildRoadCollisionIndex(roads);
const check = (name: string, value: boolean) => { if (!value) throw new Error(`road collision regression: ${name}`); };

// 道路の両端に建物角だけがかかるケースを、道路の向きに関係なく除外する。
check('axis-aligned corner', index.intersectsBuilding(8, 5.8, 16, 10, 0));
check('rotated corner', index.intersectsBuilding(35, 5.5, 18, 8, Math.PI / 4));
check('reverse direction', buildRoadCollisionIndex([[2, 8, 'residential', [100, 0, 0, 0]]]).intersectsBuilding(35, -5.5, 18, 8, -Math.PI / 4));
check('clear setback', !index.intersectsBuilding(50, 12, 12, 8, 0));
check('point width', index.point(50, 3.9) && !index.point(50, 4.1));

for (const route of [airport, airportThrough, airportInbound]) {
  const frame = sectionFrame(airport, route)!;
  const ramps = buildRoadCollisionIndex(airportLinkRoads(route));
  for (const approach of bridgeApproaches(airport.airportBridge!)) {
    for (const p of approach) {
      check(route.id + ' bridge approach', ramps.intersectsBuilding(frame.mapS(p.s), frame.mapL(p.lat), 4, 4, 0));
    }
  }
  const roads = data.roads.map(([cls,width,type,coords]) => {
    const points = (coords as number[]).map((v,i) => i%2 === 0 ? frame.mapS(v) : frame.mapL(v));
    return [cls, width, type, points];
  });
  const streets = buildRoadCollisionIndex(roads);
  const buildings = data.buildings.filter(b => b[0] >= 1600 && b[0] <= 2450);
  const overlap = buildings.filter(([s,lat,len,wid,ang]) =>
    streets.intersectsBuilding(frame.mapS(s),frame.mapL(lat),len,wid,ang*Math.PI/180));
  check(route.id + ' rinku source collisions', overlap.length > 0 && overlap.length < buildings.length);
  console.log(route.id, 'りんくう駅周辺の元データ', buildings.length, '棟のうち道路帯に重なる候補', overlap.length, '棟');
}
// 区間境界の両側に頂点がなくても、境界まで道を描く。コースを反転しても同じ。
const id = (x: number) => x;
check('through street', clippedStreets([-5, 5, 15, 25], 0, 10, id, id).flat().join() === '0,10,10,20');
const back = clippedStreets([15, 25, -5, 5, 5, 15], 0, 10, x => 10 - x, x => -x);
check('return around boundary', back.length === 2 && back[0].join() === '0,-20,10,-10' && back[1].join() === '10,-10,5,-15');

// 左右の進入路。停止線より先の待機車が、線路に直角の路面に収まること。
const left = [25, -35, 24, -12], right = [24, 12, 25, 35];
joinCrossing(left, false, 21, 0, -1);
joinCrossing(right, true, 21, 0, 1);
check('both gates', left.join() === '25,-35,21,-12,21,-8.5' && right.join() === '21,8.5,21,12,25,35');

// 4mの踏切から5.2mの道路へ滑らかに接続。端の円盤や浮いた別メッシュを出さない。
const profile = (sl: [number, number][]) => {
  const b = new GeoBatch();
  paveRoad(b, sl.map(([x,z]) => new Vector3(x,0,z)), sl, 5.2, 3, () => 0, 4);
  const { position: p, normal: n } = b.geometry('road')!.attributes;
  const maxWidth = (z: number) => Math.max(...Array.from({length: p.count}, (_,i) => p.getZ(i) === z ? 2 * Math.abs(p.getX(i)) : 0));
  for (let i = 0; i < p.count; i++) check('up-facing road', Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)) && n.getY(i) > 0);
  return { maxWidth, triangles: p.count / 3 };
};
const gate = profile([[0,0], [0,6], [0,12]]);
check('gate width', gate.maxWidth(0) === 4 && Math.abs(gate.maxWidth(6) - 4.6) < 1e-4 && Math.abs(gate.maxWidth(12) - 5.2) < 1e-4);
check('no cap', gate.triangles === 12);
check('far LOD', profile([[0,100], [0,106], [0,112]]).triangles === 4);
profile([[0,0], [0,6], [0,6], [6,6], [7,6], [7,8]]);
console.log('road collision and profile verification: ok');
