// 駐車・踏切待ちの車。+Zが前、タイヤの接地点を原点にする。
// 車ごとのメッシュやマテリアルは増やさず、沿線の既存チャンクへ頂点色で焼き込む。
import * as THREE from 'three';
import { type BasePart, basePart, type GeoBatch, M, P } from './batch';

const rubber = 0x222529, rim = 0xaab0b2;
const temp = new THREE.Matrix4(), pose = new THREE.Matrix4();

// 底面は描かない。下端、肩、上端の断面を結ぶ。前後の窓で傾きを変える。
type Level = [y: number, halfWidth: number, tail: number, nose: number];
function shell(a: Level, b: Level, cap: boolean) {
  const ring = ([y, w, z0, z1]: Level) => [[-w,y,z1],[w,y,z1],[w,y,z0],[-w,y,z0]];
  const p = ring(a), q = ring(b), pos: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    pos.push(...p[i], ...p[j], ...q[j], ...q[j], ...q[i], ...p[i]);
  }
  if (cap) pos.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[3], ...q[0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return basePart(geo);
}
const lower = shell([.19,.78,-1.98,1.95],[.72,.84,-2.04,2.04],false);
const shoulder = shell([.72,.84,-2.04,2.04],[.88,.79,-1.94,1.91],true);
const styles = [
  { glass: shell([.878,.775,-1.65,1.34],[1.43,.65,-1.17,.67],false), h:1.43, z:-.25, d:1.84 },
  { glass: shell([.878,.775,-1.90,1.46],[1.66,.70,-1.77,1.0],false), h:1.66, z:-.385, d:2.77 },
  { glass: shell([.878,.775,-1.83,1.44],[1.52,.67,-1.54,.77],false), h:1.52, z:-.385, d:2.31 },
];
// 車輪はタイヤ全体を円柱にせず、外側の面と路面に届く幅だけを描く。
const tire = basePart(new THREE.CircleGeometry(.298, 8));
const hub = basePart(new THREE.CircleGeometry(.159, 6));
const wheelSides = [-1, 1];
export function emitParkedCar(b: GeoBatch, x: number, y: number, z: number, yaw: number, color: number,
  close = true, kind = Math.abs(Math.floor(x * 11 + z * 17 + color)) % 3) {
  const old = b.parent;
  pose.copy(M(x, y, z, yaw));
  b.parent = old ? temp.multiplyMatrices(old, pose) : pose;
  const style = styles[kind];
  const add = (geo: BasePart, col: number) => b.add('body', geo, M(0,0,0), col);
  b.add('body', P.plane, M(0,.016,0,0,1.93,4.25,1,-Math.PI/2), 0x505356);
  add(lower,color); add(shoulder,color); add(style.glass,0x304453);
  b.add('body', P.plane, M(0,style.h,style.z,0,kind === 1 ? 1.4 : kind === 2 ? 1.34 : 1.30,style.d,1,-Math.PI/2), color);
  for (const side of wheelSides) {
    if (close) {
      // ガラス面上の B ピラー
      const slope = (style.h - .878), inset = .775 - (kind === 1 ? .70 : kind === 2 ? .67 : .65);
      b.add('body', P.plane, M(side * (.78 - inset / 2), .878 + slope / 2, -.25, side * Math.PI / 2,
        .1, Math.hypot(slope,inset), 1, -Math.atan2(inset,slope)), 0x242932);
      b.add('body', P.plane, M(side*.55,.612,2.03,0,.405,.148,1,-.16), 0xf7edcf);
      b.add('body', P.plane, M(side*.59,.60,-2.046,Math.PI,.345,.17,1,-.11), 0xb6382d);
    }
    for (const end of wheelSides) {
      const wz = end * 1.28;
      b.add('body', tire, M(side * .855,.297,wz, side * Math.PI / 2), rubber);
      if (close) b.add('body', hub, M(side * .857,.297,wz, side * Math.PI / 2), rim);
    }
  }
  if (close) {
    // 正面・背面から見た接地部。側面はタイヤの円盤で閉じる。
    for (const end of wheelSides) for (const side of wheelSides)
      b.add('body', P.plane, M(side*.746,.16,end*1.405,end < 0 ? Math.PI : 0,.206,.32,1,-.48), rubber);
    b.add('body', P.plane, M(0,.426,2.011,0,.96,.19,1,-.16), 0x2c3439);
    b.add('body', P.plane, M(0,.425,-2.02,Math.PI,.34,.16,1,-.11), 0xf6f1df);
  }
  b.parent = old;
}
