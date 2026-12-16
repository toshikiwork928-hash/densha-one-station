// 空港線の景観用。281系の白い高運転台と225系5000番台の銀色3扉を手続き生成。
// 南海の車両選択や種別には登録しない。数値はゲーム内の車体長・軌道に合わせた近似。
import * as THREE from 'three';
import { GeoBatch } from '../batch';
import { JR_CAR_LENGTH, jrCars, type JrType } from '../airport-jr-plan';
import { registerSceneryCar, type TrainCar } from '../train-models';
import { applySlant, slantZ } from './c1000';
import {
  addCrossArm, addEndWall, addSingleArm, addUnderfloor, adder, curvedCab, envMap, faceSheet,
  paintDoor, roundRings, shellGeo, sideSheet, Y0, type SheetMaps, type V2,
} from './common';

const LB = JR_CAR_LENGTH - .5, Z = LB / 2, HW = 1.44, TOP = 3.86;
const blue = '#253b79', racing = '#3977b1', white = '#f1f3f1', charcoal = '#2a313d';
const half: V2[] = [[1.32, Y0], [1.42, 1.45], [HW, 1.85], [HW, 2.455], [HW, 3.25],
  [1.40, 3.52], [1.28, 3.68], [.92, 3.79], [.48, 3.84], [0, TOP]];

function paintSide(haruka: boolean, cab: boolean, open: boolean) {
  const s = sideSheet(LB, TOP, 1536, 224);
  const grey = s.c.createLinearGradient(0, 0, 0, s.H);
  grey.addColorStop(0, '#bdc3ca'); grey.addColorStop(.4, '#f1f2f1'); grey.addColorStop(1, '#a8aeb8');
  s.base(haruka ? white : grey, haruka ? .32 : .43, haruka ? .1 : .63);
  s.rect(-Z, Z, 3.61, TOP, haruka ? blue : '#8d949e', .51, .27);
  if (haruka) {
    s.rect(-Z, Z, 1.05, 1.27, blue, .37, .17);
    s.rect(-Z, Z, 1.27, 1.31, '#526fb1');
    s.rect(-Z, Z, 3.44, 3.6, blue);
    s.rect(-Z, Z, 3.39, 3.43, '#7397be');
    // 連続した濃色の窓帯。出入口は客室端の片開き扉。
    const a = cab ? -6.75 : -8.36, b = 7.12, n = cab ? 7 : 8;
    s.rect(a - .11, b + .11, 1.9, 2.9, '#292e35', .21, .13, .09);
    for (let i = 0; i < n; i++) {
      const dz = (b - a) / n, x = a + i * dz;
      s.glass(x + .03, x + dz - .03, 1.98, 2.82, '', .045, ['#65747b', '#28364a']);
    }
    paintDoor(s, 8.56, .95, 3.15, [1.94, 2.88], white, false, false, .22);
    if (open) s.glass(8.1, 9, 1.2, 3.13, '#8b9296', .02);
    if (cab) {
      s.rect(-Z, -7.83, 2.25, 3.56, charcoal);
      s.cabGlass(-9.46, -7.97, 2.39, 3.44, '', .1);
      paintDoor(s, -7.31, .68, 3.1, [2.2, 2.96], white, false, false, .25);
    }
    // 無地の旧塗装をイメージし、広告ラッピングやロゴは使わない。
    s.rect(7.52, 8.17, 3, 3.2, '#20242b', .34, .2, .02);
  } else {
    s.rect(-Z, Z, 3.05, 3.19, '#506779');
    s.rect(-Z, Z, 1.53, 1.86, '#99b2c4');
    for (let z = -Z; z < Z; z += .30) {
      s.rect(z, z + .14, 1.53, 1.70, racing);
      s.rect(z + .14, z + .30, 1.70, 1.86, racing);
    }
    s.rect(-Z, Z, 1.47, 1.54, '#274f77');
    for (const z of [-6.45, 0, 6.45]) paintDoor(s, z, 1.31, 3.12, [1.95, 2.88], '#bdc4ca', open, true);
    for (const z of [-3.225, 3.225]) {
      s.glass(z - 1.98, z + 1.98, 1.93, 2.97, charcoal, .04, ['#648083', '#31424d']);
      for (const d of [-.72, .72]) s.rect(z + d - .03, z + d + .03, 1.92, 2.99, '#444d51');
    }
    s.glass(7.6, 9.57, 1.93, 2.97);
    if (!cab) s.glass(-9.57, -7.6, 1.93, 2.97);
    else {
      s.rect(-Z, -8.88, 1.78, 3.53, '#34363b');
      s.cabGlass(-9.57, -8.95, 2.05, 3.3, '', .07);
      paintDoor(s, -8.14, .69, 3.1, [2.1, 2.93], '#c2c6c6', false, false);
    }
    s.rect(4.24, 5.39, 3.1, 3.35, '#1d2226', .33, .05, .02);
    s.rect(4.3, 4.69, 3.13, 3.32, racing);
  }
  if (cab) s.emit(-Z, -6.8, 1.2, TOP, '#000');
  return s.textures();
}

function paintCab(haruka: boolean, destination: string, coupled: boolean) {
  const s = faceSheet(HW, TOP, 384, 384);
  s.base(haruka ? white : '#b9bec2', .35, haruka ? .15 : .5);
  if (haruka) {
    s.rect(-HW, HW, 3.43, TOP, blue);
    s.rect(-HW, HW, 1.05, 1.27, blue);
    s.rect(-HW, HW, 2.16, 3.56, charcoal, .34, .12, .16);
    for (const d of [-1, 1]) {
      s.cabGlass(d * .45, d * 1.28, 2.28, 3.49, '', .06, ['#456070','#171f28']);
      s.rect(d * .69, d * 1.17, 1.53, 1.77, '#393d42', .27, .2, .07);
      s.line(d * .53, 2.27, d * 1.03, 2.66, '#0f131a', 3);
    }
    s.rect(-.39, .39, 1.1, 3.57, '#9fa9b4', .46, .16, .05);
    s.rect(-.37, .37, 1.12, 3.56, white, .3, .12, .04);
    s.cabGlass(-.31, .31, 2.27, 3.48, '#303642', .05);
    s.rect(-.37, .37, 1.13, 1.27, blue);
  } else {
    s.rect(-HW, HW, 1.75, TOP, '#333841');
    for (const d of [-1, 1]) {
      s.cabGlass(d * .38, d * 1.27, 1.94, 3.17, '', .08, ['#40535f','#1d2932']);
      s.rect(d * .41, d * 1.18, 3.19, 3.47, '#151a20', .3, .2, .035);
      s.rect(d * .56, d * 1.26, 1.62, 1.97, charcoal, .35, .1, .12);
      s.line(d * .51, 1.99, d * 1.07, 2.44, '#161c21', 3);
    }
    s.rect(-.36,.36,1.16,3.55,'#a9afb5', .35,.55,.04);
    s.cabGlass(-.28, .28, 1.87, 3.19, '#282f36', .04);
    s.rect(-HW, HW, 1.43, 1.58, racing);
    s.rect(-HW, HW, 1.4, 1.43, '#274b6c');
    if (!coupled) {
      s.rect(.46, 1.14, 3.21, 3.45, '#1f6094', .4, .25, .01);
      s.text('関空快速', .8, 3.34, .146, '#ffffff');
      s.text(destination, -.8, 3.34, .145, '#fff2d1');
    }
  }
  s.emit(-HW, HW, Y0, TOP, '#000');
  return s.textures();
}

/** 材質・外板は同一編成で共用。車体寸法はコースのカーブ上でも全車の台車をレールへ合わせる。 */
export function createJrTrain(type: JrType, toKix: boolean, destination: string, renderer: THREE.WebGLRenderer) {
  const haruka = type === 'haruka', n = jrCars(type);
  const group = new THREE.Group();
  group.name = haruka ? 'oncoming-jr-haruka' : 'oncoming-jr-rapid';
  const metal = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.52, metalness:.22});
  const lamps = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const sheet = (id: string, paint: () => SheetMaps) => {
    if (!materials.has(id)) {
      const m = paint();
      materials.set(id, new THREE.MeshStandardMaterial({
        map:m.map, metalnessMap:m.rm, roughnessMap:m.rm, roughness:1, metalness:1, envMap:envMap(renderer),
        emissive:0xffe9c4, emissiveMap:m.emissive,
      }));
    }
    return materials.get(id)!;
  };
  const sl = { hw:HW, ytop:TOP, depth:haruka ? .45 : .18, bow:haruka ? .28 : .16 };
  const radius = haruka ? .23 : .14;
  const cabShell = shellGeo(half, [...roundRings(-Z, radius, 1), {z:-Z + 1.1, inset:0}, {z:Z, inset:0}], TOP, LB);
  applySlant(cabShell, -Z, sl);
  const midShell = shellGeo(half, [{z:-Z, inset:0}, {z:Z, inset:0}], TOP, LB);
  const face = curvedCab(half, radius, TOP, HW, (x, y) => -Z + slantZ(sl, x, y));
  const cars: TrainCar[] = [];
  const hardware = new Map<string, THREE.Object3D>();
  for (let i = 0; i < n; i++) {
    const no = toKix ? i + 1 : n - i, joined = haruka && (no === 6 || no === 7);
    const cab = i === 0 || i === n - 1 || joined;
    const flip = i === n - 1 || (joined && (toKix ? no === 6 : no === 7));
    const pan = haruka ? [2, 5, 8].includes(no) : [2, 4].includes(no);
    const object = new THREE.Group(), body = new THREE.Group();
    object.name = (haruka ? 'jr281-' : 'jr225-') + no;
    if (flip) body.rotation.y = Math.PI;
    const createSide = (open: boolean) => sheet('side' + cab + open, () => paintSide(haruka, cab, open));
    const closed = createSide(false);
    const shell = new THREE.Mesh(cab ? cabShell : midShell, [closed, closed]);
    shell.name = 'train-shell'; body.add(shell);
    if (cab) body.add(new THREE.Mesh(face, sheet('face' + joined, () => paintCab(haruka, destination, joined))));
    const key = [cab, pan, i === 0, i === n - 1].join('.');
    if (!hardware.has(key)) {
      const b = new GeoBatch(), add = adder(b), lamp = adder(b, 'lamp'), parts = new THREE.Group();
      addUnderfloor(b, LB, cab ? 'head' : pan ? 'pan' : 'mid', {frame:0x3d434a, equip:0x636a73, bogie:0x424646});
      addEndWall(b, Z, half, TOP, HW, 0xa8aeb4);
      if (!cab) addEndWall(b, -Z, half, TOP, HW, 0xa8aeb4);
      else {
        add(0,.83,-Z+.25,2.46,.54,.52,haruka ? 0x294171 : 0x88939e);
        add(0,.81,-Z+.07,.62,.31,.49,0x33383c);
        const y = haruka ? 1.65 : 1.81;
        for (const d of [-1,1]) {
          const x = d * .91, z = -Z + slantZ(sl, x, y);
          add(x, y, z-.028, .46,.17,.09,0x343740,0,d * -.17);
          for (const dx of [-.103, .103]) {
            const x0 = x + dx;
            const lit = i === 0 || (i === n - 1 && d * dx > 0);
            (lit ? lamp : add)(x0, y, -Z+slantZ(sl,x0,y)-.087, .123,.106,.05,
              i === 0 ? 0xfff5d8 : lit ? 0xff2416 : 0x7a8490);
          }
        }
        if (haruka) {
          add(0,3.8,-Z+1.05,.82,.28,.94,0x314572,.13);
          (i === 0 ? lamp : add)(0,3.8,-Z+.565,.45,.12,.06,i === 0 ? 0xfff7df : 0x485366);
        }
      }
      for (const z of [-3.1, 3.1]) {
        add(0,TOP+.055,z,1.69,.24,3.54,0x969ea6);
        for (let j = -6; j <= 6; j++) add(0,TOP+.18,z+j*.215,1.29,.026,.098,0x596269);
      }
      if (pan) (haruka ? addCrossArm : addSingleArm)(b, 6.8, TOP);
      b.build({paint:metal, lamp:lamps}, parts);
      hardware.set(key, parts);
    }
    body.add(hardware.get(key)!.clone());
    object.add(body); group.add(object);
    let previous = '';
    cars.push({ object, length: JR_CAR_LENGTH, setDoors(open, side) {
      const current = open ? side ?? 'both' : 'closed';
      if (previous === current) return;
      previous = current;
      const opened = open ? createSide(true) : closed;
      const l = open && side !== 'R' ? opened : closed, r = open && side !== 'L' ? opened : closed;
      shell.material = flip ? [l, r] : [r, l];
    } });
    registerSceneryCar(object);
  }
  return { cars, group, lights(night: number) {
    for (const mat of materials.values()) {
      mat.emissiveIntensity = night;
      mat.envMapIntensity = .74 - night * .54;
    }
  } };
}
