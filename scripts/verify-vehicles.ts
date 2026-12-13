import { front7169ForRoute } from '../src/route/vehicle-direction';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { ROUTES } from '../src/route';
import { applyPlayerVehicles, playerVehicleOptions, selectedFormation, selectedVehicleKind } from '../src/route/player-vehicles';
import { scheduledConsist } from '../src/route/oncoming-stops';
import { carsOf } from '../src/route/service';
import { selectableServices } from '../src/route/service';
import { build9000Car } from '../src/world/trains/c9000';
import { build12000Car } from '../src/world/trains/c12000';
import { build2300Car } from '../src/world/trains/c2300';
import { build30000Car } from '../src/world/trains/c30000';
import { buildCommuterCar } from '../src/world/trains/commuter';
import { buildNewLiveryCar } from '../src/world/trains/c1000';
import { buildSouthernCar } from '../src/world/trains/southern';
import { buildLimitedCar } from '../src/world/trains/limited';

// 旧版で7100系を選んで保存した場合も、ラピートは50000系6両に戻る。
const names = new Set<string>();
for (const route of Object.values(ROUTES)) {
  applyPlayerVehicles(route, { limited: { kind: 'commuter-7100-restored', units: [4, 2] } });
  for (const tod of ['morning', 'noon', 'evening', 'night'] as const) {
    for (const svc of selectableServices(route, tod)) {
      if (svc.id !== 'limited') continue;
      names.add(svc.name);
      assert.equal(svc.kind, 'limited', route.id);
      assert.deepEqual(svc.units, [6]);
      assert.deepEqual(playerVehicleOptions(svc), { kinds: ['limited'], formations: [[6]] });
    }
  }
}
assert(names.has('特急ラピートα') && names.has('特急ラピートβ'));

// 一般車の編成は系列ごとの実車組成に従う。特急車と高野線の短編成は除く。
for (const route of Object.values(ROUTES)) {
  for (const svc of route.services ?? []) {
    if (svc.id === 'southern' || svc.kind === 'limited' || svc.kind === 'commuter-2300' || svc.cars < 6) continue;
    const nambaCars = svc.kind === 'commuter-1000' || (svc.kind === 'commuter-9000' && svc.cars === 6) ? 6 : 4;
    assert.equal(svc.units.at(front7169ForRoute(route.id) ? 0 : -1), nambaCars, `${route.id}/${svc.id}`);
    assert.equal(carsOf(svc.units), svc.cars, `${route.id}/${svc.id} cars`);
    const options = playerVehicleOptions(svc, svc.kind, route);
    for (const kind of options.kinds) {
      const { formations } = playerVehicleOptions(svc, kind, route);
      for (const form of formations) {
        const expected = kind === 'commuter-1000' || (kind === 'commuter-9000' && carsOf(form) === 6) ? 6 : 4;
        if (carsOf(form) >= 6) assert.equal(form[0], expected, `${route.id}/${svc.id} ${kind}`);
      }
    }
  }
}

// 両方向で、旧版の6両単独編成も、混結の8両も、なんば方のユニットを揃える。
for (const id of ['shiokaze', 'shiokaze-up']) {
  const route = structuredClone(ROUTES[id]);
  for (const kind of ['commuter-1000', 'commuter-9000'] as const) {
    const svc = route.services!.find(v => v.id === 'express')!;
    for (const units of [[4], [4, 2], [6]]) {
      applyPlayerVehicles(route, { express: { kind, units } });
      assert.deepEqual(svc.units, [6]);
    }
    const units = kind === 'commuter-1000' ? [6, 2] : [4, 4];
    for (const extra of [kind, 'commuter-new'] as const) {
      const selection = { kind, units, unitKinds: [kind, extra] };
      for (let repeat = 0; repeat < 2; repeat++) {
        applyPlayerVehicles(route, { express: selection });
        assert.equal(selectedVehicleKind(svc), kind);
        assert.deepEqual(selectedFormation(svc), units);
        assert.deepEqual(svc.units, front7169ForRoute(id) ? units : [...units].reverse());
        assert.deepEqual(svc.units.map((_, i) => svc.unitKinds?.[i] ?? svc.kind),
          front7169ForRoute(id) ? [kind, extra] : [extra, kind]);
      }
    }
  }
  for (const kind of ['commuter-new', 'commuter-old', 'commuter-7100-restored'] as const) {
    for (const units of [[6], [4, 2], [4, 2, 2]]) {
      if (units.length === 3 && kind === 'commuter-7100-restored') continue;
      applyPlayerVehicles(route, { express: { kind, units } });
      const svc = route.services!.find(v => v.id === 'express')!;
      const namba = id === 'shiokaze' ? 0 : -1;
      assert.equal(svc.cars, carsOf(units));
      assert.equal(svc.units.at(namba), 4, id + kind);
      assert.equal(svc.unitKinds?.at(namba) ?? svc.kind, kind);
      assert.deepEqual(selectedFormation(svc), units.length === 1 ? [4, 2] : units);
    }
  }
}

assert.deepEqual(playerVehicleOptions(ROUTES['shiokaze'].services!.find(v => v.id === 'express')!, 'commuter-1000').formations, [[6], [6, 2]]);
assert.deepEqual(playerVehicleOptions(ROUTES['shiokaze'].services!.find(v => v.id === 'express')!, 'commuter-9000').formations, [[6], [4, 4]]);

for (let k = 0; k < 300; k++) {
  const train = scheduledConsist('A', k, false);
  if (train.kind !== 'commuter-1000' && train.kind !== 'commuter-9000') continue;
  assert.deepEqual(train.units, train.cars === 6 ? [6] : train.kind === 'commuter-1000' ? [6, 2] : [4, 4]);
  const reverse = scheduledConsist('A', k, true);
  assert.deepEqual(reverse.units, [...train.units!].reverse());
  assert.deepEqual(reverse.unitKinds, train.unitKinds?.slice().reverse());
}

// 両端の外から光線を当て、幌の裏、側板寄り、屋根寄りにも妻面があるか調べる。
let checks = 0;
for (const kind of ['mid', 'pan'] as const) {
  const cars = [
    build9000Car(kind, 20, []), build12000Car(kind, 20, []),
    build2300Car(kind, 18, []), build30000Car(kind, 18, []),
    buildCommuterCar('new', kind, 20, false, []), buildCommuterCar('old', kind, 20, false, []),
    buildNewLiveryCar('1000', kind, 20, []), buildNewLiveryCar('2000', kind, 18, []),
    buildSouthernCar(kind, 20, []), buildLimitedCar(kind, 20, []),
  ];
  for (const [index, car] of cars.entries()) {
    const mesh = new Mesh(car.paint);
    car.shell.computeBoundingBox();
    const { max } = car.shell.boundingBox!;
    for (const sign of [-1, 1]) {
      for (const [x, y] of [[0, max.y - .03], [1.1, 2.2], [-1.1, 2.2], [0, 1.5]]) {
        const ray = new Raycaster(new Vector3(x, y, sign * (max.z + 2)), new Vector3(0, 0, -sign));
        assert(ray.intersectObject(mesh).some(hit => Math.abs(hit.distance - 2) < .001),
          JSON.stringify({ index, kind, sign, x, y }));
        checks++;
      }
    }
  }
}
console.log([...names].join('・') + 'の車両候補と妻面' + checks + '点を確認しました。');
