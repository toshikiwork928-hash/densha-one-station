// 北部区間の施設の中心・向き・低層棟の外形は沿線データ（© OpenStreetMap contributors）に合わせる。
import * as THREE from 'three';
import { emitParkedCar } from './parked-car';
import type { LandmarkModel, LandmarkSite } from './station-landmark';
import { basePart, GeoBatch, M, P } from './batch';

export const northSites: LandmarkSite[] = [
  { routeId: 'shiokaze', kind: 'sakai-hotel', s: 10704.3, lat: -128.7, angle: -5, width: 48, depth: 103 },
  { routeId: 'shiokaze', kind: 'sakai-platplat', s: 10812.1, lat: 68, angle: -5, width: 68, depth: 140, keepRoads: false },
  { routeId: 'namba', kind: 'sakai-hotel', s: 112.1, lat: -128.8, angle: -1, width: 48, depth: 103 },
  { routeId: 'namba', kind: 'sakai-platplat', s: 208.6, lat: 75, angle: -1, width: 68, depth: 140, keepRoads: false },
  // ブランズタワー羽衣。OSMの中心 (4997.6,30.2) から長辺方向に約4m北へ寄せ、
  // 線路をくぐる歩道の取付部（s=4979.1）を塞がない。駅前の道路・連絡デッキは残す。
  { routeId: 'shiokaze', kind: 'hagoromo-tower', s: 5001.5, lat: 31, angle: 12, width: 22.2, depth: 35 },
  { routeId: 'shiokaze', kind: 'hagoromo-deck', s: 5049.25, lat: 40.3, angle: 16.75, width: 4.4, depth: 14.9 },
  { routeId: 'shiokaze', kind: 'takaishi-appla', s: 3261.8, lat: 104.6, angle: -10, width: 89, depth: 95 },
  { routeId: 'kishiwada', kind: 'kishiwada-keirin', s: 2923.5, lat: 107.6, angle: 0, width: 192, depth: 310, keepRoads: false },
];

function box(batch: GeoBatch, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
  batch.add('body', P.boxB, M(x, y, z, 0, w, h, d), color);
}

function sakaiHotel(b: GeoBatch): void {
  box(b, 0, 0, 0, 47.7, 15, 102.5, 0xc1b7aa);
  box(b, 0, 15, 0, 48, 1.1, 103, 0xd5cebf);
  box(b, 0, 16, 0, 33.4, 75, 56.4, 0xe2dbce);
  for (let y = 18; y < 90; y += 3.25) {
    box(b, 0, y, 0, 33.7, 1.4, 56.7, 0x587078);
  }
  for (const x of [-16.9, 16.9]) {
    for (let z = -26; z <= 27; z += 5.3) box(b, x, 16, z, .45, 75, .55, 0xdcd5cb);
  }
  box(b, 0, 91, 0, 34, 1.2, 57, 0xbcb8af);
  box(b, 0, 92.2, -3, 19, 3.7, 37, 0x9c9d98);
}

// 高架の外側に張り出す1番線に合わせ、東側へ12m寄せて棟の幅を68mに収める。
function platplat(b: GeoBatch): void {
  box(b, 0, 0, 0, 68, 12.5, 140, 0xd8d0c3);
  box(b, -34.1, 1, 0, .3, 6.7, 127, 0x66818c);
  // 上部の二層は開放式駐車場。柱の間から内部の暗がりが見える。
  box(b, 0, 12.5, 0, 64, 7.7, 136, 0x535b5d);
  for (const y of [12.5, 16.4, 20.3]) box(b, 0, y, 0, 68, 1, 140, 0xc8c4bb);
  for (const x of [-33, 33]) {
    for (let z = -67; z <= 67; z += 9.5) box(b, x, 12.5, z, .8, 8, 1, 0xdad6ca);
  }
  box(b, 0, 21.3, 0, 66.5, .12, 138.5, 0x777a78);
  for (let z = -61; z <= 62; z += 3.3) {
    for (const x of [-25, 25]) box(b, x, 21.44, z, 4.8, .05, .12, 0xdedcd2);
  }
}

/**
 * 羽衣駅東側の再開発棟。高石市の事業概要（地上23階・塔屋2階・最高約79m）と
 * 大阪府の竣工写真をもとに、商業2層、連続バルコニー、縦枠、塔屋を作り分ける。
 * https://www.city.takaishi.lg.jp/kakuka/doboku/ekishuhen/shigaitisaikaihatsu/hagoromosaikaihatsu/1569896884510.html
 * https://www.pref.osaka.lg.jp/documents/2060/hagoromoekimae_gaiyou_1.pdf
 * 局所 -X が南海側、-Z が浜寺公園側。窓明かりは実行ごと・方向ごとに変えない。
 */
function hagoromoTower(b: GeoBatch): void {
  const porcelain = 0xedece4, stone = 0xc6c3b8, frame = 0x535c62, glass = 0x4f646e;
  const pane = (x: number, y: number, z: number, ry: number, w: number, h: number, lamp: boolean, tone: number) =>
    b.add(lamp ? 'lit' : 'body', P.plane, M(x, y, z, ry, w, h, 1), tone);

  // 商業棟。南海側は既存の連絡デッキ（地上6.5m）を通すため壁を後退させ、出入口に踊り場を設ける。
  box(b, 1, -.3, 0, 18.6, 10.3, 34, 0x857a70);
  for (const sd of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      const z = i * 3.65;
      pane(1 + sd * 9.34, 2.65, z, sd * Math.PI / 2, 3.3, 3.95, i % 3 !== 0, i % 3 ? 0xffebcd : glass);
      pane(1 + sd * 9.34, 7.94, z, sd * Math.PI / 2, 3.28, 2.76, i % 2 === 0, i % 2 ? glass : 0xe0edfb);
    }
    for (let i = -2; i <= 2; i++) {
      pane(1 + i * 3.3, 2.65, sd * 17.05, sd < 0 ? Math.PI : 0, 3, 3.95, true, 0xffe7bb);
      pane(1 + i * 3.3, 7.94, sd * 17.05, sd < 0 ? Math.PI : 0, 3, 2.76, false, glass);
    }
  }
  box(b, 1, 4.8, 0, 19.2, .52, 34.7, stone);
  box(b, -9.6, 6.03, 0, 2.8, .47, 27, stone);
  box(b, -9.6, 9.37, 0, 3, .35, 27, porcelain);
  box(b, .65, 9.73, 0, 20.1, .57, 34.8, frame);

  // 3〜23階。奥まった掃き出し窓の手前に乳白ガラスとスラブ小口を回す。
  const base = 10.3, roof = base + 21 * 3;
  box(b, 0, base, 0, 15.6, roof - base, 29, 0x505961);
  for (let floor = 0; floor < 21; floor++) {
    const y = base + floor * 3;
    box(b, 0, y, 0, 19.5, .36, 32.9, porcelain);
    box(b, 0, y + .36, 0, 19.15, .85, 32.55, floor >= 18 ? 0x8b9fa8 : 0xb7c7ca);
    box(b, 0, y + 1.21, 0, 19.28, .09, 32.68, stone);
    for (const sd of [-1, 1]) {
      for (let col = -4; col <= 4; col++) {
        const seed = (floor * 37 + (col + 5) * 17 + sd * 4) % 23, lit = seed < 8;
        pane(sd * 7.84, y + 2.02, col * 3.2, sd * Math.PI / 2, 2.79, 1.57,
          lit, lit ? (seed < 5 ? 0xffdfaa : 0xd4e5ef) : (seed < 14 ? 0x79868b : glass));
      }
      for (let col = -2; col <= 2; col++) {
        const lit = (floor * 7 + (col + 4) * 3 + sd * 2) % 11 < 4;
        pane(col * 3, y + 2.02, sd * 14.54, sd < 0 ? Math.PI : 0, 2.58, 1.57, lit, lit ? 0xffe3b8 : glass);
      }
    }
  }
  // 暗い縦枠と白い見付け。線路側正面に奥行きをつけ、列車からも階の区切りが見えるようにする。
  for (const sd of [-1, 1]) {
    for (const z of [-13.2, -4.8, 4.8, 13.2]) box(b, sd * 8.67, base, z, 1.95, 63, .27, stone);
    for (const z of [-11.2, 11.2]) {
      box(b, sd * 9.61, base, z, .48, 64, 1.64, frame);
      box(b, sd * 9.9, base, z + Math.sign(z) * .79, .22, 64, .29, porcelain);
    }
    box(b, 0, base, sd * 16.38, 3.1, 64.1, .56, frame);
    box(b, 0, base, sd * 16.72, .48, 64.1, .17, stone);
  }
  box(b, 0, roof, 0, 19.75, .97, 33.4, porcelain);
  box(b, 0, roof + .97, 0, 18.55, .09, 32.15, 0x8e9796);
  box(b, -.8, roof + 1.06, -1.4, 9.6, 2.77, 15.1, stone);
  box(b, -.8, roof + 3.83, -2.2, 8.4, 1.58, 10.9, frame);
  box(b, -.8, roof + 5.41, -2.2, 8.9, .29, 11.4, porcelain);
  for (const z of [-7, -3, 1, 5]) box(b, 6, roof + 1.06, z, 2.1, 1.1, 2.6, 0xb9bec1);
}

// JR東羽衣側の歩行者デッキ。地図上で別々の折れ線になっている
// (5044.1,38.7)〜(5054.4,41.9) の欠けた一径間を、両端の踊り場ごとつなぐ。
function hagoromoDeck(b: GeoBatch): void {
  box(b, 0, 5.87, 0, 4, .69, 14.8, 0xb9b7b0);
  box(b, 0, 6.56, 0, 3.8, .04, 14.6, 0x8f8d86);
  for (const sd of [-1, 1]) {
    box(b, sd * 1.92, 6.59, 0, .12, 1.05, 10.8, 0xd6d8d4);
    box(b, -sd * 1, 6.59, sd * 7.35, 2, 1.05, .12, 0xd6d8d4);
    for (const z of [-5.2, 0, 5.2]) box(b, sd * 1.91, 7.64, z, .17, 1.89, .17, 0x9fa9ac);
  }
  box(b, 0, 9.5, 0, 4.32, .22, 14.85, 0x7d8c94);
}

function appla(b: GeoBatch): void {
  // Keep the south and station faces, pull the north face back from
  // the mapped 12 m street and the rotary throat. Local -Z faces Hagoromo.
  box(b, 0, 0, 3.75, 88, 10.6, 87, 0xdacbbb);
  box(b, 8, 10.6, -3, 64, 9, 71, 0xd1c6ba);
  box(b, 15, 19.6, -14, 39, 5, 44, 0xb5b0a7);
  box(b, -30, 10.6, 4, 26, 7.6, 66, 0x66838c);
  for (let z = -27; z <= 36; z += 6) box(b, -43.2, 10.6, z, .45, 7.6, .6, 0xd4d4cb);
  box(b, -30, 18.2, 4, 28, .65, 68, 0xd9d6c9);
  box(b, -43.8, 4.5, 2, 1.6, .6, 71, 0xc6b8a8);
}

/** 直線と半円を結んだ走路。曲線部の外縁を高くしてバンクをつける。 */
function keirin(b: GeoBatch): void {
  // 第1駐車場はメインスタンドの後ろ、忠岡側。場内の通路と植栽で列を分けて見せる。
  // https://chalionkun.com/access/ の配置図に基づく概形。駐車台数と列は描画用に縮約。
  const surface = (x: number, z: number, w: number, d: number, y: number, col: number) =>
    b.add('body', P.plane, M(x, y, z, 0, w, d, 1, -Math.PI / 2), col);
  surface(0, 111, 171, 62, .09, 0x747976);
  surface(0, 83, 171, 5, .13, 0xb2afa6);
  const cars = [0xd8d9d5, 0x424947, 0x888e8d, 0xe3e4e2, 0x8a4c42, 0x4d5d71];
  for (const x of [-71, -17, 37]) {
    for (const z of [96, 113, 130]) {
      surface(x + 21, z, 43, 10.6, .12, 0x828581);
      for (let i = 0; i <= 15; i++) {
        surface(x + i * 2.8, z, .14, 10.2, .155, 0xc3c3b9);
        if (i === 15) continue;
        const seed = Math.imul(x * 919 + z * 311 + i * 47, 0x9e3779b1) >>> 8;
        if (seed % 6) continue;
        const px = x + i * 2.8 + 1.4, pz = z + (seed % 7 < 3 ? -2.55 : 2.55);
        // 第一駐車場への車路脇は空ける。逆方向の線形差でも車の鼻が車路に出ない。
        if (z === 130 && px > -64 && px < -54) continue;
        emitParkedCar(b, px, .12, pz, pz<z ? Math.PI : 0, cars[(seed >>> 9) % cars.length], false);
      }
    }
    box(b, x - 2, .08, 112.5, 1.35, .7, 43, 0x627554);
  }
  const innerRadius = (400 - 2 * 76) / (2 * Math.PI);
  const band = (offset: number, lift: number) => {
    const points: THREE.Vector3[] = [];
    for (const side of [1, -1]) {
      for (let i = 0; i <= 28; i++) {
        const a = (side === 1 ? -.5 : .5) * Math.PI + i * Math.PI / 28;
        const r = innerRadius + offset;
        points.push(new THREE.Vector3(side * 38 + r * Math.cos(a), lift * (.45 + .55 * Math.abs(Math.cos(a))), r * Math.sin(a)));
      }
    }
    return points;
  };
  const ring = (inner: THREE.Vector3[], outer: THREE.Vector3[], color: number) => {
    const vertices: number[] = [];
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      for (const p of [inner[i], outer[j], outer[i], inner[i], inner[j], outer[j]]) vertices.push(p.x, p.y, p.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    b.add('body', basePart(geo), M(0, .22, 0), color);
    geo.dispose();
  };
  const inside = band(-2, 0);
  box(b, 0, 0, 0, 179, .14, 161, 0xa8aa9e);
  ring(inside.map(() => new THREE.Vector3()), inside, 0x829d59);
  // 刈り目の帯は内周の半円に合わせて短くする。中央は空けて、走路と色を分ける。
  for (let x=-68; x<=68; x+=8.5) {
    const end = Math.max(0, Math.abs(x)+2.15-38);
    surface(x,0,4.2,2*Math.sqrt((innerRadius-5.3)**2-end**2),.25,0x789653);
  }
  ring(band(-5,.025),band(-3.1,.028),0xaaa994);
  ring(band(-3,.04),band(-2.7,.04),0xede8d9);
  ring(inside,band(0,.12),0xbd7864);
  // バンクの斜面に白線を重ねず、各帯の境界の高さを一致させる。
  const course: [number,number][] = [[0,.12],[.28,.15],[2.2,1.03],[2.48,1.16],[6.4,2.96],[6.65,3.07],[8.2,3.8],[8.6,3.9],[9.4,0]];
  const colors = [0xf4edda,0x6992a3,0xdce4df,0x5a8196,0xabcbd0,0x598296,0xe8e4d3,0xadb5b0];
  let last = band(...course[0]);
  for (let i=1;i<course.length;i++) {
    const edge = band(course[i][0],course[i][1]);
    ring(last,edge,colors[i-1]);
    last = edge;
  }
  const tilt = Math.atan(.45*(3.8-.15)/(8.2-.28));
  b.add('body',P.box,M(13,.22+.45*1.98+.04,innerRadius+4.24,0,.51,.045,8.12,-tilt),0xf3eddb);
  // 周回路の内側に小さな審判台、外側にゴール側の標識。
  box(b,13,.22,30,4.6,1.9,4.7,0xd9d7c7);
  box(b,13,2.12,30,4.4,1.42,4.5,0x385361);
  box(b,13,3.54,30,5.4,.28,5.4,0xe0ded2);
  box(b,13,.15,49.1,.32,6.3,.33,0xe1ded1);
  box(b,13,5.92,49.1,.9,.75,.35,0xb9513c);
  // 大型映像装置をバンクの反対側に立てる。
  for (const x of [-4.5, 4.5]) box(b, x, 0, -52, .75, 4.3, .75, 0x838987);
  box(b, 0, 4.3, -52, 13.5, 6, 1.1, 0x5e676a);
  box(b, 0, 4.8, -51.4, 12.4, 5, .14, 0x34454c);
  // 線路側の外周と入場門。地上を走る電車からは照明塔とこの外周が先に見える。
  box(b, -88, 0, 18, .55, 2.1, 174, 0xc3c3ba);
  box(b, -88, 0, -98, .55, 2.1, 32, 0xc3c3ba);
  for (const z of [-81, -70]) box(b, -88, 0, z, 1.1, 4.7, 1, 0x989f9d);
  box(b, -88, 4.7, -75.5, 6, .85, 14, 0xc3c9c8);
  box(b, 0, 0, 62, 79, 12, 18, 0xb5b6b1);
  box(b, 0, 12, 59, 83, 1, 27, 0xe0dfd6);
  box(b, 0, 6, 52.8, 76, 4.2, .5, 0x4d6774);
  for (let x = -36; x <= 36; x += 6) box(b, x, 6, 52.5, .45, 4.2, .6, 0xbcc2bf);
  for (let row = 0; row < 5; row++) box(b, 0, 0, 49 + row, 77, 1.1 + row * .7, 1.2, 0x889da0);
  box(b, -57, 0, -58, 31, 5.2, 13, 0xcdcabe);
  box(b, -57, 5.2, -58, 32, .55, 14, 0xa1aaa4);
  // 屋根に隠れていた観客席を道路側の入口、外壁、庇と一体で組み立てる。
  // 第1駐車場への通路（z=80以降）は空ける。芝や走路には建物を置かない。
  for (const s of [-1,1]) {
    box(b,41*s,.14,62,3.9,9.2,13.5,0xc0c2ba);
    box(b,41*s,9.34,62,4.3,.27,14,0x717e85);
    for (const y of [2.8,5.5,8.2]) box(b,42.98*s,y,62,.15,.88,11,0x425660);
  }
  for (let x=-36;x<=36;x+=6) {
    box(b,x,13,59,.28,.18,26.6,0xb7bbb8);
    box(b,x,.14,71.24,.38,11.86,.51,0xd4d1be);
    if (x===36) continue;
    for (const y of [1.06,6.55]) box(b,x+3,y,71.04,5.56,2.7,.18,0x425965);
    box(b,x+3,4.4,72.6,5.95,.33,3.55,0x5b7f8d);
    box(b,x+3,4.73,74.16,5.95,.27,.22,0xcac8ad);
  }
  for (const s of [-1,1]) {
    box(b,27*s,13,62,8.8,1.85,5.6,0x939e9e);
    for (let i=-1;i<=1;i++) box(b,27*s+i*2.68,14.85,62,2.22,.24,4.5,0x68757c);
  }
  box(b,0,11.48,45.5,83,.68,.52,0x3a6378);
  box(b,0,11.48,72.5,83,.68,.52,0x3a6378);
  for (let i=0;i<6;i++) {
    const x = -5.35 + i*1.76;
    box(b,x,6.5,-51.31,1.28,.81,.045,[0xedece5,0xb34144,0x68869d,0xe4be54,0x648554,0xd9814b][i]);
    box(b,x,5.32,-51.31,.92,.15,.045,0xe5e4d5);
  }
  for (let i=-3;i<=3;i++) {
    const x=i*7;
    box(b,x,.15,-65,.15,6.3,.15,0x8c9796);
    box(b,x+.87,4.4,-65,1.6,1.34,.14,i%2 ? 0xb95449 : 0x3e758b);
  }
  // ホームストレートの両端。投光器の背面と発光面を分け、夜も設置方向が分かるようにする。
  for (const x of [-65, 65]) {
    for (const z of [-42, 42]) {
      box(b, x, 0, z, .95, 22, .95, 0x939997);
      box(b, x, 21.5, z, 5.8, 1.9, .8, 0x707d80);
      for (let i=-2;i<=2;i++) for (let j=0;j<=1;j++)
        b.add('lit',P.boxB,M(x+i*1.08,21.64+j*.85,z-.43*Math.sign(z),0,.87,.7,.13),0xe9e5d1);
    }
  }
}

export const northModels: Record<string, LandmarkModel> = {
  'sakai-hotel': sakaiHotel,
  'sakai-platplat': platplat,
  'hagoromo-tower': hagoromoTower,
  'hagoromo-deck': hagoromoDeck,
  'takaishi-appla': appla,
  'kishiwada-keirin': keirin,
};
