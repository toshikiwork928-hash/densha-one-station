import * as THREE from 'three';
import { GeoBatch, M, P, basePart } from '../batch';
import { adder, capGeo, faceSheet, Y0, type V2 } from './common';

// 南海電鉄の外観図 https://www.nankai.co.jp/library/company/news/pdf/150325.pdf
// 8301号の正面写真 https://railf.jp/news/2024/12/22/185400.html
// 実測寸法ではなく、ゲームの車体幅に合わせた比率。正面から見て左が +X。
export const SECTION_8300_CAB: V2[] = [
  [1.39, Y0], [1.45, 1.5], [1.45, 3.33], [1.44, 3.43], [1.419, 3.51], [1.38, 3.577],
  [1.32, 3.626], [1.236, 3.67], [1.15, 3.705], [.94, 3.757], [.7, 3.8], [.4, 3.827], [0, 3.84],
];
export const BLUE_8300 = '#2f3fa8', ORANGE_8300 = '#f0961c';
export const FRONT_BLUE_8300: V2 = [1.74, 2.16], FRONT_ORANGE_8300: V2 = [1.595, 1.70];
export const DISPLAY_8300 = { x: .805, y: 3.295, w: .51, h: .174 };
const HEAD = { x: .197, y: 3.555 }, MARKER = { x: .845, y: 1.345 };

/** 隅の丸みを大きくしつつ屋根は浅く落とす。端面は外板の最前列をそのまま使う。 */
export function face8300Geo(shell: THREE.BufferGeometry, halfCount: number, top: number, hw: number) {
  const v = shell.getAttribute('position');
  const rim: V2[] = Array.from({ length: halfCount }, (_, i) => [v.getX(i), v.getY(i)]);
  return capGeo(rim, { z: v.getZ(0), inset: 0 }, top, hw, -1);
}

export function paint8300Cab(hw: number, top: number) {
  const s = faceSheet(hw, top);
  s.base('#dedfdd', .4, .35);
  // 帯は側面から貫通扉まで同じ高さで連続。標識灯は橙帯より下、車番は青帯の中。
  s.rect(-hw, hw, ...FRONT_BLUE_8300, BLUE_8300, .35, .1);
  s.rect(-hw, hw, ...FRONT_ORANGE_8300, ORANGE_8300, .35, .1);
  // 正面左の社名は側面と同じ文字を小さく描き、シンボルは二色で略記する。
  s.poly([[1.015, 2.07], [.875, 1.914], [.834, 1.914], [.93, 2.07]], '#fa8456');
  s.poly([[.862, 2.07], [.767, 1.914], [.734, 1.914], [.792, 2.07]], '#edf2f7');
  s.text('NANKAI', .866, 1.862, .061, '#f4f5f6', 500);
  s.text('8360', -.81, 1.96, .175, '#fafbf6', 600);
  s.rect(-hw, hw, Y0, 1.095, '#a8abad', .4, .42);
  s.rect(-.46, .46, 3.289, 3.684, '#11181b', .25, .18, .04);

  for (const side of [-1, 1]) {
    const x = (u: number) => side * u;
    const box = (u: number, w: number, y: number, h: number, col: string, r = 0) =>
      s.rect(x(u - w / 2), x(u + w / 2), y - h / 2, y + h / 2, col, .34, .13, r);
    // 屋根肩に沿わせた黒い面。上辺の内側を中央の灯具箱へつなぐ。
    s.poly([[x(.442), 2.16], [x(1.14), 2.16], [x(1.14), 3.344], [x(1.132), 3.39],
      [x(1.108), 3.435], [x(1.06), 3.47], [x(1.0), 3.485], [x(.46), 3.51], [x(.442), 3.56]],
      '#1c252b', .25, .18);
    box(DISPLAY_8300.x, .572, DISPLAY_8300.y, .218, '#11161a', .018);
    box(HEAD.x, .283, HEAD.y, .149, '#586165', .024);
    box(HEAD.x, .269, HEAD.y, .132, '#272f36', .02);
    box(.805, .587, 2.753, .804, '#0d1518', .036);
    s.cabGlass(x(.532), x(1.078), 2.372, 3.134, '', .023, ['#4c6063', '#222e34']);
    box(.805, .534, 2.41, .061, '#233136', .009);
    box(.809, .232, 2.288, .017, '#acb3b5');
    box(MARKER.x, .437, MARKER.y, .173, '#989fa0', .022);
    box(MARKER.x, .404, MARKER.y, .148, '#212930', .017);
    box(MARKER.x, .34, MARKER.y, .098, '#393f43', .014);
    box(.355, .012, 2.24, 2.022, '#626a6d');
  }
  // 貫通扉の窓は左右の前面窓よりわずかに低い。運転台は客室の照明で白くしない。
  s.rect(-.36, .36, 3.253, 3.269, '#777e80', .5, .3);
  s.rect(-.29, .29, 2.212, 3.084, '#22292b', .33, .18, .045);
  s.cabGlass(-.267, .267, 2.235, 3.061, '', .03, ['#43545b', '#273136']);
  s.rect(-.325, -.271, 1.762, 1.946, '#242d53', .37, .35, .016);
  s.rect(-.313, -.283, 1.78, 1.93, '#78808e', .3, .5, .012);
  s.emit(-hw, hw, Y0, top, '#000');
  return s.textures();
}

function gangwayRim() {
  const frame = new THREE.Shape(), hole = new THREE.Path();
  for (const [path, hw, hh, r] of [[frame, .457, 1.086, .088], [hole, .381, 1.016, .047]] as const) {
    path.moveTo(-hw + r, -hh); path.lineTo(hw - r, -hh); path.quadraticCurveTo(hw, -hh, hw, -hh + r);
    path.lineTo(hw, hh - r); path.quadraticCurveTo(hw, hh, hw - r, hh);
    path.lineTo(-hw + r, hh); path.quadraticCurveTo(-hw, hh, -hw, hh - r);
    path.lineTo(-hw, -hh + r); path.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  }
  frame.holes.push(hole);
  return basePart(new THREE.ExtrudeGeometry(frame, { depth: .066, bevelEnabled: false, curveSegments: 3 }));
}
const frame8300 = gangwayRim();

export function add8300Cab(b: GeoBatch, lit: GeoBatch, tail: GeoBatch, glows: THREE.Vector3[], zf: number) {
  const add = adder(b);
  b.add('paint', frame8300, M(0, 2.255, zf - .056), 0x62676a);
  b.add('paint', frame8300, M(0, 2.255, zf - .086, 0, .968, .986, .6), 0xb2b8ba);
  add(0, 1.17, zf - .098, .914, .049, .223, 0x8b9197);
  add(0, 1.128, zf - .079, .734, .036, .164, 0x606468);
  for (const side of [-1, 1]) {
    const x = side * HEAD.x;
    // 灯具の中のLED。行先表示、標識灯の点灯・消灯は既存の編成制御に任せる。
    for (let i = -1; i <= 1; i++) for (const dy of [-.024, .024]) {
      lit.add('l', P.plane, M(x + i * .068, HEAD.y + dy, zf - .009, Math.PI, .061, .041, 1), 0xffffff);
    }
    glows.push(new THREE.Vector3(x, HEAD.y, zf - .11));
    for (let i = -3; i <= 3; i++) {
      const p = side * MARKER.x + i * .043;
      lit.add('l', P.plane, M(p, MARKER.y, zf - .008, Math.PI, .037, .061, 1), 0xffb040);
      tail.add('l', P.plane, M(p, MARKER.y, zf - .014, Math.PI, .037, .061, 1), 0xffffff);
    }
    // 支点と払拭部を分け、ワイパーを左右の窓枠の内側に収める。
    add(side * .954, 2.24, zf - .017, .059, .048, .034, 0x383d3f);
    add(side * .825, 2.427, zf - .029, .014, .461, .015, 0x14181b, 0, 0, side * .602);
    add(side * .690, 2.632, zf - .042, .022, .514, .015, 0x14181b, 0, 0, side * .357);
    add(side * .585, 1.157, zf - .043, .229, .021, .105, 0x8b9091);
    for (const y of [1.39, 2.105, 3.145]) add(side * .413, y, zf - .088, .034, .065, .015, 0x70777a);
  }
  // 連結器の先端は車体端から25cmの連結面を越えない。
  add(0, .563, zf + .302, 1.19, .339, .094, 0x282f35);
  add(0, .815, zf - .197, .347, .253, .073, 0x54595c);
  add(.064, .84, zf - .236, .132, .111, .021, 0x22272b);
  add(0, .611, zf - .09, .38, .114, .223, 0x4a5055);
}
