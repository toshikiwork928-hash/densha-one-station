// esbuild で --bundle --platform=node --format=esm --external:three を指定して実行。
// 描画用メッシュの実際の柱位置と、出発信号の点灯を検証。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createState } from '../src/game/state';
import { applyService, customPlatformSide, profileLat } from '../src/route/service';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { buildSignals } from '../src/world/signals';
import { buildCatenary, catenaryPoles } from '../src/world/catenary';

const canvas: any = new Proxy(() => {}, { get: () => canvas, set: () => true, apply: () => canvas });
(globalThis as any).document ??= { createElement: () => ({ getContext: () => canvas }) };

let layouts = 0, posts = 0, pairs = 0, min = Infinity;
for (const source of Object.values(ROUTES)) {
  const i = source.stations.findIndex(s => s.name === '春木');
  if (i < 0) continue;
  const route = structuredClone(source);
  route.timeOfDay = 'morning';
  const state = createState(route);
  const track = buildTrack(route), scene = new THREE.Scene();
  const ctx = { route, track, scene, state, camera: new THREE.PerspectiveCamera(), renderer: { shadowMap: { enabled: false } }, events: new EventBus() } as GameContext;
  const station = route.stations[i], bay = route.extraTracks!.find(t => t.id === 'haruki-3')!;
  const up = bay.lat[0][1] < 0;
  assert.equal(customPlatformSide(station, up ? -9.2 : 13.2), up ? 'R' : 'L');
  assert.equal(customPlatformSide(station, 0), 'L');
  buildCatenary(ctx);
  for (const pole of catenaryPoles(scene)) {
    if (pole.s < bay.from || pole.s > bay.to) continue;
    const gap = Math.abs(profileLat(bay.lat, pole.s) - pole.lat);
    assert(gap > 2, route.id + ' 接触の恐れ: ' + JSON.stringify(pole));
    min = Math.min(min, gap);
    posts++;
  }
  layouts++;
  if (!up) continue;
  buildSignals(ctx);
  const sig = route.signals!.find(g => g.s > station.platform.to && g.s <= bay.lat[1][0])!;
  assert(sig, route.id + ' 春木出発信号がない');
  // 春木始発時に、運転台と3番線の灯器を結ぶ直線に架線柱が立っていない。
  if (route.id === 'kishiwada-namba') {
    for (const pole of catenaryPoles(scene)) {
      if (pole.s <= station.stopS || pole.s > sig.s) continue;
      const line = -9.2 - 2.7 * (pole.s - station.stopS) / (sig.s - station.stopS);
      assert(Math.abs(pole.lat - line) > .3, '春木3番線の出発信号を架線柱が隠している');
    }
  }
  const aspect = (lat: number) => {
    const base = track.at(sig.s, lat, 0);
    const heads = scene.children.filter(o => o.position.distanceTo(base) < .001 && o.children.some(c => c.name === 'signal'));
    assert.equal(heads.length, 1, route.id + ' 信号機の位置');
    return heads[0].children.filter(o => o instanceof THREE.Sprite).findIndex(o => o.visible);
  };
  const check = (onBay: boolean) => {
    state.signals!.fill('G');
    ctx.events.emit('frame', {} as any);
    assert.equal(aspect(-2.5), onBay ? 2 : 0); // 本線
    assert.equal(aspect(-11.9), onBay ? 0 : 2); // 3番線
    state.signals!.fill('R');
    ctx.events.emit('frame', {} as any);
    assert.equal(aspect(-2.5), 2);
    assert.equal(aspect(-11.9), 2);
  };
  check(false);
  if (route.id === 'kishiwada-namba') {
    applyService(route, 'semiExpress'); check(true);
    applyService(route, 'local'); check(false);
  }
  pairs++;
}
assert(layouts >= 10 && posts > 0 && pairs >= 5);
console.log({ layouts, posts, pairs, minPoleClearance: min });
