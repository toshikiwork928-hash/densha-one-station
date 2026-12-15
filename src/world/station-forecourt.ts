// 駅舎・タクシー乗り場・駐車マスと、その範囲に重なる宅地の判定で共用する寸法。
// 反対ホームのずれ、端寄りの駅舎、両端に出口のある駅の長い広場も再現する。
import type { GameContext } from '../core/context';
import type { StationStructure } from '../route/types';
import { isDaigakumae } from '../route/routes/misaki-wakayamako-daigakumae';
import type { Terrain } from './terrain';
import { viaductClearance } from './viaduct-clearance';

export function stationPlaza(len: number, end: StationStructure['end'], wood: boolean) {
  const bwU = end === 'ends' ? 14 : wood ? 20 : 26;
  const offset = len / 2 - bwU / 2;
  const bzs = end === 'ends' ? [offset - 4, -offset + 4] :
    [end === 'namba' ? offset - 8 : end === 'wakayama' ? -offset + 8 : 0];
  const pz = bzs.reduce((sum,z) => sum + z,0) / bzs.length;
  const plazaL = end === 'ends' ? len * .9 : Math.min(len * .9, bwU + 30);
  return { bwU, bzs, pz, plazaL, plazaX0: 17.6, plazaX1: 35 };
}

export function stationForecourts(ctx: GameContext, terrain: Terrain) {
  const {track,route} = ctx;
  const areas = viaductClearance(track, terrain);
  for (const sta of route.stations) {
    const {platform,structure} = sta;
    function add(lat: number, side: 'L'|'R', shift = 0, from = platform.from, to = platform.to) {
      const {plazaL,plazaX0,plazaX1,pz} = stationPlaza(to-from, structure?.end, structure?.style === 'wood-western');
      const s = (from+to)/2 + shift, p = track.trackAt(s);
      const l = lat + (side === 'L' ? -1 : 1) * (plazaX0+plazaX1)/2;
      // 駅舎はホーム中心の接線に固定。曲線上でも体積検査側が曲がり込まないようにする。
      const x = p.x + p.rx*l - p.rz*pz, z = p.z + p.rz*l + p.rx*pz;
      areas.add({x,z,nx:p.rx,nz:p.rz,rw:(plazaX1-plazaX0)/2,rl:plazaL/2,bottom:-Infinity,top:Infinity});
    }
    if (sta.layout === 'custom') {
      const p = sta.customPlatforms?.find(q => !q.external && q.kind === 'side');
      if (p?.kind === 'side') add(p.lat,p.side,0,p.from,p.to);
      continue;
    }
    if (sta.layout === 'hagoromo' || sta.layout === 'hamadera' || sta.loop || sta.island) continue;
    const dir = structure?.building;
    if ((!structure || dir === 'down' || dir === 'both') && !isDaigakumae(sta.name)) add(0,platform.side);
    const other = Math.max(...route.tracks);
    if ((dir === 'up' || dir === 'both') && other > 0) add(other,platform.side === 'L' ? 'R' : 'L',sta.platformOpp);
  }
  return (s: number, l: number, len: number, wid: number, angle: number) =>
    areas.obstructs(s,l,len,wid,angle,1);
}
