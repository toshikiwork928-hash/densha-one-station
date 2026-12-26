// esbuild scripts/verify-house-parcels.ts --bundle --platform=node --format=esm --loader:.css=empty --outfile=/tmp/lots.mjs && node /tmp/lots.mjs
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene } from 'three';
import { EventBus } from '../src/core/events';
import { registerForest, finishForest } from '../src/world/field/vegetation';
import type { GameContext } from '../src/core/context';
import { ChunkedBatch } from '../src/world/batch';
import { buildParcels } from '../src/world/house-parcels';

// 直線区間でワールド座標を s,lat に戻し、バッチ後の形状を検査する。
const projection = (scale: number, id = 'sakuragaoka') => ({ route: { id, stations: [] }, track: {
  at: (s: number, l: number) => ({ x: l, z: -s * scale }),
  trackAt: (s: number) => ({ x: 0, z: -s * scale, rx: 1, rz: 0 }),
} }) as unknown as GameContext;
const home = (s: number, l: number, degrees = 0, type = 'h') => [s, l, 8, 8, degrees, 2, type.charCodeAt(0)];
const road = (pc: number[], cls = 3) => ({ pc, w: 5, cls, first: 5, last: 5 });
const rail = (_: number, l: number) => l < 2 ? -5.2 : 9.2;
const flat = () => 0;
function render(homes: number[][], lanes: ReturnType<typeof road>[], clear: Parameters<typeof buildParcels>[4] = () => true, scale = 1) {
  const chunks = new ChunkedBatch(300, new Set(), true);
  const stats = buildParcels(projection(scale), chunks, homes, lanes, clear, flat, rail);
  const groups = chunks.build({ body: new MeshLambertMaterial() }, new Group());
  const vertices: { s: number; l: number; y: number; }[] = [];
  let bytes = 0;
  for (const g of groups) {
    assert.equal(g.children.length, 1); // 住宅の既存バッチに積み、宅地ごとにメッシュを追加しない
    const mesh = g.children[0] as Mesh;
    assert.equal(mesh.name, 'body');
    const p = mesh.geometry.attributes.position;
    for (const a of Object.values(mesh.geometry.attributes)) bytes += a.array.byteLength;
    for (let i = 0; i < p.count; i++) {
      const s = -p.getZ(i), l = p.getX(i), y = p.getY(i);
      assert.ok([s, l, y].every(Number.isFinite));
      vertices.push({ s, l, y });
      if (i % 3 !== 2) continue;
      const [a, b, c] = vertices.slice(-3);
      if ([a, b, c].every(v => v.y > 0 && v.y < .1)) {
        assert((b.l - a.l) * (c.s - a.s) - (b.s - a.s) * (c.l - a.l) > 0, 'parcel surface must face up');
      }
    }
  }
  assert.equal(bytes, vertices.length * 21, 'mobile vertex budget (position, compact normal and color)');
  assert.equal(vertices.length, stats.triangles * 3);
  return { stats, vertices, bytes, count: groups.length };
}

const lane = road([80, 15, 120, 15]);
const segmented = road(Array.from({ length: 21 }, (_, i) => [80 + 2 * i, 15]).flat());
const a = render([home(100, 24)], [lane]);
assert.deepEqual(a, render([home(100, 24)], [segmented]), 'subdividing a straight road cannot remove the gate');
assert.equal(a.stats.paths, 1);
assert.equal(a.stats.walls, 1);
assert(a.vertices.every(p => p.l > 17.5), 'driveway or hedge on asphalt');
assert(a.vertices.some(p => p.y > .04 && p.y < .05 && p.l < 17.6), 'no driveway at street edge');
assert.equal(render([home(100, 24)], [road(lane.pc, 0)]).stats.paths, 0, 'no driveways to crossing panels');
assert.equal(render([home(100, 24)], [road([20, 15, 65, 15])]).stats.paths, 0, 'no phantom road extension');
assert.equal(render([home(100, 24)], [lane], (_, l, _ds, dl) => l - dl > 18).stats.lots, 0, 'full parcel must clear reserved land');
assert.equal(render([home(100, 24, 0, 'p')], [lane]).stats.lots, 0);
assert.equal(render([], [lane]).stats.lots, 0);

for (const side of [-1, 1]) {
  const homes = [home(100, 2 + side * 13), home(114, 2 + side * 13)];
  const result = render(homes, []);
  assert.equal(result.stats.lots, 2);
  for (let i = 0; i < result.vertices.length; i += 3) {
    const tri = result.vertices.slice(i, i + 3);
    assert(tri.every(p => (p.l - 2) * side >= 7.19), 'railway right of way');
    assert(tri.every(p => p.s < 107) || tri.every(p => p.s > 107), 'overlapping neighboring lots');
  }
}
// 斜向かいの公共施設には敷地を描かないが、住宅の敷地や塀はその外壁手前で止める。
const corner = render([home(100, 24), home(111, 24, 45, 'p')], [lane]);
assert.equal(corner.stats.lots, 1);
assert(corner.vertices.every(p => p.s < 111 - 4 * Math.SQRT2));

// 内カーブで中心間の距離が詰まり、世界座標に直すと塀と外壁が重なる場合。
const across = [road([90, 10, 90, 50])];
assert.equal(render([home(100, 30)], across).stats.walls, 1);
assert.equal(render([home(100, 30)], across, () => true, .55).stats.walls, 0);

const dense = Array.from({ length: 72 }, (_, i) => home(8 + i * 13, 24, i % 3 * 5));
const block = render(dense, [road([0, 15, 950, 15])]);
assert.equal(block.stats.lots, dense.length);
assert(block.stats.paths > 60 && block.stats.walls > 45);
assert.equal(block.count, 4);
assert(block.stats.triangles <= dense.length * 20);
console.log('Parcels: dense 936m fixture, compact mobile geometry', block.stats, block.bytes, 'bytes');


// Also check the main-line material path, where turf gets a second material
// and hedges use the existing twelve-per-300 m allowance.
const rich = new ChunkedBatch(300, new Set(), true);
// The parcel test checks the instance transforms. The full GLB and road
// rejection are checked separately by tools/vegetation/lod.ts.
const ctx = projection(1, 'shiokaze');
const scene = new Scene();
Object.assign(ctx, {scene, camera: new PerspectiveCamera(), events: new EventBus()});
registerForest(scene, new Map([['Shell_Bush',new Mesh(new BoxGeometry())]]), true);
const enhanced = buildParcels(ctx, rich, dense, [road([0, 15, 950, 15])], () => true, flat, rail);
const blocks = rich.build({body:new MeshLambertMaterial(), 'grass-look':new MeshLambertMaterial()},new Group());
assert.equal(enhanced.lots,block.stats.lots);
assert.equal(enhanced.paths,block.stats.paths);
assert.equal(enhanced.walls,block.stats.walls);
assert.equal(blocks.length,block.count);
assert(blocks.every(g=>g.children.length<=2));
assert.equal(blocks.flatMap(g=>g.children).reduce((n,m)=>n+(m as Mesh).geometry.attributes.position.count,0),enhanced.triangles*3);
assert.equal(enhanced.triangles,block.stats.triangles);
finishForest(ctx);
let bushes = 0;
const pose = new Matrix4();
for (const child of scene.children) {
  assert(child instanceof InstancedMesh && child.name === 'Canopy_Bush');
  bushes += child.count;
  for(let i=0;i<child.count;i++){
    child.getMatrixAt(i,pose);
    assert(pose.elements.every(Number.isFinite));
    assert(pose.elements[12]-.35>17.5, 'leaf edge on road');
  }
}
assert(bushes>0 && bushes<=blocks.length*12*14);
console.log('Clipped hedge plants',bushes);
console.log('Main-line parcel buffers and hedge budget',enhanced);
