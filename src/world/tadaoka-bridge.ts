// 春木〜忠岡の試走区間の跨線橋。既設の分岐形状を使い、街路へ下りた先まで同じ断面を掃引する。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { kishiwada } from '../route/routes/kishiwada';
import { M, P, type GeoBatch } from './batch';
import { sectionFrame } from './section-frame';
import { MAX_CARS, pilotActors } from './scenery-pilot-actors';
import { tadaokaEnabled } from './tadaoka-plan';
import type { Section } from './viaduct-profile';

type V = [number, number, number];
const edge = (p: Section, dx: number, dy: number): V => [p.x + dx * p.nx, p.y + dy, p.z + dx * p.nz];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const len = (a: Section, b: Section) => Math.hypot(b.x - a.x, b.z - a.z);

/** 新旧の切替と対象の確認。道路・家屋・植生の空間索引も延長後の同じ断面を参照。 */
export function prepareTadaokaBridge(ctx: GameContext, paths: Section[][]) {
  if (!tadaokaEnabled(ctx.route)) return false;
  const frame = sectionFrame(kishiwada, ctx.route);
  if (!frame || paths.length !== 4 || paths[1].length < 7 || !paths[0].some(p =>
    Math.abs(p.s - frame.mapS(2737)) < 8 && Math.abs(p.l - frame.mapL(2)) < 8)) return false;
  const { mapS, mapL } = frame;
  const [near, far, lower, upper] = paths;
  // 外周路を過ぎた西端の約45mは、海側の倉庫を避ける緩い弧で地上の道路へ。
  // 断面と断面の距離を保ち、分流部から最後の交差道路までは元の線形を変えない。
  const bend = far.slice(-7), lengths = bend.slice(1).map((q, i) => len(q, bend[i]));
  const start = Math.atan2(bend[0].nx, bend[0].nz);
  for (const [i, interval] of lengths.entries()) {
    const a = bend[i], b = bend[i + 1], turn = .36 / lengths.length;
    const angle = start - turn * (i + 1);
    b.x = a.x - interval * Math.cos(angle + turn / 2);
    b.z = a.z + interval * Math.sin(angle + turn / 2);
    b.nx = Math.sin(angle); b.nz = Math.cos(angle);
  }
  // 西側の外周路も桁下をくぐれるよう、勾配を6%以内で調整する。
  let remaining = 0;
  for (let i = far.length - 2; i >= 0; i--) {
    const p = far[i];
    remaining += len(p,far[i+1]);
    const revised = Math.max(p.h, Math.min(10, .055 + remaining * .06));
    p.y += revised - p.h;
    p.h = revised;
  }
  // 桁の端を見切りにせず、平面に移った後も街並みの奥まで道路を通す。
  for (const [path, sign] of [[near,-1],[far,1]] as const) {
    const p = sign < 0 ? path[0] : path.at(-1)!;
    const count = Math.ceil((590 - Math.abs(p.l)) / 25);
    for (let k = 1; k <= count; k++) {
      const d = sign * 25 * k;
      const next = { ...p, x: p.x - d * p.nz, z: p.z + d * p.nx, l: p.l - d };
      if (sign < 0) path.unshift(next); else path.push(next);
    }
  }
  // 側道の先は堺阪南線の路肩へ。道の左右端を結ぶ断面を交差道路と平行にする。
  const mouth = (s: number, l: number) => ctx.track.at(mapS(s), mapL(l), 0);
  const south = mouth(2709.4, 263), north = mouth(2600.6, 229);
  const n = south.clone().sub(north).setY(0).normalize();
  for (const [path, s, l] of [[lower,2639,241],[upper,2671,251]] as const) {
    const p = north.clone().lerp(south, (s - 2600.6) / (2709.4 - 2600.6));
    const tail = path.at(-1)!;
    // 対向端点を結ぶワールド空間の直線上で接続。幅9.2m、路面高11cm。
    const end = { ...tail, s: mapS(s), l: mapL(l), x: p.x + n.z * 4.6, z: p.z - n.x * 4.6,
      y: tail.y - tail.h + .05, h: .05, nx:n.x, nz:n.z };
    path.push(end);
  }
  if (ctx.scene && ctx.events) {
    addUnderdeckShadow(ctx, paths);
    addThroughTraffic(ctx, near.concat(far.slice(1)));
  }
  return true;
}

/** 橋脚の足元と桁下の薄い影。端を半透明のグラデーションで消す。 */
function addUnderdeckShadow(ctx: GameContext, paths: Section[][]) {
  const pos: number[] = [], color: number[] = [];
  const emit = (q: Section, side: number, out: boolean) => {
    pos.push(...edge(q, side * (q.radius + (out ? 1.6 : -1.7)), .175 - q.h));
    color.push(.012,.022,.044, out ? 0 : .21 * THREE.MathUtils.smoothstep(q.h, .5, 4));
  };
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i];
    if (Math.max(a.h,b.h) < .5) continue;
    for (let k = 0; k < 3; k++) {
      const left = (q: Section) => emit(q, k < 2 ? -1 : 1, !k);
      const right = (q: Section) => emit(q, k < 1 ? -1 : 1, k === 2);
      left(a); left(b); right(a); right(a); left(b); right(b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  const shadow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  shadow.name = 'tadaoka-under-deck';
  shadow.userData.noShadow = true;
  ctx.scene.add(shadow);
}

/** 左側通行。一つの車線の車は同速。架道橋を途切れずに横断し、画面の外でのみ折り返す。 */
function addThroughTraffic(ctx: GameContext, main: Section[]) {
  const actors = pilotActors();
  actors.group.name = 'tadaoka-bridge-traffic';
  ctx.scene.add(actors.group);
  const distances = [0], p = new THREE.Vector3(), a = p.clone(), b = p.clone();
  for (let i = 1; i < main.length; i++) distances.push(distances[i - 1] + len(main[i-1], main[i]));
  const total = distances.at(-1)!;
  const sample = (d: number, lane: number, out: THREE.Vector3) => {
    let lo = 0, hi = main.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (distances[mid] < d) lo = mid; else hi = mid;
    }
    const u = (d - distances[lo]) / (distances[hi] - distances[lo]);
    const q = main[lo], r = main[hi];
    return out.set(mix(q.x, r.x, u) + lane * mix(q.nx, r.nx, u),
      mix(q.y, r.y, u) + .068, mix(q.z, r.z, u) + lane * mix(q.nz, r.nz, u));
  };
  const paints = [0xe7e5dc, 0x485262, 0xe1dfd6, 0x8c4042, 0xa4aeba, 0x3a5355, 0x26466a];
  const traffic = [[1.99,13.7, .9],[-5.82,-11.6, .29],[-1.99,-13.2,.51],[5.82,11.4,.62]];
  const crossing = main.findIndex(q => q.l <= 2);
  const eye = main[crossing], spacing = total / 9;
  let elapsed = 0;
  ctx.events.on('reset', () => { elapsed = 0; });
  ctx.events.on('frame', ({ dt }) => {
    elapsed += dt;
    const cam = ctx.camera.position;
    actors.group.visible = Math.hypot(eye.x - cam.x, eye.z - cam.z) < 330;
    if (!actors.group.visible) return;
    actors.begin(ctx.light.night);
    let count = 0;
    for (const [k, [lat, speed, phase]] of traffic.entries()) for (let i = 0; i < 9; i++) {
      const t = distances[crossing] + (i + phase) * spacing + speed * elapsed;
      const d = (t % total + total) % total;
      sample(d, lat, p);
      if (count >= MAX_CARS || cam.distanceToSquared(p) > 222 ** 2) continue;
      const dir = Math.sign(speed);
      sample(d - 1.4 * dir, lat, a); sample(d + 1.4 * dir, lat, b).sub(a);
      actors.place(p, Math.atan2(b.x,b.z), -Math.atan2(b.y,Math.hypot(b.x,b.z)), true);
      actors.car(paints[(k + 3 * i) % paints.length], (i + k) % 3 === 1, false);
      count++;
    }
    actors.end();
  });
}

/** 床版・高欄・舗装線・中央分離帯を一体で作る。白線は道路に重ねず、同じ面を分けて塗る。 */
export function sweepTadaoka(batch: GeoBatch, a: Section, b: Section, distance: number, length: number) {
  const asphalt = 0x585b5d, stripe = 0xd5d3c9, edgeGray = 0x878b88;
  const carriage = a.twoLanes, apron = a.h < .06 && b.h < .06;
  const lip = (p: Section) => .12 + .86 * THREE.MathUtils.smoothstep(p.h, .055, 1.2);
  const lay = (tint: number, left: V, right: V, leftEnd: V, rightEnd: V) =>
    batch.addTris('body', [...left,...leftEnd,...right,...right,...leftEnd,...rightEnd], tint);
  const band = (tint: number, x0: number, x1: number, z0 = x0, z1 = x1) =>
    lay(tint, edge(a,x0,.06), edge(a,x1,.06), edge(b,z0,.06), edge(b,z1,.06));
  if (!apron) {
    // 橋台から地上までの法面を埋め、低い取付部で床版が浮かないようにする。
    const bottom = (p: Section) => p.h < 3.5 ? Math.min(-1.8, -.12 - p.h) : -1.8;
    lay(0x726f68, edge(a,a.radius,bottom(a)),edge(a,-a.radius,bottom(a)),
      edge(b,b.radius,bottom(b)),edge(b,-b.radius,bottom(b)));
    for (const side of [-1,1]) {
      const wall = (p: Section): V[] => {
        const outer = side * p.radius, inner = outer - side * .36, h = lip(p);
        const pt = (x: number, y: number) => edge(p, x, y);
        const strip = [pt(outer,bottom(p)), pt(outer,-1.62), pt(outer,-.52), pt(outer,-.33),
          pt(outer,h-.063),pt(outer,h),pt(inner,h),pt(inner,.06)];
        return strip;
      };
      const u = wall(a), v = wall(b);
      [0x4c5d60, 0x6c8787, 0x455a5c, 0xb5b7af, 0x888d89, 0xd3d2c9, 0xa6aaa4].forEach((tint,j) => {
        const k = side < 0 ? j : j+1, l = side < 0 ? j+1 : j;
        lay(tint,u[k],u[l],v[k],v[l]);
      });
    }
  }
  for (const sign of [-1,1]) {
    const r = a.radius, t = b.radius;
    const strip = (tint:number, x:number, y:number, u=x, v=y) => {
      if (sign > 0) band(tint,x,y,u,v); else band(tint,-y,-x,-v,-u);
    };
    strip(edgeGray, r-.56, r-(apron?0:.36), t-.56, t-(apron?0:.36));
    strip(stripe, r-.74, r-.56, t-.74, t-.56);
    if (!carriage) {
      strip(asphalt, 0, r-.74, 0, t-.74);
      continue;
    }
    strip(asphalt, .3,3.88);
    if (a.shoulder && b.shoulder && Math.min(r,t) > a.shoulder + 1) {
      // 分岐の開きに沿ってノーズの車線を区画。主線の幅や白線は手前から連続させる。
      const split = (radius: number) => .11 + .32 * THREE.MathUtils.smoothstep(radius, 11, 14.75);
      const x = a.shoulder, v = split(r), w = split(t);
      strip(asphalt,4.06,x-v,4.06,x-w);
      strip(stripe,x-v,x+v,x-w,x+w);
      strip(asphalt,x+v,r-.74,x+w,t-.74);
    } else strip(asphalt, 4.06, r-.74,4.06,t-.74);
    // 虚線の切り替わりにだけ頂点を置き、同一平面の舗装を重ねない。
    const point = (x:number,t:number):V => {
      const A = edge(a,x,.06), B = edge(b,x,.06);
      return [mix(A[0],B[0],t),mix(A[1],B[1],t),mix(A[2],B[2],t)];
    };
    for (let i = Math.floor(distance / 5); i * 5 < distance + length; i++) {
      const from = Math.max(0,(5*i-distance)/length), to = Math.min(1,(5*(i+1)-distance)/length);
      if (to - from < 1e-7) continue;
      const x = sign > 0 ? 3.88 : -4.06;
      lay(i%2 ? asphalt : stripe, point(x,from),point(x+.18,from),point(x,to),point(x+.18,to));
    }
  }
  if (carriage) {
    // 低い分離帯。高架を通過する車線の中心は取付道路の分岐に引きずられない。
    lay(0x777b78,edge(a,-.30,.06),edge(a,-.20,.39),edge(b,-.30,.06),edge(b,-.20,.39));
    lay(0xb4b6ad,edge(a,-.20,.39),edge(a,.20,.39),edge(b,-.20,.39),edge(b,.20,.39));
    lay(0x777b78,edge(a,.20,.39),edge(a,.30,.06),edge(b,.20,.39),edge(b,.30,.06));
  }
  if (!carriage || Math.min(a.h,b.h)<2.5 || Math.abs(a.l)>180) return;
  // 取付道路の分流部を外して道路灯を交互に配置。
  const n = Math.ceil(distance / 27);
  if (n * 27 >= distance + length || a.shoulder || b.shoulder) return;
  const u = (n * 27 - distance) / length, side = n % 2 ? 1 : -1;
  const x = mix(a.x,b.x,u), y = mix(a.y,b.y,u), z = mix(a.z,b.z,u);
  const yaw = Math.atan2(-mix(a.nz,b.nz,u),mix(a.nx,b.nx,u));
  batch.parent = M(x,y,z,yaw).clone();
  const pole = side * (a.radius - .18);
  batch.add('body', P.cyl6, M(pole,4.41,0,0,.17,7.1,.17), 0x768186);
  batch.add('body', P.box, M(pole-.88*side,7.9,0,0,1.93,.13,.13), 0x697378);
  batch.add('body', P.box, M(pole-1.75*side,7.85,0,0,.86,.2,.44), 0x98a2a2);
  batch.add('body', P.box, M(pole-1.75*side,7.73,0,0,.71,.05,.37), 0xf4e9ce);
  batch.parent = null;
}
