import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { curvedCab, roundRings, shellGeo, type V2 } from './common';

// Mesh sections still carry independent face / side UVs for livery and working doors.
// The positions and smooth normals at the same physical corner must nevertheless coincide.
function joinNormals(one: THREE.BufferGeometry, two: THREE.BufferGeometry) {
  const key = (p: THREE.BufferAttribute, i: number) =>
    [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e5)).join(',');
  const a = one.getAttribute('position') as THREE.BufferAttribute;
  const b = two.getAttribute('position') as THREE.BufferAttribute;
  const n = one.getAttribute('normal') as THREE.BufferAttribute;
  const m = two.getAttribute('normal') as THREE.BufferAttribute;
  const lookup = new Map<string, number[]>();
  for (let i = 0; i < a.count; i++) {
    const id = key(a,i), list = lookup.get(id);
    if (list) list.push(i); else lookup.set(id,[i]);
  }
  const sum = new THREE.Vector3(), v = new THREE.Vector3();
  for (let j = 0; j < b.count; j++) {
    const matches = lookup.get(key(b,j));
    if (!matches) continue;
    const i = matches.find(k => Math.abs(n.getZ(k)-m.getZ(j)) < 1.2) ?? matches[0];
    sum.fromBufferAttribute(n,i).add(v.fromBufferAttribute(m,j)).normalize();
    m.setXYZ(j,sum.x,sum.y,sum.z);
    for(const k of matches) n.setXYZ(k,sum.x,sum.y,sum.z);
  }
}

// Densify the very same measured-from-photos section, rather than introducing a second lip.
// The nose rim of curvedCab and the collar start now have matching vertices at each height.
export function southernCab(half: V2[], top: number, hw: number, radius: number, length: number,
  zAt: (x: number, y: number) => number, roofDrop: number, wrapWidth: number, wrapDepth = .70, blendDepth = 1.4) {
  const zf = -length / 2;
  const dense: V2[] = [half[0]];
  for(let i=1;i<half.length;i++) {
    const [a,b]=[half[i-1],half[i]], steps=Math.max(1,Math.ceil((b[1]-a[1])/.107));
    for(let j=1;j<=steps;j++) dense.push([THREE.MathUtils.lerp(a[0],b[0],j/steps),THREE.MathUtils.lerp(a[1],b[1],j/steps)]);
  }
  const nose = roundRings(zf, radius, 1, 24);
  const seam = { z: zf + wrapDepth, inset: 0 };
  // The longer slant needs extra samples, while the two Southern shells retain identical topology.
  const afterCorner=(a:number,b:number)=>{const count=blendDepth>1.4?Math.ceil((b-a)/.12):1;
    return Array.from({length:count},(_,i)=>({z:zf+THREE.MathUtils.lerp(a,b,(i+1)/count),inset:0}));};
  const body = [...afterCorner(wrapDepth,blendDepth), { z: -zf, inset: 0 }];
  const face = curvedCab(dense, radius, top, hw, zAt, roofDrop);
  const deform = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), weight = 1 - THREE.MathUtils.smoothstep(z - zf, radius, blendDepth);
      p.setZ(i, z + (zAt(p.getX(i), p.getY(i)) - zf) * weight);
    }
    g.computeVertexNormals();
    return g;
  };
  const collar = shellGeo(dense, [...nose, ...afterCorner(radius,wrapDepth).slice(0,-1), seam], top, length, roofDrop);
  for (const g of [face, collar]) {
    const p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), depth = g === face ? 0 : p.getZ(i) - zf;
      const angle = Math.acos(THREE.MathUtils.clamp(1 - depth / radius, 0, 1));
      const arc = radius * (angle - Math.sin(angle)) + Math.max(0, depth - radius);
      uv.setX(i, .5 - (x + Math.sign(x) * arc) / (2 * wrapWidth));
    }
  }
  deform(collar);
  const shell=deform(shellGeo(dense, [seam, ...body], top, length, roofDrop));
  joinNormals(face,collar);
  joinNormals(collar,shell);
  const wrapped = mergeGeometries([face, collar])!;
  face.dispose(); collar.dispose();
  return { shell, face: wrapped };
}

// 下辺と上辺を別々に指定し、灯具のレンズと表示器を前面曲線に沿わせる。
export function cabPanel(bottom: V2, top: V2, y0: number, y1: number,
  zAt: (x: number, y: number) => number, lift: number) {
  const g = new THREE.PlaneGeometry(1, 1, 12, 3).rotateY(Math.PI);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + .5, y = THREE.MathUtils.lerp(y0, y1, t);
    const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(bottom[0], top[0], t),
      THREE.MathUtils.lerp(bottom[1], top[1], t), p.getX(i) + .5);
    p.setXYZ(i, x, y, zAt(x, y) - lift);
  }
  g.computeVertexNormals();
  return g;
}
