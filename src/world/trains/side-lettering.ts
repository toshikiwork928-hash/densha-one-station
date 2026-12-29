import * as THREE from 'three';
import { type TrainKind } from '../../route/types';
import { canvasTexture, cv } from './common';
import { HALF_1000, layout1000 } from './c1000-layout';
import { layout9000 } from './c9000-layout';
import { BODY_HALF_7100 } from './c7100-cab';

const plane = new THREE.PlaneGeometry(1, 1);
const inks = new Map<string, THREE.MeshBasicMaterial>();

function ink(text: string, color: string, italic: boolean) {
  const key = [text, color, italic].join('/');
  let mat = inks.get(key);
  if (mat) return mat;
  const small = /^[89]\d{3}$/.test(text);
  const [canvas, g] = small ? cv(192, 48) : cv(512, 96);
  if (small) g.scale(192 / 512, .5);
  g.font = `${italic ? 'italic ' : ''}${text === 'NANKAI' ? 400 : 600} 76px Arial, sans-serif`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (text === 'SOUTHERN Premium') {
    g.textAlign = 'left'; g.font = '900 66px Arial, sans-serif';
    g.fillText('SOUTHERN', 8, 47, 335);
    g.fillStyle = '#fafbfa'; g.font = 'italic 800 41px Arial, sans-serif';
    g.fillText('Premium', 346, 56, 154);
  } else if (/^9\d{3}$/.test(text)) {
    g.translate(256, 49);
    g.scale(435 / g.measureText(text).width, 1.18);
    g.fillText(text, 0, 0);
  } else if (text === 'NANKAI') {
    g.translate(256, 49);
    g.scale(475 / g.measureText(text).width, 1.12);
    g.fillText(text, 0, 0);
  } else g.fillText(text, 256, 49, 492);
  mat = new THREE.MeshBasicMaterial({ map: canvasTexture(canvas, true), transparent: true, depthWrite: false });
  inks.set(key, mat);
  return mat;
}

/** 8000系の車番は外板の共有テクスチャと分離。左右両面と、運転台正面だけに表示する。 */
export function add8000Lettering(body: THREE.Group, length: number, nambaIndex: number, set: number) {
  const number = String(set + [0, 800, 850, 100][nambaIndex]);
  const head = nambaIndex === 0 || nambaIndex === 3;
  for (const side of [-1, 1]) {
    const trim = new THREE.Mesh(plane, ink(number, '#202d56', false));
    trim.name = number;
    const y = 1.296, slope = .085 / .45;
    trim.position.set(side * (1.415 - slope * (1.50 - y) + .007), y, 0);
    trim.rotation.set(Math.atan(slope), side * Math.PI / 2, 0, 'YXZ');
    trim.scale.set(.76, .162, 1);
    body.add(trim);
  }
  if (!head) return;
  const front = new THREE.Mesh(plane, ink(number, '#fafbff', false));
  front.name = 'front-' + number;
  front.rotation.y = Math.PI; front.scale.set(.67, .137, 1);
  front.position.set(-1.034, 1.866, -length / 2 - .008);
  body.add(front);
  for (const side of [-1, 1]) {
    const brand = new THREE.Mesh(plane, ink('NANKAI', '#21377e', true));
    brand.name = 'NANKAI'; brand.rotation.y = side * Math.PI / 2;
    brand.position.set(side * 1.423, 1.552, -5.523);
    brand.scale.set(.901, .221, 1);
    body.add(brand);
  }
}

/** 車番板は外板の共有シートに、左右で向きが異なる数字だけを別に置く。 */
export function add9000Number(body: THREE.Group, length: number, head: boolean, number: string) {
  const { plate } = layout9000(length, head);
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(plane, ink(number, '#23355e', false));
    decal.name = '9000-number-' + number;
    decal.rotation.y = side * Math.PI / 2;
    decal.position.set(side * 1.456, 1.417, plate);
    decal.scale.set(.68, .258, 1);
    body.add(decal);
  }
}

// 左右で別々に文字面を外へ向け、車体側面の文字を正しい向きに保つ。
export function addSideLettering(body: THREE.Group, kind: TrainKind, length: number, hasPan: boolean) {
  const mark = (text: string, color: string, z: number, y: number, width: number, height: number,
    halfWidth: number, italic = false) => {
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(plane, ink(text, color, italic));
      mesh.name = text;
      mesh.position.set(side * (halfWidth + .006), y, z * length);
      mesh.rotation.y = side * Math.PI / 2; mesh.scale.set(width, height, 1);
      body.add(mesh);
    }
  };
  if (kind === 'southern-12000') {
    // The words are one decal; separate placements reverse their order on one side.
    mark('SOUTHERN Premium', '#f4b92e', .012, 1.45, 3.7, .48, 1.45);
    mark('NANKAI', '#305996', .455, 2.45, 1.18, .29, 1.45, true);
  } else if (kind === 'southern-10000') {
    mark('NANKAI', '#e2e4de', -.221, 1.57, 1.08, .29, 1.45, true);
  } else if (kind === 'commuter-1000') {
    mark('NANKAI', '#283f73', layout1000(length,true).brand / length, 1.553, .94, .21, HALF_1000, true);
  } else if (kind === 'commuter-2000') {
    mark('NANKAI', '#253b77', -.167, 1.595, .94, .205, 1.4, true);
    mark(hasPan ? '2039' : '2189', '#293d75', 0, 1.422, .60, .14, 1.4);
  } else if (kind === 'commuter-9000') {
    mark('NANKAI', '#263d89', layout9000(length,true).brand / length, 1.51, .96, .25, 1.45, true);
  } else if (kind === 'commuter-new' || kind === 'commuter-old' || kind === 'commuter-6300') {
    const z = kind === 'commuter-new' ? -.278 : -.245;
    const y = kind === 'commuter-new' ? 1.65 : 1.54;
    mark('NANKAI', '#263d89', z, y, .96, .23, (kind==='commuter-old'||kind==='commuter-6300')?BODY_HALF_7100:1.45, true);
  } else if (kind === 'commuter-2300') {
    mark('NANKAI', '#533d46', -.13, 1.40, .91, .21, 1.37, true);
  } else if (kind === 'limited-30000') {
    mark('NANKAI', '#eee7dc', -.22, 1.50, .91, .21, 1.40, true);
  } else if (kind === 'limited') {
    mark('rapi:t', '#ced4d8', .38, 2.58, .75, .22, 1.42);
  }
}
