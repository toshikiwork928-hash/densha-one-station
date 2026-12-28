// 閉そく信号機（4灯式・自線左側）。現示は ctx.state.signals（game/signals.ts が更新）を毎フレーム反映
// 2面4線駅の構内（待避線区間）は本線用（線間）と待避線用（待避線の左）の2基。場内信号には進路表示機
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import type { SignalAspect } from '../core/events';
import { islandOffset, loopZones, profileLat, trackLines } from '../route/service';
import { GeoBatch, M, P, basePart } from './batch';
import { canvasTex } from './canvas-tex';
import { cullByDistance } from './cull';
import { coastalThirdTracks } from './coastal-stations';

const LAT = -2.7; // 自線左側
const LAT_BETWEEN = -2.5; // 本線と待避線の線間
// 灯の並び（上から）: 緑, 黄1, 赤, 黄2。YG = 緑 + 黄2
const LAMPS: { color: number; on: SignalAspect[] }[] = [
  { color: 0x3dff8a, on: ['G', 'YG'] },
  { color: 0xffc53d, on: ['Y'] },
  { color: 0xff3b30, on: ['R'] },
  { color: 0xffc53d, on: ['YG'] },
];
const OFF = 0x1d2024;

/** 灯数を変えず、従来の背板と筐体の外接寸法内で縦長の角を丸める。 */
function roundedHousing(w: number, h: number, r: number, z: number, depth: number) {
  const shape = new THREE.Shape(), x = w / 2, y = h / 2;
  shape.moveTo(-x+r,-y); shape.lineTo(x-r,-y);
  shape.quadraticCurveTo(x,-y,x,-y+r); shape.lineTo(x,y-r);
  shape.quadraticCurveTo(x,y,x-r,y); shape.lineTo(-x+r,y);
  shape.quadraticCurveTo(-x,y,-x,y-r); shape.lineTo(-x,-y+r);
  shape.quadraticCurveTo(-x,-y,-x+r,-y); shape.closePath();
  return basePart(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4, steps: 1 }).translate(0, 0, z));
}

export function buildSignals(ctx: GameContext): void {
  const sigs = ctx.route.signals ?? [];
  if (!sigs.length) return;
  const { scene, track } = ctx;
  const glowTex = makeGlowTexture();
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lampPart = basePart(new THREE.CircleGeometry(.15, 16));
  const coastalDetail = ctx.route.theme !== 'mountain' && ctx.route.lineId !== 'mountain';
  const backplate = coastalDetail ? roundedHousing(.9, 2.2, .40, -.155, .014) : undefined;
  const cabinet = coastalDetail ? roundedHousing(.54, 1.84, .225, -.138, .271) : undefined;
  const bezel = basePart(new THREE.RingGeometry(.151, .185, 16));
  const hood = basePart(new THREE.CylinderGeometry(.203, .203, .22, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
  const glowMats = LAMPS.map(L => new THREE.SpriteMaterial({ map: glowTex, color: L.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  const zones = loopZones(ctx.route);
  // 自線の左 5.5m 以内に別の線（高野線など）があるときは、灯器が隣の線の建築限界に掛からないよう少し自線へ寄せる
  const extraLines = trackLines(ctx.route).filter(l => l.kind === 'extra');
  const neighboringLines = [...extraLines, ...ctx.route.stations.flatMap(st => coastalThirdTracks(ctx.route, st))];
  const leftRoom = (s: number) => {
    const own = islandOffset(ctx.route, ctx.route.tracks[0], s);
    return extraLines.some(l => s >= l.from && s <= l.to && l.lat(s) < own - .5 && l.lat(s) > own - 5.5) ? .15 : 0;
  };
  // 信号ごとの灯器: single = 通常, main = 構内の本線用, loop = 構内の待避線用
  type Role = 'single' | 'main' | 'loop';
  const heads: { i: number; role: Role; station: number; lat: number }[] = [];
  // 上り春木は行止まりの3番線にも専用の出発信号機を立てる。下りの対向側には出さない。
  const bay = ctx.route.extraTracks?.find(t => t.id === 'haruki-3' && t.lat[0][1] < 0);
  const bayStation = bay ? ctx.route.stations.findIndex(st => st.name === '春木') : -1;
  const homes = new Map<number, number>(); // 信号 index → 場内信号として守る駅
  sigs.forEach((sg, i) => {
    const z = zones.find(q => sg.s >= q.inTo && sg.s <= q.outFrom);
    if (bay && bayStation >= 0 && sg.s > ctx.route.stations[bayStation].platform.to && sg.s <= bay.lat[1][0]) {
      heads.push({ i, role: 'main', station: bayStation, lat: LAT_BETWEEN },
        { i, role: 'loop', station: bayStation, lat: profileLat(bay.lat, sg.s) + LAT });
    } else if (z) {
      // 待避線が本線の隣（4m）で線間に建てられない駅（浜寺公園の堺方面）は、両方とも待避線の外側に並べる
      const near = Math.abs(z.lat) < 6;
      heads.push({ i, role: 'main', station: z.index, lat: near ? z.lat + Math.sign(z.lat) * 1.3 + LAT : LAT_BETWEEN }, { i, role: 'loop', station: z.index, lat: z.lat + LAT });
    } else {
      let lat = LAT + (ctx.route.singleTrack ? track.pathLat(sg.s) : ctx.route.trackProfiles ? islandOffset(ctx.route, ctx.route.tracks[0], sg.s) + leftRoom(sg.s) : 0);
      // 出発信号機と隣の線が近接する位置では、隣線の外側に柱と灯器を置く。
      const centers = neighboringLines.filter(l => sg.s >= l.from && sg.s <= l.to).map(l => l.lat(sg.s)).sort((a, b) => b - a);
      for (const center of centers) if (Math.abs(lat - center) < 2.4) lat = center + LAT;
      heads.push({ i, role: 'single', station: -1, lat });
    }
  });
  for (const z of zones) {
    let h = -1;
    sigs.forEach((g, i) => { if (g.s < z.inFrom) h = i; });
    if (h >= 0) homes.set(h, z.index);
  }
  // 進路表示機（分岐側へ進むとき白く点灯）
  const indTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * .75, h * .8); g.lineTo(w * .3, h * .3); g.stroke();
    g.beginPath(); g.moveTo(w * .3, h * .62); g.lineTo(w * .3, h * .3); g.lineTo(w * .58, h * .3); g.stroke();
  });
  const indOn = new THREE.MeshBasicMaterial({ map: indTex, toneMapped: false });
  const indOff = new THREE.MeshBasicMaterial({ color: 0x15171a });
  const indicators: { mesh: THREE.Mesh; station: number }[] = [];

  const items = heads.map(hd => {
    const sg = sigs[hd.i];
    const t = track.trackAt(sg.s), grp = new THREE.Group();
    grp.position.copy(track.at(sg.s, hd.lat, 0)); grp.rotation.y = -t.phi;
    // 柱・灯箱・背板・ひさしは1メッシュ、灯は頂点色の1メッシュ（現示変化時に色を書き換え）
    const b = new GeoBatch();
    b.add('body', P.cyl, M(0, 2.6, 0, 0, .2, 5.2, .2), coastalDetail ? 0xc3c5bd : 0x8c9196);
    if (backplate && cabinet) {
      b.add('body', backplate, M(0, 5.6, 0), 0x232525);
      b.add('body', cabinet, M(0, 5.6, 0), 0x161818);
      const steel = 0x272b2c;
      // 黒い点検足場と梯子はポスト背面側。元の背板の横幅を越えない。
      b.add('body', P.box, M(0, 3.47, -.03, 0, .83, .07, .42), steel);
      for (const x of [-.31,-.09]) {
        b.add('body', P.box, M(x, 1.75, -.185, 0, .033, 3.4, .043), steel);
        b.add('body', P.box, new THREE.Matrix4().compose(new THREE.Vector3(x + .17, 3.18, -.15), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1), -.31), new THREE.Vector3(.026,.48,.042)), steel);
      }
      for (let r = .28; r < 3.45; r += .35)
        b.add('body', P.box, M(-.20, r, -.185, 0, .22, .03, .037), steel);
      for (const y of [.25, 2.3, 4.72])
        b.add('body', P.box, M(0, y, -.091, 0, .29, .064, .12), steel);
    } else {
      b.add('body', P.box, M(0, 5.6, 0, 0, .5, 1.75, .28), 0x15171a);
      b.add('body', P.box, M(0, 5.6, -.15, 0, .9, 2.2, .01), 0x15171a);
    }
    LAMPS.forEach((_, k) => {
      const y = 6.25 - k * .43;
      if (coastalDetail) {
        // 灯の現示を決める頂点色には触れず、黒い灯具の中にレンズ縁だけを立てる。
        b.add('body', bezel, M(0, y, .149), 0x393b3c);
        b.add('body', hood, M(0, y, .254), 0x17191c);
      } else b.add('body', P.box, M(0, y + .17, .25, 0, .46, .04, .22), 0x15171a);
      b.add('lamp', lampPart, M(0, y, .145), OFF);
    });
    const [body, lamp] = b.build({ body: bodyMat, lamp: lampMat }, grp);
    lamp.userData.noShadow = true; body.name = 'signal';
    const glows = LAMPS.map((_, k) => {
      const sp = new THREE.Sprite(glowMats[k]); sp.position.set(0, 6.25 - k * .43, .2); sp.scale.set(1.1, 1.1, 1); sp.visible = false; grp.add(sp);
      return sp;
    });
    const home = homes.get(hd.i);
    if (home != null) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .25), bodyMat); box.position.set(0, 6.95, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), indOff); face.position.set(0, 6.95, .13);
      grp.add(box, face); indicators.push({ mesh: face, station: home });
    }
    scene.add(grp);
    cullByDistance(ctx, grp, 1200);
    return { hd, col: lamp.geometry.attributes.color as THREE.BufferAttribute, per: lampPart.count, glows, aspect: '' as SignalAspect | '' };
  });

  // 灯器ごとの表示現示。自列車が使わない側の灯器は、待避中の通過列車が来るときだけ進行
  const st = ctx.state;
  const shown = (hd: (typeof heads)[number]): SignalAspect => {
    const a = st.signals?.[hd.i] ?? 'G', sS = sigs[hd.i].s, o = st.overtake;
    const passing = !!o && o.phase === 'run' && o.head < sS + 2;
    if (hd.role === 'single') return passing && sS < st.train.s ? 'G' : a; // 自列車の後方を通過列車が進む
    // 待避線を使う駅と春木の始発専用線は、副線側の灯器が自列車の信号。
    const onLoop = hd.station === bayStation ? track.pathLat(sS) < -1 : !!ctx.route.stations[hd.station].enterLoop;
    if (hd.role === 'loop') {
      // 本線の急行が先に発車した場合に、副線の灯器まで同時に進行にしない。
      const merging = a === 'R' && st.state === 'dwell' && st.target === hd.station &&
        st.recoveryTraffic?.merges.some(m => m.signal === hd.i && m.index === hd.station && st.t >= m.approach && st.t < m.passing);
      return onLoop ? a : merging ? 'G' : 'R';
    }
    const through = st.timedWaits.some(w => w.signal === hd.i && w.index === hd.station && st.t >= w.approach && st.t < w.passing);
    return onLoop ? (passing || through ? 'G' : 'R') : a;
  };
  const c = new THREE.Color();
  ctx.events.on('frame', () => {
    for (const d of indicators) d.mesh.material = ctx.route.stations[d.station].enterLoop ? indOn : indOff;
    items.forEach(it => {
      const a = shown(it.hd);
      if (a === it.aspect) return;
      it.aspect = a;
      LAMPS.forEach((L, k) => {
        const on = L.on.includes(a);
        c.set(on ? L.color : OFF);
        for (let v = k * it.per; v < (k + 1) * it.per; v++) it.col.setXYZ(v, c.r, c.g, c.b);
        it.glows[k].visible = on;
      });
      it.col.needsUpdate = true;
    });
  });
}

function makeGlowTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
