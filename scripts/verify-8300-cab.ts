// npx esbuild scripts/verify-8300-cab.ts --bundle --platform=node --outfile=/tmp/c8300.cjs && node /tmp/c8300.cjs
import assert from 'node:assert/strict';
import { Vector3, type BufferGeometry } from 'three';
import { buildCommuterCar, HW } from '../src/world/trains/commuter';
import { FRONT_BLUE_8300, FRONT_ORANGE_8300 } from '../src/world/trains/c8300-cab';

const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-5, `${a} != ${b}`);
const vertices = (g: BufferGeometry) => {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
};
const eqPos = (a: Vector3, b: Vector3) => a.distanceToSquared(b) < 1e-10;
const reflected = (p: Vector3) => new Vector3(-p.x, p.y, p.z);

for (const length of [19.5, 20]) {
  const z = -length / 2;
  const car = buildCommuterCar('new', 'head', length, false, []);
  const face = vertices(car.face!), shell = vertices(car.shell);
  // 屋根肩を丸めても、前面と側面の境界には隙間を作らない。テクスチャ中央 = X=0。
  for (const p of shell.filter(v => Math.abs(v.z - z) < 1e-5)) {
    assert(face.some(f => eqPos(f, p)) && face.some(f => eqPos(f, reflected(p))));
  }
  for (const [i, v] of face.entries()) near(car.face!.getAttribute('uv').getX(i), (HW - v.x) / (2 * HW));

  // 種別・行先は前から見て左・右、正面中央から等距離。屋根と貫通扉に掛からない。
  const type = vertices(car.led!), dest = vertices(car.led2!);
  for (const p of type) {
    assert(dest.some(q => eqPos(q, reflected(p))));
    assert(.47 < p.x && p.x < 1.12 && 3.16 < p.y && p.y < 3.43 && p.z < z);
  }
  const lamps = vertices(car.head!), tails = vertices(car.tail!);
  assert(car.glows.length === 2 && eqPos(car.glows[0], reflected(car.glows[1])));
  for (const point of lamps) {
    assert(lamps.some(q => eqPos(q, reflected(point))) && point.z < z);
    assert(point.y > 3.43 && point.y < 3.68 && Math.abs(point.x) < .35
      || point.y < FRONT_ORANGE_8300[0] && point.y > 1.18 && Math.abs(point.x) > .58);
  }
  for (const p of tails) {
    assert(p.y < FRONT_ORANGE_8300[0] && p.y < FRONT_BLUE_8300[0]);
    assert(lamps.some(q => Math.abs(p.x - q.x) < 1e-5 && Math.abs(p.y - q.y) < 1e-5 && p.z < q.z));
  }
  // 連結面の手前まで。中央の扉枠は左右対称で、表示器の内側。
  const paint = vertices(car.paint);
  assert(paint.every(p => p.z >= z - .25));
  const frame = paint.filter(p => p.z < z - .05 && p.y > 1.25 && p.y < 3.36 && Math.abs(p.x) < .47);
  assert(frame.length > 12 && frame.every(p => frame.some(q => eqPos(q, reflected(p)))));
}
const mid = buildCommuterCar('new', 'mid', 19.5, false, []);
assert(!mid.face && !mid.led && !mid.head && !mid.tail);
console.log('8300系：前面の継ぎ目・貫通扉・種別と行先・標識灯と尾灯・連結面を確認しました。');
