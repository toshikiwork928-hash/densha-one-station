// 車体間の貫通幌。編成の外端には付けず、両方の車体の姿勢に追従する。
// 車体側の貫通扉・幌受けは形式別モデルのまま、ここでは接続している幌と連結器だけを描く。
import * as THREE from 'three';
import type { TrainKind } from '../../route/types';

type Family = TrainKind | 'jr281' | 'jr225';
export interface GangwayCar {
  object: THREE.Object3D;
  length: number;
  family: Family;
  // 先頭車同士の連結なのか、扉の位置が平らな中間妻面なのかを別々に扱う。
  frontCab?: boolean;
  rearCab?: boolean;
  face?: THREE.BufferGeometry;
}
type Style = readonly [width: number, bottom: number, top: number, radius: number, color: number];
const fixed: Record<Family, Style> = {
  'commuter-new': [.98, 1.15, 3.23, .15, 0x3a3e40],
  'commuter-old': [.96, 1.16, 3.25, .14, 0x42413e],
  'commuter-7100-restored': [.96, 1.16, 3.25, .14, 0x42413e],
  'commuter-6300': [.95, 1.16, 3.24, .14, 0x3e403c],
  'commuter-1000': [.98, 1.14, 3.25, .16, 0x393c3c],
  'commuter-2000': [.91, 1.13, 3.17, .16, 0x3a3c3d],
  'commuter-2300': [.95, 1.14, 3.19, .15, 0x3c3f40],
  'commuter-8000': [.98, 1.16, 3.24, .15, 0x3b3f41],
  'commuter-9000': [.96, 1.16, 3.24, .13, 0x393a36],
  'southern-10000': [.96, 1.13, 3.26, .16, 0x424140],
  'southern-12000': [.98, 1.15, 3.24, .16, 0x3b3c3c],
  'limited-30000': [.94, 1.12, 3.19, .15, 0x383a3b],
  limited: [1.02, 1.17, 3.27, .18, 0x313740],
  jr225: [1.03, 1.16, 3.23, .13, 0x3a3d39],
  jr281: [1.01, 1.18, 3.39, .10, 0x41474a],
};
// 7100形の前面同士は、写真に見える少し細い布幌。四本の横帯と丸い折り山。
const classicCab = new Set<Family>(['commuter-old', 'commuter-7100-restored', 'commuter-6300']);
const noCabPassage = new Set<Family>(['jr281', 'limited', 'limited-30000']);
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .89, metalness: .045 });
const rayMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const ray = new THREE.Raycaster();
const rayMesh = new THREE.Mesh(new THREE.BufferGeometry(), rayMaterial);
const mountCache = new WeakMap<THREE.BufferGeometry, Map<string, Float32Array>>();
const vertsPerRing = 24; // 4 × (corner arc + 3 side subdivisions)
/** Rounded rectangle, CCW in x/y. The straight sides have nodes for fabric straps. */
function section(style: Style, scale: number) {
  const [w, y0, y1, rad] = style;
  const hw = w * .5, hh = (y1 - y0) * .5, cy = (y0 + y1) * .5;
  const section: [number, number][] = [];
  for (let j = 0; j < 4; j++) {
    const sx = j === 0 || j === 3 ? 1 : -1, sy = j < 2 ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const phi = (j + k / 2) * Math.PI / 2;
      section.push([(sx * (hw - rad) + rad * Math.cos(phi)) * scale,
        cy + (sy * (hh - rad) + rad * Math.sin(phi)) * scale]);
    }
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      section.push([(j % 2 === 0 ? sx * (hw - rad) * (1 - 2 * t) : sx * hw) * scale,
        cy + (j % 2 === 0 ? sy * hh : sy * (hh - rad) * (1 - 2 * t)) * scale]);
    }
  }
  return section;
}

const ringRecipe = [
  [0, .98, .92], [.055, .99, .83], [.092, .87, .72],
  [.151, 1, 1.11], [.221, .86, .79], [.286, 1.02, 1.12],
  [.354, .86, .77], [.421, 1.02, 1.06], [.5, .855, .74],
  [.579, 1.02, 1.04], [.646, .86, .77], [.714, 1.02, 1.12],
  [.779, .86, .79], [.849, 1, 1.10], [.908, .87, .73],
  [.945, .99, .86], [1, .98, .92],
] as const;
type PleatRecipe = readonly (readonly [number, number, number])[];
// Fabric folds have visibly rounded crowns rather than sharp rubber ridges.
// Extra shoulder points are only present on coupled Nankai cab joints.
const fabricRecipe: PleatRecipe = ringRecipe.flatMap(([z, radius, tone], i): PleatRecipe =>
  i > 1 && i < ringRecipe.length - 2 && radius >= 1
    ? [[z - .018, radius - .028, tone * .93], [z, radius + .015, tone],
      [z + .018, radius - .028, tone * .92]]
    : [[z, radius, tone]]);
const sectionCoords = new Map<string, ReturnType<typeof section>>();
const rgb = new THREE.Color(), rgbEnd = new THREE.Color();
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), v = new THREE.Vector3();
const align = new THREE.Vector3(0, 0, 1);

// One shared strap atlas: narrow dark lines (rather than black grooves), plus
// low contrast textile mottling on the fabric row. Other profiles are plain rubber.
const clothData = new Uint8Array(4 * 128 * 4);
for (let y = 0; y < 128; y++) for (let x = 0; x < 4; x++) {
  const seam = Math.min(...[10, 44, 79, 106].map(s => Math.abs(s-y)));
  // Stitch line is darker than the side itself, with a fine woven edge.
  const value = x <= 1 ? 255 : seam <= 1 ? 62 : seam <= 2 ? 144 :
    232 + ((x * 17 + y * 13 + (y*y)%11) % 23);
  const o = (y * 4 + x) * 4;
  clothData.set([value, value, value, 255], o);
}
const cloth = new THREE.DataTexture(clothData, 4, 128);
cloth.name = 'gangway-pleat-straps';
cloth.magFilter = THREE.LinearFilter;
cloth.minFilter = THREE.LinearMipmapLinearFilter;
cloth.generateMipmaps = true;
cloth.needsUpdate = true;
material.map = cloth;

function mount(car: GangwayCar, endpoint: ReturnType<typeof section>, atFront: boolean, cab: boolean) {
  const z = (car.length - .5) * .5;
  const minimal = new Float32Array(vertsPerRing).fill(z - .015);
  if (!cab || !car.face) return minimal;
  // Sample the actual cab geometry so differing fold angles, windscreen rake
  // and grille recesses do not leave the rubber mounting edge floating.
  let cache = mountCache.get(car.face);
  if (!cache) { cache = new Map(); mountCache.set(car.face, cache); }
  const key = car.family + ':' + atFront + ':' + z;
  const cached = cache.get(key);
  if (cached) return cached;
  rayMesh.geometry = car.face;
  for (const [i, [x, y]] of endpoint.entries()) {
    ray.ray.origin.set(atFront ? x : -x, y, -z - .8);
    ray.ray.direction.copy(align);
    const found = ray.intersectObject(rayMesh, false)[0];
    if (found && found.point.z < -z + .6) minimal[i] = -found.point.z - .018;
  }
  cache.set(key, minimal);
  return minimal;
}

interface Link {
  ahead: THREE.Object3D;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  lod: THREE.LOD;
  worldOffset: THREE.Vector3;
  orientation: THREE.Quaternion;
  endA: Float32Array;
  endB: Float32Array;
  recipe: PleatRecipe;
}
const links = new WeakMap<THREE.Object3D, Link>();

/** A connector is created only for an actual adjacent pair in this consist. */
export function addIntercarGangways(cars: readonly GangwayCar[]) {
  for (let i = 1; i < cars.length; i++) {
    const a = cars[i - 1], b = cars[i];
    const cabA = !!a.rearCab, cabB = !!b.frontCab;
    const connected = !(cabA && noCabPassage.has(a.family) || cabB && noCabPassage.has(b.family));
    // The Nankai 8300+1000 cab joint also uses folded fabric with straps.
    const fabric = connected && cabA && cabB && !a.family.startsWith('jr') && !b.family.startsWith('jr');
    const styleOf = (c: GangwayCar, cab: boolean): Style => {
      const s = fixed[c.family];
      // 1002Fの中間妻には灰色、1032Fと運転台間には暗い幌。先頭の段差に沿う丈を選ぶ。
      if (c.family === 'commuter-1000') {
        if (cab) return [.96,1.17,3.17,.15,0x393c3c];
        const unit = c.object.userData.fleetUnit;
        if (unit === '1002F' || unit === '1001F') return [.98,1.13,3.07,.15,0x798188];
        return [.98,1.13,3.07,.15,s[4]];
      }
      if (cab && classicCab.has(c.family)) return [.96, 1.18, 3.29, .15, 0x504e48];
      // 9501 still has its stowed frame on the exposed cab; the live boot is
      // a separate object and reaches across to the facing coupling door.
      if (cab && c.family === 'commuter-9000') return [.965, 1.17, 3.31, .15, s[4]];
      return s;
    };
    const sa = styleOf(a, cabA), sb = styleOf(b, cabB);
    const recipe: PleatRecipe = fabric ? fabricRecipe : ringRecipe, ringCount = recipe.length;
    const cross = (s: Style) => {
      const key = s.join(':');
      let r = sectionCoords.get(key);
      if (!r) { r = section(s, .98); sectionCoords.set(key, r); }
      return r;
    };
    const ra = cross(sa), rb = cross(sb);
    const radA = mount(a, ra, false, cabA), radB = mount(b, rb, true, cabB);
    const endA = new Float32Array((connected ? ringCount * vertsPerRing : 0) * 3 + 24);
    const endB = new Float32Array(endA.length);
    const color = new Float32Array(endA.length);
    const uv = new Float32Array(endA.length * 2 / 3);
    const pos = new THREE.BufferAttribute(new Float32Array(endA.length), 3).setUsage(THREE.DynamicDrawUsage);
    const index: number[] = [];
    const set = (k: number, x: number, y: number, z: number, target: Float32Array) => {
      target[3*k] = x; target[3*k+1] = y; target[3*k+2] = z;
    };
    const midA = (sa[1]+sa[2])*.5, midB = (sb[1]+sb[2])*.5;
    rgbEnd.setHex(sb[4]);
    if (connected) for (const [row, [, scale, tone]] of recipe.entries()) {
      rgb.setHex(sa[4]).lerp(rgbEnd,row/(ringCount-1)).multiplyScalar(tone);
      for (let j = 0; j < vertsPerRing; j++) {
        const [xa, ya] = ra[j], [xb, yb] = rb[j];
        const w = row === 0 || row === ringCount - 1 ? 1 : scale / .98;
        const k = row*vertsPerRing+j;
        // The relief is broad across the sides, but shallow across the roof
        // and sill, matching the pleated fabric visible in the 7100 side view.
        const vertical = 1 + (w - 1) * (fabric ? .37 : .75);
        set(k, xa*w, midA+(ya-midA)*vertical, radA[j], endA);
        set(k, xb*w, midB+(yb-midB)*vertical, -radB[j], endB);
        set(k, rgb.r, rgb.g, rgb.b, color);
        uv[k*2] = fabric ? .875 : .125;
        uv[k*2+1] = THREE.MathUtils.clamp((ya-sa[1])/(sa[2]-sa[1]),0,1);
        if (row < ringCount - 1) {
          const next = row*vertsPerRing+(j+1)%vertsPerRing;
          index.push(k,next,k+vertsPerRing,next,next+vertsPerRing,k+vertsPerRing);
        }
      }
    }
    // Keep the low mechanical connection visible underneath the bellows.
    // The 281's 6+3 cab joint has this only: no passenger passage or fake boot.
    const start = endA.length / 3 - 8;
    for (let j = 0; j < 8; j++) {
      const x = j % 4 === 0 || j % 4 === 3 ? .122 : -.122;
      const y = j % 4 < 2 ? .842 : .668;
      set(start+j, x, y, (a.length - .5)*.5 - .045, endA);
      set(start+j, x, y, -(b.length - .5)*.5 + .045, endB);
      rgb.setHex(0x343638);
      set(start+j, rgb.r, rgb.g, rgb.b, color);
      uv[(start+j)*2] = .125;
    }
    for (let j=0;j<4;j++) {
      const m=start+j,n=start+(j+1)%4;
      index.push(m,n,m+4,n,n+4,m+4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pos);
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(endA.length), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    // All connectors are attached to the second car, centered at the leading boundary.
    // Stable conservative bound avoids recomputing a sphere every animated frame.
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.95, -b.length*.5), 2.2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = connected ? fabric ? 'intercar-gangway-fabric' : 'intercar-gangway' : 'intercar-coupler-only';
    // No extra draw call at distance (a 50 cm gap is only a couple of
    // pixels there), including consists parked permanently in depots.
    const lod = new THREE.LOD();
    lod.name = 'intercar-connection-lod';
    // Keep the mesh in the car's frame after introducing an LOD origin.
    lod.position.z = -b.length*.5;
    mesh.position.z = b.length*.5;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    lod.addLevel(mesh, 0).addLevel(new THREE.Object3D(), 125, .12);
    lod.visible = false;
    b.object.add(lod);
    links.set(b.object, {ahead:a.object, mesh, lod, worldOffset:new THREE.Vector3(Infinity,0,0), orientation:new THREE.Quaternion(), endA, endB, recipe});
  }
}

/** Called once in the existing front-to-back placement loop, after the second pose. */
export function placeIntercarGangway(behind: THREE.Object3D): void {
  const l = links.get(behind);
  if (!l) return;
  const inv = Q.copy(behind.quaternion).invert();
  P.copy(l.ahead.position).sub(behind.position).applyQuaternion(inv);
  Q.multiply(l.ahead.quaternion);
  if (P.distanceToSquared(l.worldOffset) < 1e-8 && 1-Math.abs(Q.dot(l.orientation)) < 1e-10) return;
  l.worldOffset.copy(P);
  l.orientation.copy(Q);
  const g = l.mesh.geometry, p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const a = 3*k;
    const t = k < p.count - 8 ? l.recipe[Math.floor(k / vertsPerRing)][0] : k < p.count - 4 ? 0 : 1;
    v.fromArray(l.endA, a).applyQuaternion(Q).add(P);
    p.setXYZ(k,
      THREE.MathUtils.lerp(v.x,l.endB[a],t),
      THREE.MathUtils.lerp(v.y,l.endB[a+1],t),
      THREE.MathUtils.lerp(v.z,l.endB[a+2],t));
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  l.lod.visible = true;
}


/** Only dynamic geometry belongs to this consist. Its shared material stays alive. */
export function disposeIntercarGangway(car: THREE.Object3D) {
  const l = links.get(car);
  if (!l) return;
  l.lod.removeFromParent();
  l.mesh.geometry.dispose();
  links.delete(car);
}
