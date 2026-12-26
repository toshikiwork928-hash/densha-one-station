import * as THREE from 'three';
import { commuterProfile } from './scenery-pilot-commuter';
import { M } from './batch';

// 見える範囲だけを同じ材質・形状でまとめて更新。車や歩行者ごとに描画コールを増やさない。
export const MAX_CARS = 16, MAX_WALKERS = 24;
const DARK = 0x26303c, GLASS = 0x425e72, RUBBER = 0x202126;
const sides = [-1, 1];

function contactMaterial() {
  // 動的影を切った端末でも、タイヤと靴が路面から浮いて見えないよう短い接地影を描く。
  const n = 32, pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n + .5) / n - .5, (Math.floor(i / n) + .5) / n - .5);
    pixels.set([255, 255, 255, 255 * (1 - THREE.MathUtils.smoothstep(r, .19, .5))], i * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, color: 0x0c1420, transparent: true, depthWrite: false, opacity: .54,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

export function pilotActors() {
  const group = new THREE.Group();
  group.name = 'pilot-street-life';
  const lit = new THREE.MeshLambertMaterial();
  const profile = commuterProfile(MAX_WALKERS);
  const lamps = new THREE.MeshBasicMaterial();
  const world = new THREE.Matrix4(), tmp = new THREE.Matrix4(), color = new THREE.Color();
  // The platform lamps are baked into the floor. Add their soft reflected
  // light to passengers only, without changing the street or adding lights.
  let stationLight = 0, fill = 0;
  for (const mat of [lit, profile.material]) {
    const compile = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + ':platform-light';
    mat.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.vertexShader = 'attribute float platformLight; varying float vFill;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFill = platformLight;');
      shader.fragmentShader = 'varying float vFill;\n' +
        shader.fragmentShader.replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          totalEmissiveRadiance += vFill * diffuseColor.rgb * (.72 + .28 * normal.y);
        `);
    };
  }
  function batch(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, max: number) {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.name = name;
    const lighting = mat === lit || mat === profile.material
      ? new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage) : undefined;
    if (lighting) geo.setAttribute('platformLight', lighting);
    mesh.frustumCulled = false; // 移動のたびに変わる境界球ではなく、表示対象を手前で絞る。
    mesh.castShadow = mesh.receiveShadow = mat === lit || mat === profile.material;
    if (mat === profile.material) mesh.customDepthMaterial = profile.depth;
    if (mesh.castShadow) mesh.userData.castOverride = true;
    else mesh.userData.noShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, color);
    mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
    return (pose: THREE.Matrix4, tint: number) => {
      lighting?.setX(mesh.count, fill);
      mesh.setMatrixAt(mesh.count, tmp.multiplyMatrices(world, pose));
      mesh.setColorAt(mesh.count++, color.setHex(tint));
    };
  }
  const box = batch('pilot-body', new THREE.BoxGeometry(), lit, MAX_CARS * 14 + MAX_WALKERS * 4);
  // 袖口と靴底の角を落とし、肩や膝の継ぎ目を滑らかにする。車輪の縁にも使う。
  const barrel = new THREE.CylinderGeometry(.385, .385, 1, 8, 3);
  const pos = barrel.attributes.position;
  for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i)) < .49) {
    pos.setXYZ(i, pos.getX(i) * 1.3, pos.getY(i) * 2.13, pos.getZ(i) * 1.3);
  }
  barrel.computeVertexNormals();
  const round = batch('pilot-round', barrel, lit, MAX_CARS * 8 + MAX_WALKERS * 12);
  const upper = batch('pilot-profile', profile.mesh, profile.material, MAX_WALKERS);
  let people = 0;
  const lamp = batch('pilot-lamp', new THREE.BoxGeometry(), lamps, MAX_CARS * 4);
  const shade = batch('pilot-contact', new THREE.PlaneGeometry(1, 1), contactMaterial(), MAX_CARS + MAX_WALKERS);
  const meshes = group.children as THREE.InstancedMesh[];

  return {
    group,
    begin(night: number) {
      people = 0;
      stationLight = .29 * night;
      lamps.color.setScalar(.55 + 1.4 * night);
      for (const mesh of meshes) mesh.count = 0;
    },
    end() {
      if (people) {
        profile.pose.clearUpdateRanges();
        profile.pose.addUpdateRange(0, people * profile.pose.itemSize);
        profile.pose.needsUpdate = true;
      }
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        const lights = mesh.geometry.attributes.platformLight;
        if (lights) lights.needsUpdate = true;
        for (const buf of [mesh.instanceMatrix, mesh.instanceColor!]) {
          buf.clearUpdateRanges(); buf.addUpdateRange(0, mesh.count * buf.itemSize); buf.needsUpdate = true;
        }
      }
    },
    // +Z を正面とする。傾斜は車と影にのみ適用し、歩行者は上体をまっすぐ保つ。
    place(p: THREE.Vector3, yaw: number, pitch: number, car: boolean, contact = true, roll = 0, platform = false) {
      fill = platform ? stationLight : 0;
      world.copy(M(p.x, p.y, p.z, yaw, 1, 1, 1, pitch, roll));
      if (contact) shade(M(0, .012, 0, 0, car ? 2.65 : .86, car ? 5.35 : 1.15, 1, -Math.PI / 2), 0xffffff);
      if (!car) world.copy(M(p.x, p.y, p.z, yaw));
    },
    car(paint: number, van: boolean, braking: boolean) {
      const h = van ? .78 : .58;
      box(M(0, .52, 0, 0, 1.63, .59, 3.94), paint);
      box(M(0, .855, .01, 0, 1.59, .14, 3.77), paint);
      // 上部を短くし、前後のガラスを屋根まで傾ける。既存のインスタンスだけを使用。
      const rear = van ? -1.59 : -1.17, nose = van ? .88 : .64;
      box(M(0, .9 + h / 2, (rear+nose)/2, 0, 1.5, h, nose-rear), GLASS);
      for (const end of sides) {
        const run = end > 0 ? (van ? .39 : .57) : (van ? .18 : .4);
        const top = end > 0 ? nose : rear;
        // 上端は屋根に収め、下端だけボンネットへ延ばす。窓脇に隙間を残さない。
        const glass = M(0,.9+h/2,top-end*.018,0,1.48,h,run+.036);
        glass.elements[6] = -end * run;
        box(glass, GLASS);
      }
      box(M(0, .93 + h, (rear+nose)/2, 0, 1.53, .09, nose-rear+.055), paint);
      box(M(0, .49, 1.976, 0, .86, .15, .025), DARK);
      for (const side of sides) {
        box(M(side * .748, .9 + h / 2, -.28, 0, .048, h, .105), DARK);
        box(M(side * .736, .9 + h / 2, rear+.04, 0, .062, h, .14), paint);
        box(M(side * .84, 1.04, .68, 0, .17, .11, .17), paint);
        lamp(M(side * .55, .681, 1.98, 0, .39, .12, .024), 0xffeed0);
        lamp(M(side * .59, .685, -1.98, 0, .33, .135, .024), braking ? 0xff3d25 : 0xa12c24);
        for (const end of sides) {
          round(M(side * .738, .297, end * 1.255, 0, .59, .208, .59, 0, Math.PI / 2), RUBBER);
          round(M(side * .847, .297, end * 1.255, 0, .32, .02, .32, 0, Math.PI / 2), 0x9babb6);
        }
      }
    },
    walk(coat: number, phase: number, moving: number, bag: boolean, time = 0, stepUp = 0) {
      const skin = 0xd9ac8a, trousers = coat % 3 ? DARK : 0x50483f;
      const scale = .936 + (coat % 13) * .0083, build = .92 + (coat % 5) * .031;
      const idle = 1 - moving, beat = Math.sin(phase);
      const step = beat * moving, lift = Math.cos(phase) * moving;
      const rhythm = time * .77 + (coat % 31);
      const bob = -.037 * step * step + .004 * Math.sin(2.6 * rhythm) * idle;
      const sway = .021 * lift + idle * (.014 + .013 * Math.sin(rhythm));
      const twist = -.087 * step + idle * .052 * Math.sin(.73 * rhythm);
      // 首を独立して動かす。列を待つ間はときどき時刻を確認し、敷居の前では足元を見る。
      const checking = idle * THREE.MathUtils.smoothstep(Math.sin(rhythm), .41, .91);
      const glance = idle * .43 * Math.sin(.71 * rhythm) * (1 - checking) - .46 * checking - twist;
      const lean = .043 * moving + .031 * checking + .084 * stepUp;
      const tilt = .04 + .51 * checking + .19 * stepUp;
      const style = (coat % 4) / 3;
      world.multiply(M(0, 0, 0, 0, scale * build, scale, scale));
      profile.pose.setXYZW(people++, glance, tilt, style, Number(bag));
      upper(M(sway, bob, -lean * .87, twist, 1, 1, 1, lean), coat);

      const footZ = .31 * Math.asin(beat) * (2 / Math.PI) * moving / scale;
      for (const side of sides) {
        const x = side * .088, stride = Math.max(0, -side * lift);
        const rise = (.094 + .097 * stepUp) * stride;
        const foot = -side * footZ + idle * side * .065;
        const hipY = .862 + bob, ankleY = .091 + rise, kneeY = (hipY + ankleY) / 2;
        const knee = .5 * foot + .027 + .94 * rise;
        const lower = kneeY - ankleY, upper = hipY - kneeY;
        round(M(x + .38 * sway, (hipY + kneeY) / 2, knee / 2, 0, .161, .045 + Math.hypot(upper, knee), .176, Math.atan2(-knee, upper)), trousers);
        round(M(x, (kneeY + ankleY) / 2, (knee + foot) / 2, 0, .132, .032 + Math.hypot(lower, knee - foot), .146, Math.atan2(knee - foot, lower)), trousers);
        round(M(x, .053 + rise, foot + .058, side * (.07 + idle * .09), .139, .099, .26, rise * 1.47), RUBBER);
        // 左手は時刻を見るときに引き上げる。左右の腕と肩は歩行周期をずらす。
        const watch = side < 0 ? checking : 0;
        const arm = -.32 * side * step + .041 - watch * .47;
        const forearm = arm - .32 - .18 * Math.max(0, side * step) - watch * 1.67;
        const ax = sway + side * .176, shoulderZ = .025 + lean * .41 - side * .19 * twist;
        const shoulderY = 1.294 + bob - .008 * lift * side;
        const elbowZ = shoulderZ - .279 * Math.sin(arm), elbowY = shoulderY - .279 * Math.cos(arm);
        const wristZ = elbowZ - .242 * Math.sin(forearm), wristY = elbowY - .242 * Math.cos(forearm);
        round(M(ax, (elbowY + shoulderY) / 2, (elbowZ + shoulderZ) / 2, 0, .121, .321, .142, arm, side * .124), coat);
        round(M(ax + side * .019, (elbowY + wristY) / 2, (elbowZ + wristZ) / 2, 0, .099, .263, .116, forearm), coat);
        round(M(ax + side * .019, wristY - .046 * Math.cos(forearm), wristZ - .046 * Math.sin(forearm), 0, .071, .112, .085, forearm), skin);
        if (side < 0) box(M(ax + side * .019, wristY, wristZ, 0, .093, .032, .097, forearm), 0x4b3a35);
      }
    },
  };
}
