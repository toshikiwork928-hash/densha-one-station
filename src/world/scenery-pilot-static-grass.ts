// 線路際の小さな群落。1株につき交差する板2枚。根元を暗く、穂先を細く明るくする。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { KOYA_STATIONS, namba } from '../route/routes/namba';
import { trackSpan } from '../route/service';
import { ChunkedBatch, M, P } from './batch';
import { canvasTex } from './canvas-tex';
import { coastalThirdTracks } from './coastal-stations';
import { cullByDistance } from './cull';
import { sectionFrame } from './section-frame';
import { getTerrain } from './terrain';

function grassMap() {
  const rng = createRng(19173);
  return canvasTex(512, 128, g => {
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(i * 128, 0);
      const colors = ['#aec267', '#88b36e', '#d5b969', '#b1b35b'];
      const leaf = g.createLinearGradient(0, 6, 0, 128);
      leaf.addColorStop(0, colors[i]); leaf.addColorStop(.56, i === 2 ? '#9a9651' : '#728c42');
      leaf.addColorStop(1, '#35432c');
      for (let k = 0; k < 38; k++) {
        const base = 32 + rng() * 64, tip = 6 + rng() * 116;
        const y = 5 + rng() * 63 + Math.abs(tip - 64) * .48;
        const w = (i === 1 ? 7 : 2) + rng() * 5;
        g.fillStyle = leaf;
        g.beginPath(); g.moveTo(base - 3, 128);
        g.quadraticCurveTo(base - w, y + 26, tip, y);
        g.quadraticCurveTo(base + w, y + 26, base + 3, 128);
        g.fill();
      }
      if (i >= 2) for (let j = 0; j < 8; j++) {
        const x = 19 + rng() * 90, y = 12 + rng() * 30;
        g.beginPath(); g.moveTo(64, 124); g.quadraticCurveTo(60, 54, x, y);
        g.strokeStyle = '#a99e60'; g.lineWidth = 1.6; g.stroke();
        g.beginPath(); g.ellipse(x, y, 2.6, 10, (x - 64) / 55, 0, 2 * Math.PI);
        g.fillStyle = i === 2 ? '#ddc784' : '#b8b573'; g.fill();
      }
      g.restore();
    }
  });
}

export function buildPilotGrass(ctx: GameContext, root: THREE.Group) {
  const { route, track } = ctx, terrain = getTerrain(ctx), rnd = createRng(270519);
  const thirds = route.stations.flatMap(st => coastalThirdTracks(route, st));
  const city = sectionFrame(namba, route);
  const cityLimits = city && [city.mapS(city.lo), city.mapS(city.hi)].sort((a, b) => a - b);
  const koya = city ? KOYA_STATIONS.map(st => {
    const a = city.mapS(st.from), b = city.mapS(st.to);
    return { from: Math.min(a, b), to: Math.max(a, b) };
  }) : [];
  const batch = new ChunkedBatch(130, new Set(['tufts']));
  // ホームの千鳥配置、待避線、踏切、河川・掘割を避ける。建物・道路より線路寄り、砕石より外に限定。
  for (const side of [-1, 1]) for (let q = route.extent.from + 5; q < route.extent.to - 6; q += 5 + rnd() * 9) {
    const structure = terrain.structureAt(q, 5);
    if (terrain.nearStation(q, 12) || terrain.nearCrossing(q, 10)) continue;
    if (route.stations.some(st => st.platformOpp && q >= st.platform.from + st.platformOpp - 12 &&
      q <= st.platform.to + st.platformOpp + 12)) continue;
    if (thirds.some(t => q >= t.from - 8 && q <= t.to + 8)) continue;
    // 高架の排水溝の際は、地上よりまばらで低い草だけ。橋や取付部には置かない。
    const elevated = structure?.kind === 'viaduct';
    if (structure && (!elevated || q < structure.from + 6 || q > structure.to - 6 || rnd() > .17)) continue;
    if (cityLimits && q >= cityLimits[0] && q <= cityLimits[1]) {
      // なんば側は高欄のある直線状の床版だけに限定。支線の離合時に幅が変わる箇所、
      // 高野線だけのホームや広い駅構内、車庫や JR 高架との交差部には置かない。
      if (!elevated || structure.open || koya.some(t => q >= t.from - 14 && q <= t.to + 14) ||
        route.deckJoin?.some(z => q >= z.from - 8 && q <= z.to + 8)) continue;
      const index = side < 0 ? 0 : 1, edge = trackSpan(route, q)[index];
      if ([-8, 0, 8].some(offset => Math.abs(trackSpan(route, q + offset, 30)[index] - edge) > .02)) continue;
      const lat = edge + side * 2.7;
      if (route.reserved?.some(z => q >= z.from - 8 && q <= z.to + 8 && lat >= z.lat0 - 5 && lat <= z.lat1 + 5)) continue;
    }
    if (!elevated && Math.abs(terrain.trackY(q) - terrain.groundY(q)) > .04) continue;
    const count = elevated ? 2 + Math.floor(rnd() * 3) : 5 + Math.floor(rnd() * 7);
    const species = Math.floor(rnd() * 4);
    for (let j = 0; j < count; j++) {
      const s = q + j * (.22 + rnd() * .21);
      const edge = trackSpan(route, s, 30)[side === -1 ? 0 : 1];
      const lat = edge + side * (elevated ? 2.65 + rnd() * .15 : 2.96 + rnd() * .28);
      if (!elevated && (terrain.cutDepth(s, lat) > 0 || terrain.riverNear(s, lat, 2))) continue;
      const p = track.at(s, lat, 0);
      const y = elevated ? p.y + .014 : terrain.terrainY(s, lat) - .018;
      const w = elevated ? .18 + rnd() * .24 : .54 + rnd() * .45;
      const h = elevated ? .12 + rnd() * .17 : .30 + rnd() * .57;
      const yaw = rnd() * Math.PI, b = batch.at(s);
      const tone = [0xfdfce8, 0xd4dbb8, 0xe1eacf][Math.floor(rnd() * 3)];
      for (let k = 0; k < 2; k++) {
        const u = (k && rnd() > .65 ? Math.floor(rnd() * 4) : species) / 4;
        b.add('tufts', P.plane, M(p.x, y + h / 2, p.z, yaw + k * Math.PI / 2, w, h), tone, [u, 0, u + .25, 1]);
      }
    }
  }
  const tufts = new THREE.MeshLambertMaterial({
    map: grassMap(), vertexColors: true, alphaTest: .34, side: THREE.DoubleSide,
  });
  for (const group of batch.build({ tufts }, root)) cullByDistance(ctx, group, 145);
}
