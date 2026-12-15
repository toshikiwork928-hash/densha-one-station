// 描画専用。線路中心を密に記録した支線では、隣り合う測点を独立した分岐器とみなして
// 余弦補間すると測点のたびに接線が本線と平行に戻り、枕木が櫛のように振れる。
import * as THREE from 'three';
import type { Track, TrackPoint } from '../route/track';
import type { TrackLine } from '../route/service';

/** 支線の実距離・接線をバラスト、レール、枕木で共有する。運転用の距離標・配線は変えない。 */
export function surveyedBranch(track: Track, line: TrackLine) {
  const { from, to } = line;
  const n = Math.ceil(to - from), step = (to - from) / n;
  // 1m の断面で 2m 刻みの測点と中間点を拾う。端点は固定し、0.1m 丸めに起因する微振動を落とす。
  let points = Array.from({ length: n + 1 }, (_, i) => {
    const s = from + step * i;
    return track.at(s, line.lat(s), 0);
  });
  for (let k = 0; k < 5; k++) points = points.map((p, i) => !i || i === n ? p :
    p.clone().multiplyScalar(.5).addScaledVector(points[i - 1], .25).addScaledVector(points[i + 1], .25));
  const distance = [0], normals: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    if (i) distance.push(distance[i - 1] + points[i].distanceTo(points[i - 1]));
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)];
    normals.push(new THREE.Vector3(a.z - b.z, 0, b.x - a.x).normalize());
  }
  function trackAt(s: number): TrackPoint {
    const u = Math.max(0, Math.min(n, (s - from) / step)), i = Math.min(n - 1, Math.floor(u));
    const p = points[i].clone().lerp(points[i + 1], u - i);
    const right = normals[i].clone().lerp(normals[i + 1], u - i).normalize();
    return { x: p.x, y: p.y, z: p.z, rx: right.x, rz: right.z, phi: Math.atan2(right.z, right.x) };
  }
  // 距離標 s ではなく支線の弧長で割り付ける。200m の描画チャンク境界で間隔をリセットしない。
  const count = Math.round(distance[n] / .65), ties: number[] = [];
  for (let i = 0, j = 1; i < count; i++) {
    const d = (i + .5) * distance[n] / count;
    while (j < n && distance[j] < d) j++;
    ties.push(from + (j - 1 + (d - distance[j - 1]) / (distance[j] - distance[j - 1])) * step);
  }
  // 本線に斜交する支線では、同じ距離標の横位置だけでは分岐する2線の間隔を過大評価する。
  // 隣の線上からこの線の折れ線へ垂線を下ろし、支線自身の実際の間隔を求める。
  function separation(s: number, p: TrackPoint) {
    const start = Math.floor((s - from) / step);
    let squared = Infinity;
    // 加太線の2線の距離標上の横位置差は最大4m。垂足の候補だけを見る。
    for (let j = Math.max(0, start - 6); j < Math.min(n, start + 7); j++) {
      const a = points[j], b = points[j + 1], dx = b.x - a.x, dz = b.z - a.z;
      const x = p.x - a.x, z = p.z - a.z;
      const u = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz)));
      squared = Math.min(squared, (x - u * dx) ** 2 + (z - u * dz) ** 2);
    }
    return Math.sqrt(squared);
  }
  return { trackAt, ties, separation };
}
