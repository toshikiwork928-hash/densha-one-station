// A single, subtle, mipmapped terrain finish. World-space coordinates keep it
// continuous at terrain tile boundaries and when the track bends.
import * as THREE from 'three';

const SIZE = 128;
let finish: THREE.DataTexture | undefined;

function noise(x: number, y: number, cells: number, salt: number): number {
  const u = x * cells / SIZE, v = y * cells / SIZE;
  const a = Math.floor(u), b = Math.floor(v);
  const smooth = (n: number) => n * n * (3 - 2 * n);
  const sx = smooth(u - a), sy = smooth(v - b);
  const hash = (i: number, j: number) => {
    let n = Math.imul(i % cells + 89, 0x9e3779b1) ^ Math.imul(j % cells + salt, 0x85ebca77);
    n = Math.imul(n ^ (n >>> 16), 0xc2b2ae3d);
    return ((n ^ (n >>> 13)) >>> 0) / 0x100000000;
  };
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(a, b), hash(a + 1, b), sx),
    THREE.MathUtils.lerp(hash(a, b + 1), hash(a + 1, b + 1), sx), sy,
  );
}

export function groundFinish(): THREE.DataTexture {
  if (finish) return finish;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4;
    const broad = noise(x, y, 5, 151) - .5;
    const grit = noise(x, y, 23, 241) - .5;
    const dust = noise(x, y, 61, 137) - .5;
    const tone = 237 + 24 * broad + 13 * grit + 6 * dust;
    data[i] = tone + 4 * broad; data[i + 1] = tone; data[i + 2] = tone - 6 * broad;
    data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE);
  t.name = 'terrain-ground-finish';
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return finish = t;
}

export function applyGroundUv(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / 43;
    uv[i * 2 + 1] = p.getZ(i) / 43;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
