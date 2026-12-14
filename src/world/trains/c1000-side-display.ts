import * as THREE from 'three';
import type { V2 } from './common';

// 南海電鉄の1006号写真で配色を確認。斜めの写真からは寸法を取らない。
// https://www.nankai.co.jp/sites/default/files/2022-06/vehicle14_1000.jpg
// 南海1002号の海側・山側の真横写真では、車体約1130pxに対し外枠は各約22×12px、
// 中心間は約57px。車体長19.5mに合わせた近似で、実測値ではない。帯の境目を枠の中心に通す。
// https://railfile.jp/nankai/car/1992/03/1002.html
export const C1000_UPPER_BANDS: [V2, V2] = [[3.29, 3.50], [3.17, 3.26]];
export const C1000_SIGN = {
  center: .48,
  y: (C1000_UPPER_BANDS[0][0] + C1000_UPPER_BANDS[1][1]) / 2,
  frameWidth: .39, frameHeight: .21,
  width: .35, height: .17,
} as const;

// 前面の横長の表示用テクスチャを共用する。2～3文字は左右の余白だけを詰め、
// 字形を縦長にしない。長い行先は全幅を残す。共有テクスチャ自体のUVは変えない。
function compactPanel(span: number) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const uv = plane.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, .5 + (uv.getX(i) - .5) * span);
  return plane;
}
const two = compactPanel(.54), three = compactPanel(.69);
export function panelFor1000(text: string, full: THREE.PlaneGeometry) {
  return text.length <= 2 ? two : text.length === 3 ? three : full;
}
