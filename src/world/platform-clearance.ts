// 駅の生成後、ホーム床を基準に柱・階段・什器・立ち客の占有範囲を求める。
// 跨線橋・駅舎は床の子ではない。結合部品の区切りと実際のワールド行列を使う。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { catenaryPoles } from './catenary';

type Slab = THREE.Mesh<THREE.BoxGeometry>;
interface Area { x0: number; x1: number; z0: number; z1: number }

/** 人の幅を含む線分と障害物。両端の確認だけでは柱を横切れるため、区間全体を調べる。 */
export function lineHits(a: THREE.Vector3, b: THREE.Vector3, o: Area, pad: number): boolean {
  let lo = 0, hi = 1;
  for (const [start, end, min, max] of [[a.x,b.x,o.x0-pad,o.x1+pad],[a.z,b.z,o.z0-pad,o.z1+pad]]) {
    const d = end - start;
    if (Math.abs(d) < 1e-8) { if (start < min || start > max) return false; continue; }
    const r = (min - start) / d, s = (max - start) / d;
    lo = Math.max(lo, Math.min(r, s)); hi = Math.min(hi, Math.max(r, s));
    if (lo > hi) return false;
  }
  return true;
}
const reach = .64; // 腕・かばん・向き直り・停止時の余裕

export function platformClearance(ctx: GameContext) {
  const parts: THREE.Mesh[] = [], cache = new WeakMap<Slab, Area[]>();
  ctx.scene.traverse(o => {
    if (o instanceof THREE.Mesh && o.geometry.userData.stationEnds) {
      o.updateWorldMatrix(true,false);
      parts.push(o);
    }
  });
  const poles = catenaryPoles(ctx.scene).map(p => ctx.track.at(p.s,p.lat,0));
  function obstacles(slab: Slab): Area[] {
    const old = cache.get(slab);
    if (old) return old;
    const list: Area[] = [];
    cache.set(slab,list);
    slab.updateWorldMatrix(true,false);
    const inv = slab.matrixWorld.clone().invert(), transform = new THREE.Matrix4();
    const { width, height, depth } = slab.geometry.parameters;
    const p = new THREE.Vector3(), box = new THREE.Box3(), sphere = new THREE.Sphere();
    const floor = height/2;
    function record() {
      const {min,max} = box;
      if (max.y < floor+.08 || min.y > floor+2.05 || min.x > width/2+.3 || max.x < -width/2-.3 ||
          min.z > depth/2 || max.z < -depth/2) return;
      list.push({x0:min.x,x1:max.x,z0:min.z,z1:max.z});
    }
    function read(mesh: THREE.Mesh) {
      const g = mesh.geometry;
      transform.multiplyMatrices(inv,mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh && mesh.userData.stationFixture) {
        if(mesh.userData.stationFixture==='detail')return;
        const local=new THREE.Matrix4();
        if(!g.boundingBox)g.computeBoundingBox();
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,local);
          box.copy(g.boundingBox!);
          // The splayed head of the canopy is overhead. Reserve only the shoe
          // and upright at walking height when fitting the central seats.
          if(mesh.userData.stationFixture==='Pier'){
            box.min.x=-.17;box.max.x=.17;
          }
          box.applyMatrix4(local.premultiply(transform));record();
        }
        return;
      }
      if (mesh instanceof THREE.InstancedMesh && mesh.name.startsWith('station-bench-')) {
        if (mesh.name==='station-bench-Shell_Seats') {
          const local=new THREE.Matrix4();
          for(let i=0;i<mesh.count;i++) {
            mesh.getMatrixAt(i,local);
            box.min.set(-.26,0,-1.07); box.max.set(.26,.93,1.07);
            box.applyMatrix4(local.premultiply(transform));
            record();
          }
        }
        return;
      }
      if (!g.boundingSphere) g.computeBoundingSphere();
      sphere.copy(g.boundingSphere!).applyMatrix4(transform);
      if (Math.abs(sphere.center.x) > width/2+sphere.radius+.3 || Math.abs(sphere.center.z) > depth/2+sphere.radius) return;
      const pos = g.attributes.position, ends: Uint32Array | undefined = g.userData.stationEnds;
      let first = 0;
      for (const end of ends ?? [pos.count]) {
        box.makeEmpty();
        for (;first<end;first++) box.expandByPoint(p.fromBufferAttribute(pos,first).applyMatrix4(transform));
        record();
      }
    }
    // 直接の子でない、回転・平行移動された駅設備も含める。
    slab.parent?.traverse(o => {
      if (o === slab || !(o instanceof THREE.Mesh) || o.geometry.userData.stationEnds || o.userData.boardingReference || o.material.name === 'platform-slab') return;
      o.updateWorldMatrix(true,false); read(o);
    });
    for (const mesh of parts) read(mesh);
    for (const pole of poles) {
      p.copy(pole).applyMatrix4(inv);
      box.min.set(p.x-.28,p.y,p.z-.28); box.max.set(p.x+.28,p.y+7,p.z+.28);
      record();
    }
    return list;
  }

  function walk(slab: Slab, side: number) {
    const {width,depth} = slab.geometry.parameters, blocks = obstacles(slab);
    const edge = width/2-1.5, span = depth*.1-5;
    // 従来の待機位置から探す。障害物の手前で折り返し、歩けないほど短ければ
    // 同じホームの別の列・反対端も試す。終点で振り向く間も区間の外には出ない。
    for (const end of [1,-1]) for (const dx of [.85,edge,0,-.85,-edge]) {
      const x = side*dx, from = -depth/2+2.5;
      let to = from+span;
      for (const b of blocks) {
        if (b.x0 > x+reach || b.x1 < x-reach) continue;
        const a = end === 1 ? b.z0 : -b.z1, z = end === 1 ? b.z1 : -b.z0;
        if (z >= from-reach) to = Math.min(to,a-reach);
      }
      if (to-from < 8) continue;
      const z0 = end === 1 ? from : -to, z1 = end === 1 ? to : -from;
      // 乗降アニメーションで歩行者の通り道に待ち列を作らない。
      blocks.push({x0:x-reach,x1:x+reach,z0:z0-reach,z1:z1+reach});
      return {x,z0,z1};
    }
  }
  function queue(slab: Slab, z: number, side: number) {
    const edge = -side*slab.geometry.parameters.width/2;
    const a = edge-side*.18, b = edge+side*2.14;
    return !obstacles(slab).some(o => o.x1>=Math.min(a,b) && o.x0<=Math.max(a,b) && o.z0<=z+1.46 && o.z1>=z-1.46);
  }
  function boardingSegment(slab: Slab, a: THREE.Vector3, b: THREE.Vector3, crossing: boolean) {
    const {width,depth} = slab.geometry.parameters;
    const inside = (p: THREE.Vector3) => Math.abs(p.x) <= width / 2 - .35 && Math.abs(p.z) <= depth / 2 - .35;
    if (!inside(a) || (!crossing && !inside(b))) return false;
    return !obstacles(slab).some(o => lineHits(a, b, o, .34));
  }
  return {walk,queue,boardingSegment,obstacles};
}
