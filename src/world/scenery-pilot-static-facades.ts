// 近景の住宅だけに使う外装と看板。実店舗名・住宅写真・外部画像には依存しない。
import * as THREE from 'three';
import { FONT } from '../core/config';
import { createRng } from '../core/rng';
import type { PartRange } from './batch';
import { canvasTex } from './canvas-tex';
import { SHOPS } from './town-jp';

/** 1枚の明度マップで横張り外壁・タイル壁・瓦・金属屋根を描き分ける。 */
export function envelopeMap() {
  const rng = createRng(89021);
  const map = canvasTex(512, 1024, g => {
    for (let row = 0; row < 4; row++) {
      g.save(); g.translate(0, row * 256);
      g.fillStyle = '#ecebe9'; g.fillRect(0, 0, 512, 256);
      if (row < 3) {
        const dh = [10, 8, 19][row], dw = [256, 27, 24][row];
        for (let y = 1; y < 256; y += dh) {
          const start = row === 1 && (y - 1) % (dh * 2) ? -dw / 2 : 0;
          for (let x = start; x < 512; x += dw) {
            g.fillStyle = 'rgba(65,48,42,' + rng() * (row === 2 ? .23 : .09) + ')';
            g.fillRect(x, y, dw, dh);
            g.fillStyle = row === 2 ? '#201e1aa1' : '#534d4248'; g.fillRect(x, y, row === 2 ? 2.8 : 1, dh);
            if (row === 2) { g.fillStyle = '#ffffff9c'; g.fillRect(x + 3, y, 4, dh); }
          }
          g.fillStyle = '#ffffffce'; g.fillRect(0, y, 512, 1.1);
          g.fillStyle = row === 2 ? '#272119ad' : '#45403155'; g.fillRect(0, y + 1, 512, row === 2 ? 3.6 : 1.5);
        }
      } else {
        for (let x = 0; x < 512; x += 32) {
          g.fillStyle = '#675d54aa'; g.fillRect(x, 0, 3, 256);
          g.fillStyle = '#fff'; g.fillRect(x + 3, 0, 2, 256);
        }
        for (let y = 4; y < 256; y += 84) {
          g.fillStyle = '#5d5d5550'; g.fillRect(0, y, 512, 2);
        }
      }
      // 軒下と基礎に残る陰、雨筋。垂直方向の模様は建物ごとに伸縮する。
      const shade = g.createLinearGradient(0, 4, 0, 252);
      shade.addColorStop(0, '#302c2588'); shade.addColorStop(.13, '#302c2500');
      shade.addColorStop(.78, '#302c2500'); shade.addColorStop(1, '#47413267');
      g.fillStyle = shade; g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 30; i++) {
        const x = rng() * 508;
        g.fillStyle = '#4e413413'; g.fillRect(x, 2, 1 + rng() * 6, 8 + rng() * 82);
      }
      g.restore();
    }
    // 同じバッチの窓枠やドアはUV (0,0) を参照する。横方向は繰り返しのため両端を白にする。
    g.fillStyle = '#fff'; g.fillRect(0, 1020, 512, 4);
  });
  map.colorSpace = THREE.NoColorSpace;
  map.name = 'pilot-envelope'; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4;
  return map;
}

/** 外装以外にはUVを割り振らず、形状も描画呼出しも追加しない。半精度・建物相対にしてメモリと丸め誤差を抑える。 */
export function envelopeUv(g: THREE.BufferGeometry) {
  const p = g.attributes.position, uv = new THREE.Float16BufferAttribute(p.count * 2, 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const { first, count, tag } of g.userData.partRanges as PartRange[]) {
    const x = p.getX(first), z = p.getZ(first);
    let low = Infinity, high = -Infinity, zMin = Infinity, zMax = -Infinity;
    for (let i = first; i < first + count; i++) {
      low = Math.min(low, p.getY(i)); high = Math.max(high, p.getY(i));
      zMin = Math.min(zMin, p.getZ(i)); zMax = Math.max(zMax, p.getZ(i));
    }
    const height = Math.max(.1, high - low);
    // 同じ色で作った切妻の左右の面は、同じ葺き材になるようにする。
    const color = g.attributes.color;
    const variant = Math.round((color.getX(first) + color.getZ(first)) * 255) % 2;
    for (let i = first; i < first + count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const n = b.sub(a).cross(c.sub(a)).normalize();
      if (n.y < -.1) continue;
      const flat = n.y > .999;
      const row = flat ? 3 : tag === 'roof' && n.y > .2 ? variant + 2 : height > 9 ? 1 : variant;
      const along = Math.max(.001, Math.hypot(n.x, n.z));
      for (let j = i; j < i + 3; j++) {
        const dx = p.getX(j) - x, dz = p.getZ(j) - z;
        const u = flat ? dx : (n.z * dx - n.x * dz) / along;
        const v = flat ? (zMax - p.getZ(j)) / Math.max(.1, zMax - zMin) : (high - p.getY(j)) / height;
        uv.setXY(j, u / 8, 1 - (row * 256 + 6 + v * 244) / 1024);
      }
    }
  }
  return uv;
}

// 店の正面と自販機は town-jp.ts のアトラスで同じ枠を使う。板や光源を増やさず窓の奥行きを出す。
function storeWindows(g: CanvasRenderingContext2D) {
  const rng = createRng(791458);
  const stock = ['#c98957', '#e5d4af', '#8caca6', '#bc6850', '#789191', '#a2a878'];
  for (const wood of [false, true]) {
    g.save(); g.translate(wood ? 768 : 512, 672);
    const room = g.createLinearGradient(0, 8, 0, 115);
    room.addColorStop(0, wood ? '#d7bd8d' : '#d9e4d9');
    room.addColorStop(.46, wood ? '#87634b' : '#5a7172');
    room.addColorStop(1, '#2c3031');
    g.fillStyle = room; g.fillRect(0, 0, 256, 128);
    for (const x of [13, 101, 190]) {
      g.fillStyle = wood ? '#fce2b5' : '#fbffed'; g.fillRect(x, 15, 48, 3);
    }
    const door = wood ? 56 : 151;
    // 左右の陳列棚。引き戸越しに奥まで見える部分は棚を抜く。
    for (const y of [56, 75, 94]) {
      for (let x = 8; x < 240; x += 10) {
        if (x > door - 8 && x < door + 49) continue;
        const h = 6 + Math.floor(rng() * 10);
        g.fillStyle = stock[Math.floor(rng() * stock.length)]; g.fillRect(x, y - h, 8, h);
        g.fillStyle = '#ffefcfb8'; g.fillRect(x + 1, y - h + 2, 6, 2);
        g.fillStyle = '#15232c73'; g.fillRect(x + 6, y - h, 2, h);
      }
      for (const [x, n] of [[4, door - 4], [door + 48, 203 - door]]) {
        g.fillStyle = '#292c2d'; g.fillRect(x, y, n, 5);
        g.fillStyle = wood ? '#bc956f' : '#c5cccc'; g.fillRect(x, y, n, 2);
      }
    }
    if (wood) {
      g.fillStyle = '#6a4938'; g.fillRect(0, 98, 256, 30);
      for (let x = 4; x < 256; x += 7) { g.fillStyle = '#493226'; g.fillRect(x, 98, 2, 30); }
      g.fillStyle = '#343b3d'; g.fillRect(door, 98, 48, 30);
      for (let y = 22; y <= 41; y += 3) { g.fillStyle = '#ece4c4b5'; g.fillRect(1, y, 254, 2); }
    }
    // 空の反射、日よけの影、サッシと引き手。既存の夜間照明の色をそのまま生かす。
    const gloss = g.createLinearGradient(32, 0, 68, 128);
    gloss.addColorStop(0, '#14263398'); gloss.addColorStop(.28, '#8eafc568');
    gloss.addColorStop(.48, '#bad6e175'); gloss.addColorStop(.5, '#53798655'); gloss.addColorStop(1, '#233e4f50');
    g.fillStyle = gloss; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#242e32'; g.fillRect(0, 0, 256, 9); g.fillRect(0, 122, 256, 6); g.fillRect(0, 23, 256, 4);
    for (const x of [0, 52, 103, 150, 199, 251]) {
      g.fillStyle = wood ? '#47342b' : '#26343b'; g.fillRect(x, 4, 5, 120);
      g.fillStyle = wood ? '#9d8067' : '#9aaeb9'; g.fillRect(x + 1, 5, 1, 117);
    }
    g.fillStyle = '#e1e2d3'; g.fillRect(door + 4, 62, 2, 24);
    g.fillStyle = '#ecdec3'; g.fillRect(door + 15, 54, 20, 12);
    g.fillStyle = wood ? '#9a5340' : '#488384'; g.fillRect(door + 17, 56, 16, 5);
    g.restore();
  }
}

function drinkMachines(g: CanvasRenderingContext2D) {
  const labels = ['#878e43', '#a54e3b', '#3676a4', '#dea044', '#c3cbc9', '#4a3832'];
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(i * 128, 672);
    g.fillStyle = '#233440'; g.fillRect(7, 9, 114, 130);
    for (let row = 0; row < 3; row++) {
      const y = 13 + 41 * row;
      g.fillStyle = '#d7e8ef'; g.fillRect(10, y, 108, 30);
      for (let k = 0; k < 6; k++) {
        const x = 13 + k * 18, bottle = (k + i + row) % 3 === 0;
        g.fillStyle = labels[(k + i + row * 2) % labels.length];
        g.fillRect(x, y + (bottle ? 6 : 10), 12, bottle ? 21 : 17);
        if (bottle) g.fillRect(x + 3, y + 2, 6, 6);
        g.fillStyle = '#ffffdfac'; g.fillRect(x + 1, y + 14, 10, 5); g.fillRect(x + 2, y + 10, 2, 16);
        g.fillStyle = '#1527314c'; g.fillRect(x + 9, y + 10, 3, 17);
        g.fillStyle = row === 2 ? '#ee956f' : '#70c3d6'; g.fillRect(x, y + 33, 12, 4);
      }
    }
    g.fillStyle = '#e1dfd7'; g.fillRect(74, 145, 38, 51);
    g.fillStyle = '#273134'; g.fillRect(78, 150, 20, 9); g.fillRect(79, 180, 28, 6);
    g.fillStyle = '#ae4f35'; g.fillRect(79, 166, 9, 8);
    g.fillStyle = '#373c40'; g.fillRect(13, 206, 102, 35);
    g.fillStyle = '#101820'; g.fillRect(18, 210, 92, 25);
    g.fillStyle = '#62686b'; g.fillRect(19, 211, 90, 9);
    const shell = g.createLinearGradient(0, 0, 128, 0);
    shell.addColorStop(0, '#121e2866'); shell.addColorStop(.08, '#ffffff33');
    shell.addColorStop(.34, '#ffffff00'); shell.addColorStop(.94, '#16222933'); shell.addColorStop(1, '#1d202a99');
    g.fillStyle = shell; g.fillRect(0, 0, 128, 256); g.restore();
  }
}

/** 既存の架空商店と同じ屋号・配色。枠、板金の取付ねじ、業種のマーク、退色を追加。 */
export function retailMap(original: THREE.Texture) {
  const map = canvasTex(1024, 1024, g => {
    g.drawImage(original.image as HTMLCanvasElement, 0, 0);
    storeWindows(g); drinkMachines(g);
    SHOPS.forEach(([label, background, ink], i) => {
      g.save(); g.translate(i % 2 * 512, Math.floor(i / 2) * 96);
      g.fillStyle = '#35383a'; g.fillRect(0, 0, 512, 96);
      g.fillStyle = background; g.fillRect(4, 4, 504, 85);
      g.fillStyle = ink; g.fillRect(5, 79, 502, 5);
      g.beginPath(); g.arc(49, 42, 29, 0, Math.PI * 2); g.fill();
      g.font = '700 49px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, 289, 44, 398);
      g.fillStyle = background; g.font = '800 37px ' + FONT;
      g.fillText('麦薬蕎髪洗家書茶酒歯花肉'[i], 49, 44, 44);
      const glaze = g.createLinearGradient(0, 4, 0, 88);
      glaze.addColorStop(0, '#14171962'); glaze.addColorStop(.14, '#ffffff2d'); glaze.addColorStop(1, '#51453c22');
      g.fillStyle = glaze; g.fillRect(4, 4, 504, 85);
      for (const x of [10, 502]) for (const y of [11, 74]) {
        g.fillStyle = '#17171e'; g.fillRect(x - 2, y, 5, 5);
        g.fillStyle = '#b7babb'; g.fillRect(x - 2, y - 1, 4, 4);
      }
      g.restore();
    });
  });
  map.name = 'pilot-retail';
  return map;
}
