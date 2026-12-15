import type { Grade } from './viaduct-graph';
import type { Street } from './street-network';

export type Landing = Grade & { w: number };
type Land = (s: number, l: number, w: number) => boolean;

/** 宙に向かう行き止まりを延ばさない。低い端と、直進方向に続く実在の地上道路だけを
 * 対象にする。高い端・地下道・歩道・並走車線・複数候補がある場合は接続しない。 */
export function bridgeLanding(a: Grade, p: Grade, width: number, streets: readonly Street[], allowed: Land): Landing | undefined {
  const dx = p.s - a.s, dy = p.l - a.l, length = Math.hypot(dx, dy);
  if (p.h > .29 || !length || width < 4.5) return;
  const nx = dx / length, ny = dy / length;
  const choices: { landing: Landing; score: number }[] = [];
  for (const street of streets) {
    const { pc, cls, w } = street;
    if (cls === 4 || w < width * .54 || w > width * 1.65) continue;
    for (let j = 2; j < pc.length; j += 2) {
      const s = pc[j - 2], l = pc[j - 1], x = pc[j] - s, y = pc[j + 1] - l;
      if (p.s + 16 < Math.min(s, s + x) || p.s - 16 > Math.max(s, s + x) ||
          p.l + 16 < Math.min(l, l + y) || p.l - 16 > Math.max(l, l + y)) continue;
      const d = Math.hypot(x, y), dot = x * nx + y * ny;
      if (d < .08 || Math.abs(dot) < .94 * d) continue;
      const u = Math.max(0, Math.min(1, ((p.s - s) * x + (p.l - l) * y) / (d * d)));
      const as = s + x * u - p.s, al = l + y * u - p.l, d0 = as * nx + al * ny;
      const side = Math.abs(as * ny - al * nx);
      if (d0 < -.5 || d0 > 12 || side > Math.min(2.4, w * .35)) continue;
      let along = Math.abs(dot) * (dot > 0 ? 1 - u : u);
      for (let k = j + Math.sign(dot) * 2; along < 6 && k >= 2 && k < pc.length; k += Math.sign(dot) * 2) {
        const vx = pc[k] - pc[k - 2], vy = pc[k + 1] - pc[k - 1], vt = vx * nx + vy * ny;
        if (vt * Math.sign(dot) < .75 * Math.hypot(vx, vy)) break;
        along += Math.abs(vt);
      }
      if (along < 5.8) continue;
      const lengthToJoin = Math.hypot(as, al);
      // すでに連続する区間は重ねない。極短い補いは、横に折れる隙間を塞がない。
      if (lengthToJoin < .15 || d0 < side * 2.1) continue;
      let ok = true;
      for (let k = 0, n = Math.ceil(lengthToJoin); k <= n; k++) {
        const t = k / n;
        if (!allowed(p.s + as * t, p.l + al * t, Math.max(w, width))) { ok = false; break; }
      }
      if (ok) choices.push({ landing: { s: s + x * u, l: l + y * u, h: .03 + (3 - cls) * .012, w }, score: d0 + side * 2 });
    }
  }
  choices.sort((a, b) => a.score - b.score);
  const best = choices[0];
  // 同じ道を分割した隣の線分は二重候補に数えない。
  if (best && !choices.some(q => q.score - best.score < 1.2 &&
      Math.hypot(q.landing.s - best.landing.s, q.landing.l - best.landing.l) > 1.2)) return best.landing;
}
