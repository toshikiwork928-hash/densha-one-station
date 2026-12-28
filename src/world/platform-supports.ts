import * as THREE from 'three';

/**
 * Opt in the structural shell, once per batch. Its lowest face must be the
 * foot on the platform, with local +Y up. No separate world position list:
 * the installed instances supply the placement, grade and scale.
 */
export function registerPlatformSupports(mesh: THREE.InstancedMesh) {
  mesh.userData.platformObstacle = 'supports';
}

export const WALK_HEIGHT = 2.05;
const cache = new WeakMap<THREE.BufferGeometry, Map<number, THREE.Box3[]>>();

/** Cut the triangles before taking bounds. In particular a crossbeam above
 * people's heads must not join two distinct legs into a wall. */
export function supportBounds(g: THREE.BufferGeometry, scaleY = 1): readonly THREE.Box3[] {
  // All columns in either quality currently have unit height scale.
  // Account for future scaled copies without cutting the same GLB each time.
  const height = WALK_HEIGHT / (Math.abs(1 - scaleY) < 1e-6 ? 1 : scaleY);
  let heights = cache.get(g);
  if (!heights) cache.set(g, heights = new Map());
  const previous = heights.get(height);
  if (previous) return previous;
  if (!g.boundingBox) g.computeBoundingBox();
  const top = g.boundingBox!.min.y + height;
  const position = g.attributes.position, index = g.index;
  const parts: THREE.Box3[] = [];
  const triangle = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cut = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    for (let j = 0; j < 3; j++) triangle[j].fromBufferAttribute(position, index ? index.getX(i + j) : i + j);
    box.makeEmpty();
    for (let j = 0; j < 3; j++) {
      const a = triangle[j], b = triangle[(j + 1) % 3];
      if (a.y <= top) box.expandByPoint(a);
      if ((a.y <= top) !== (b.y <= top)) box.expandByPoint(cut.lerpVectors(a, b, (top - a.y) / (b.y - a.y)));
    }
    if (box.isEmpty()) continue;
    // Overlapping projections of the shoe, upright and guard form one
    // footprint. Gaps between independent feet stay open on the same mesh.
    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j];
      if (box.min.x > p.max.x || box.max.x < p.min.x || box.min.z > p.max.z || box.max.z < p.min.z) continue;
      box.union(p);
      parts.splice(j, 1);
    }
    parts.push(box.clone());
  }
  heights.set(height, parts);
  return parts;
}
