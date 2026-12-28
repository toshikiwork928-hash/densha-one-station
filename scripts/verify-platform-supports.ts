// Compare clearance with the actual GLB vertex clouds and their transforms.
// Never use the production footprint calculation to construct the reference.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { platformClearance } from '../src/world/platform-clearance';
import { PLATFORM_TOP } from '../src/world/platform-level';
import type { BoardingSlab } from '../src/world/scenery-pilot-boarding';

export function verifyNorthSupports(ctx: GameContext, full: boolean) {
  if (!ctx.route.stations.some(s => s.name === 'なんば')) return;
  const decks: BoardingSlab[] = [], parts: THREE.InstancedMesh[] = [];
  const {scene} = ctx;
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (o instanceof THREE.Mesh && o.geometry instanceof THREE.BoxGeometry &&
      ['新今宮', 'なんば'].includes(o.userData.platformStation)) decks.push(o);
    if (o instanceof THREE.InstancedMesh && /^North_Shell_NM_(Post|Capital|Brace|Nose|West|East)$/.test(o.name)) parts.push(o);
  });
  const clearance = platformClearance(ctx);
  const terminal = decks.filter(o => o.userData.platformStation === 'なんば');
  assert.equal(terminal.length, 9);
  if (!full) {
    for (const slab of terminal) {
      // The simple station uses 0.5 m square columns and a rectangular end rail.
      assert.deepEqual(slab.userData.platformEnds, [1, -1]);
      const posts = clearance.obstacles(slab).filter(b =>
        Math.abs(b.x1 - b.x0 - .5) < .005 && Math.abs(b.z1 - b.z0 - .5) < .005);
      assert(posts.length >= 11, 'fallback roof posts missing');
    }
    return;
  }
  const byFloor = new Map<BoardingSlab, {feet: number; pass: number}>();
  const tips = new Set<BoardingSlab>();
  const instance = new THREE.Matrix4(), point = new THREE.Vector3();
  let capitals = 0, onPaving = 0, braces = 0;
  for (const mesh of parts) {
    const type = mesh.name.split('_NM_')[1];
    const tip = ['West', 'East', 'Nose'].includes(type);
    const pos = mesh.geometry.attributes.position;
    const limits = new THREE.Box3().setFromBufferAttribute(pos);
    const low = [new THREE.Box3(), new THREE.Box3()], rail = new THREE.Box3();
    for (let j = 0; j < pos.count; j++) {
      point.fromBufferAttribute(pos, j);
      if (tip) {
        if (point.y > PLATFORM_TOP + 1.02 && point.z > limits.max.z * .87) rail.expandByPoint(point);
      } else if (point.y - limits.min.y <= 2.05) {
        const other = type === 'Brace' && point.z > (limits.min.z + limits.max.z) / 2;
        low[other ? 1 : 0].expandByPoint(point);
      }
    }
    if (!tip) assert.equal(mesh.userData.platformObstacle, 'supports', type);
    if (type === 'Post') {
      assert(mesh.userData.boardingReference);
      const size = low[0].getSize(point);
      assert(Math.abs(size.x - .320) < .001 && Math.abs(size.z - .344) < .001);
    }
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, instance);
      instance.premultiply(mesh.matrixWorld);
      if (tip) {
        // Match the join and the high return rail to an actual paving edge.
        const join = new THREE.Vector3(0, PLATFORM_TOP, 0).applyMatrix4(instance);
        const slab = terminal.find(o => {
          const p = o.worldToLocal(point.copy(join)), {height, depth} = o.geometry.parameters;
          return Math.abs(p.x) < .01 && Math.abs(p.z - depth/2) < .01 && Math.abs(p.y - height/2) < .01;
        });
        assert(slab && !tips.has(slab), 'missing or duplicate taper');
        assert.deepEqual(slab.userData.platformEnds, [-1], 'no transverse rail across the pavement join');
        assert(rail.max.x - rail.min.x > 2.4 && rail.max.z - rail.min.z > .9, 'missing return rail');
        tips.add(slab);
        continue;
      }
      for (const foot of low) {
        if (foot.isEmpty()) continue;
        if (type === 'Capital') capitals++;
        let found = 0;
        for (const slab of decks) {
          const {width, depth, height} = slab.geometry.parameters;
          const tr = slab.matrixWorld.clone().invert().multiply(instance);
          const {min, max} = foot.clone().applyMatrix4(tr);
          if (min.x > width/2 || max.x < -width/2 || min.z > depth/2 || max.z < -depth/2) continue;
          assert(Math.abs(min.y - height/2) < .005, 'support foot floats above the deck');
          const at = clearance.obstacles(slab);
          assert(at.some(b => b.x0 <= min.x + .002 && b.x1 >= max.x - .002 &&
            b.z0 <= min.z + .002 && b.z1 >= max.z - .002 &&
            b.x1 - b.x0 < max.x - min.x + .01 && b.z1 - b.z0 < max.z - min.z + .3),
            type + ' missing or oversized footprint');
          const x = (min.x + max.x)/2, z = (min.z + max.z)/2;
          const path = (dx: number) => clearance.boardingSegment(slab,
            new THREE.Vector3(x + dx, height/2, z - 1), new THREE.Vector3(x + dx, height/2, z + 1), false);
          assert(!path(0), 'path through ' + type);
          if (type === 'Post') {
            const count = byFloor.get(slab) ?? {feet: 0, pass: 0};
            count.feet++;
            if (path(x > 0 ? -1 : 1)) count.pass++;
            byFloor.set(slab, count);
          } else if (type === 'Capital') onPaving++;
          else braces++;
          found++;
        }
        if (type !== 'Capital') assert.equal(found, 1, type + ' must meet a single slab');
      }
    }
  }
  assert.equal(tips.size, 9);
  assert.equal(capitals, 125);
  assert.equal(onPaving, 112);
  assert.equal(braces, 6);
  const rows = [...byFloor.values()];
  assert.deepEqual(rows.map(row => row.feet).sort(), [11, 11, 12]);
  assert(rows.every(row => row.pass >= 7), 'keep paths beside the posts open on all three slabs');
  console.log('supports', ctx.route.id, rows.map(r => r.pass + '/' + r.feet).join(' '),
    'capital', onPaving, capitals, 'brace', braces, 'tips', tips.size);
}
