import type { GeoBatch } from '../batch';
import type { CarKind } from './common';

// RailFile「南海9000系」クハ9509/9510・モハ9009/9010の両側面から推定。
// https://railfile.jp/nankai/car/2021/05/9009.html
// 車体中心からの距離（車体長比）。先頭車の運転台はローカル -Z 側。
// パンタ車は両端の冷房装置をパンタ台の外に置く。台座との隙間を確保するため
// 写真より少しだけ車端寄りに配置。模型上の近似で、実測寸法ではない。
const centers: Record<CarKind, readonly number[]> = {
  head: [-.370, -.170, .061, .292],
  mid:  [-.281, -.049, .181, .413],
  pan:  [-.436, -.049, .181, .436],
};

type Point = [number, number, number];

export function add9000Coolers(b: GeoBatch, kind: CarKind, length: number, roof: number) {
  const quad = (p: Point, q: Point, r: Point, s: Point, color: number) =>
    b.addTris('paint', [...p, ...q, ...r, ...p, ...r, ...s], color);

  for (const offset of centers[kind]) {
    const z = offset * length;
    // 前後の傾斜と天板の肩を別々に成形。下面は屋根の曲面に埋める。
    const ring = (h: number, w: number, l: number): Point[] =>
      [[w, roof + h, z + l], [w, roof + h, z - l], [-w, roof + h, z - l], [-w, roof + h, z + l]];
    const base = ring(-.036, .76, 1.00), lip = ring(.021, .76, 1.00);
    const shoulder = ring(.308, .76, .920), top = ring(.348, .711, .882);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(base[i], base[j], lip[j], lip[i], 0x62666b);
      quad(lip[i], lip[j], shoulder[j], shoulder[i], 0xc5c6c8);
      quad(shoulder[i], shoulder[j], top[j], top[i], 0xd5d6d7);
    }
    quad(top[0], top[1], top[2], top[3], 0xbdbfc2);

    // 通風口は両側面の同じ端。パンタ車の -Z 側の端の1基のみ向きが逆。
    const dir = kind === 'head' || (kind === 'pan' && offset < -.4) ? -1 : 1;
    for (const side of [-1, 1]) {
      const panel = (dz: number, h: number, w: number, height: number, depth: number, color: number) => {
        const x = side * (.76 + depth), y = roof + h, center = z + dir * dz;
        const l = center + side * w / 2, r = center - side * w / 2;
        quad([x, y, l], [x, y, r], [x, y + height, r], [x, y + height, l], color);
      };
      panel(.441, .030, .680, .249, .003, 0x818589);
      panel(.441, .044, .642, .218, .006, 0x272c30);
      for (const dx of [-.212, 0, .212]) panel(.441 + dx, .044, .016, .218, .010, 0x61676a);
      panel(-.655, .035, .148, .132, .003, 0x51555a);
      panel(-.655, .054, .114, .092, .006, 0x939799);
    }
  }
}
