// 9505号の写真。銀の外周から一段奥へ折れる上縁と、肩に沿う左右風防。
import type { V2 } from './common';

// 前面中央の立ち始めから上端へ。側面回り込みとの法線は既存シェルと共有する。
const SHOULDER: V2[] = [
  [1.378, 2.75], [1.376, 3.37], [1.361, 3.465], [1.326, 3.555],
  [1.252, 3.624], [1.144, 3.674], [.985, 3.711], [.755, 3.740], [.455, 3.756], [0, 3.764],
];

export function crown9000Inset(x: number, y: number) {
  const u = Math.abs(x);
  if(y<=3.37) return 1.376 + .002 * Math.max(0, Math.min(1, (3.37-y)/.62)) - u;
  let best = Infinity, across = 0;
  for (let i = 1; i < SHOULDER.length; i++) {
    const [a, b] = SHOULDER[i - 1], [c, d] = SHOULDER[i];
    const dx = c - a, dy = d - b;
    const t = Math.max(0, Math.min(1, ((u - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)));
    const dist = (u - a - t * dx) ** 2 + (y - b - t * dy) ** 2;
    if (dist < best) { best = dist; across = dy * (a - u) + dx * (y - b); }
  }
  return Math.sign(across) * Math.sqrt(best);
}

/** Inset variants retain the same distinctly round outside-upper corner. */
export function cabWindow9000(side: number, inset = 0): V2[] {
  const a = .495 + inset, b = 1.302 - inset, bottom = 2.063 + inset, top = 3.552 - inset;
  const v: V2[] = [];
  const p = (x: number, y: number) => v.push([side * x, y]);
  const q = (x: number, y: number, u: number, w: number) => {
    const [l, h] = v[v.length - 1], j = l * side;
    for (let k = 1; k <= 7; k++) {
      const t = k / 7, s = 1 - t;
      p(s * s * j + 2 * s * t * x + t * t * u, s * s * h + 2 * s * t * y + t * t * w);
    }
  };
  const out = Math.max(.066, .147 - inset), r = Math.max(.025, .070 - inset);
  p(a + r, top); p(b - out, top - .065);
  q(b - .015, top - .090, b, top - .065 - out);
  p(b, bottom + r); q(b, bottom, b - r, bottom);
  p(a + r, bottom); q(a, bottom, a, bottom + r);
  p(a, top - r); q(a, top, a + r, top);
  return v;
}
const windowOutline = cabWindow9000(1, .026);
export function glass9000Inset(x: number, y: number) {
  const u = Math.abs(x);
  if (u < .521 || u > 1.276 || y < 2.089 || y > 3.526) return 0;
  let distance = Infinity, inside = false;
  for (let i = 0; i < windowOutline.length; i++) {
    const [a, b] = windowOutline[i], [c, d] = windowOutline[(i + 1) % windowOutline.length];
    const dx = c - a, dy = d - b, n = dx * dx + dy * dy;
    if (n <= 1e-12) continue;
    const t = Math.max(0, Math.min(1, ((u - a) * dx + (y - b) * dy) / n));
    distance = Math.min(distance, (u - a - t * dx) ** 2 + (y - b - t * dy) ** 2);
    if ((b > y) !== (d > y) && u < a + (y - b) * dx / dy) inside = !inside;
  }
  return inside ? Math.sqrt(distance) : 0;
}
