// 歩行者ごとの頭と上着を一つの形にまとめる。人物数にかかわらず1回のインスタンス描画。
// 服の色は instanceColor、顔の向き・髪形は個別属性。手足は従来の共用バッチを使う。
import * as THREE from 'three';

type Ring = [y: number, radius: number, front: number, back: number];
const CLOTH = 0, FIXED = 1, FACE = 2, HAIR = 3, FRINGE = 4, BAG = 5, LAPEL = 6, LINING = 7;
const skin = 0xd9ac8a, hair = 0x362d2b;

export function commuterProfile(capacity: number) {
  const positions: number[] = [], colors: number[] = [], zones: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  function vertex(x: number, y: number, z: number, zone: number, tint: number) {
    positions.push(x, y, z);
    color.setHex(tint); colors.push(color.r, color.g, color.b); zones.push(zone);
  }
  // 輪郭を断面でつなぐ。前後の厚みを別々に指定し、顎や肩を丸める。
  function loft(zone: number, tint: number, rows: Ring[], x = 0, n = 12) {
    const start = zones.length;
    for (const [j, [y, radius, front, back]] of rows.entries()) {
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n, ca = Math.cos(a);
        vertex(x + radius * Math.sin(a), y, (front + back + (front - back) * ca) / 2, zone, tint);
        if (!j) continue;
        const k = start + (j - 1) * n, p = k + i, q = k + (i + 1) % n;
        indices.push(p, q, p + n, q, q + n, p + n);
      }
    }
  }
  // 正面の襟・眉・目のような薄い部品。
  function patch(zone: number, tint: number, points: number[][]) {
    const start = zones.length;
    for (const [x, y, z] of points) vertex(x, y, z, zone, tint);
    for (let i = 2; i < points.length; i++) indices.push(start, start + i - 1, start + i);
  }
  loft(CLOTH, 0xffffff, [
    [.777,.01,.02,0], [.788,.197,.158,-.135], [.98,.169,.14,-.11], [1.18,.193,.168,-.098],
    [1.275,.222,.142,-.091], [1.32,.185,.125,-.072], [1.366,.088,.102,-.037], [1.37,.014,.048,.02],
  ]);
  loft(FIXED, 0xdec1ab, [[1.333,.066,.107,-.02], [1.448,.054,.1,-.009]], 0, 8);
  loft(FIXED, 0xc5c6c6, [[1.346,.081,.106,-.024],[1.364,.076,.114,-.033],[1.38,.071,.109,-.024]], 0, 8);
  patch(LINING, 0xe6e9e4, [[-.079,1.347,.116], [0,1.184,.175], [.079,1.347,.116]]);
  for (const s of [-1, 1]) {
    const lapel = [[s*.084,1.36,.109], [s*.131,1.3,.127], [s*.098,1.283,.138],
      [s*.122,1.256,.141], [0,1.145,.176]];
    patch(LAPEL, 0xd8dfeb, s < 0 ? lapel : lapel.reverse());
    const collar = [[s*.067,1.376,.104], [s*.092,1.305,.135], [s*.013,1.329,.133]];
    patch(LINING, 0xfcf8f0, s < 0 ? collar : collar.reverse());
  }
  // 顔の幅は頬骨で最大になり、顎からこめかみに向かって前後位置も変わる。
  loft(FACE, skin, [
    [1.409,.016,.123,.085], [1.438,.067,.144,.009], [1.49,.087,.152,-.026],
    [1.54,.096,.151,-.05], [1.594,.091,.143,-.052], [1.618,.03,.091,.008],
  ], 0, 12);
  loft(FACE, 0xcc9673, [[1.478,.005,.152,.141],[1.489,.016,.17,.143],[1.535,.007,.153,.134]], 0, 6);
  for (const s of [-1, 1]) {
    loft(FACE, 0xc99073, [[1.468,.003,.047,.032],[1.503,.014,.068,.012],[1.528,.003,.051,.037]], s*.09, 5);
    const x = s*.038;
    for (const [y, w, h, shade] of [[1.524,.011,.004,0x3c302c],[1.545,.017,.003,0x64483d]]) {
      const az = .147 + w * .38 * s, bz = .147 - w * .38 * s;
      patch(FACE, shade, [[x-w,y,az],[x,y-h,.148],[x+w,y,bz],[x,y+h,.148]]);
    }
  }
  patch(FACE, 0x955d52, [[-.018,1.46,.15],[0,1.455,.151],[.018,1.46,.15],[0,1.461,.151]]);
  // つむじを片側に寄せる。後ろ髪だけを伸ばし、襟に沿う短髪とボブを描き分ける。
  const top = zones.length;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a);
    const rim = 1.521 + c * .068 + .013 * Math.sin(3 * a) + .005 * Math.sin(7 * a);
    const r = [1.025,1.06,.82,.016][j];
    vertex(.103 * s * r + .003 * j, [rim, 1.603 + c * .014, 1.657 + s * .005, 1.677][j],
      .041 + c * .119 * r, j === 0 ? FRINGE : HAIR, j < 2 ? hair : 0x453730);
    if (j) {
      const p = top + 16 * (j - 1), u = p + i, v = p + (i + 1) % 16;
      indices.push(u, v, u + 16, v, v + 16, u + 16);
    }
  }
  loft(BAG, 0x463930, [[.89,.03,-.17,-.171],[.907,.137,-.078,-.249],[1.182,.145,-.073,-.248],
    [1.262,.103,-.084,-.198],[1.268,.014,-.111,-.113]], 0, 8);
  for (const s of [-1,1]) loft(BAG, 0x453d36, [[1.016,.013,.101,.077],[1.178,.017,.15,.104],
    [1.292,.019,.131,.088],[1.344,.019,.089,-.038],[1.30,.019,-.04,-.118],[1.179,.018,-.08,-.136]], s*.126, 6);

  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mesh.setAttribute('commuterZone', new THREE.Float32BufferAttribute(zones, 1));
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  mesh.setAttribute('commuterPose', pose);
  mesh.setIndex(indices); mesh.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  // 顔だけを首中心に回転する。同じ変形を影にも適用し、荷物のない人にその影を残さない。
  for (const mat of [material, depth]) {
    mat.customProgramCacheKey = () => 'commuter-profile-v1';
    mat.onBeforeCompile = shader => {
      shader.vertexShader = `
        attribute vec4 commuterPose;
        attribute float commuterZone;
        vec3 commuterLook(vec3 p) {
          vec2 a = commuterPose.xy;
          p.yz = mat2(cos(a.y), sin(a.y), -sin(a.y), cos(a.y)) * p.yz;
          p.xz = mat2(cos(a.x), -sin(a.x), sin(a.x), cos(a.x)) * p.xz;
          return p;
        }
      ` + shader.vertexShader.replace('#include <color_vertex>', `
        #include <color_vertex>
        if (commuterZone > 0.5 && commuterZone != 6.) vColor.xyz = color;
        if (commuterZone > 2.5 && commuterZone < 4.5) vColor.xyz *= .54 + .84 * commuterPose.z;
      `).replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        if (commuterZone >= 2. && commuterZone <= 4.) objectNormal = commuterLook(objectNormal);
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        if (commuterZone >= 2. && commuterZone <= 4.) {
          if (commuterZone == 4.) transformed.y -= commuterPose.z * (1. - smoothstep(.04, .137, position.z)) * .081;
          vec3 pivot = vec3(0., 1.408, .035);
          transformed = pivot + commuterLook(transformed - pivot);
        }
        if ((commuterZone == 5. && commuterPose.w < .5) ||
            (commuterZone >= 6. && commuterPose.w > .5)) transformed = vec3(0., 1., 0.);
      `);
    };
  }
  return { mesh, material, depth, pose };
}
