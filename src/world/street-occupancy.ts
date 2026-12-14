import type { Box3 } from 'three';

/** Same greedy rejection and acceptance order as testing every previous box.
 * Cells are a conservative XZ filter; the exact test still includes height. */
export function streetOccupancy(cellSize = 100): (bounds: Box3) => boolean {
  const occupied = new Map<string, Box3[]>();
  return bounds => {
    const minX = Math.floor(bounds.min.x / cellSize), maxX = Math.floor(bounds.max.x / cellSize);
    const minZ = Math.floor(bounds.min.z / cellSize), maxZ = Math.floor(bounds.max.z / cellSize);
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      if (occupied.get(x + ':' + z)?.some(box => box.intersectsBox(bounds))) return false;
    }
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      const key = x + ':' + z, boxes = occupied.get(key);
      if (boxes) boxes.push(bounds); else occupied.set(key, [bounds]);
    }
    return true;
  };
}
