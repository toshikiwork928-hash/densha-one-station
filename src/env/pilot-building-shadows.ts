// 市街地の300mチャンク全体ではなく、近くの住宅・店舗の外壁と屋根だけを既存の太陽の影に加える。
import * as THREE from 'three';
import type { PartRange } from '../world/batch';

export const BUILDING_SHADOW_TRIANGLES = 4096;
const RADIUS = 150; // 影の範囲（半幅70m）よりも広く、朝夕の低い光も拾う
const REFRESH = 6; // 移動距離 [m]。光源の向きと影の投影は毎フレーム更新される

interface Shell {
  center: THREE.Vector3;
  radius: number;
  vertices: Float32Array;
  distance: number;
}

/** 試験版の静的な外装と同じ三角形を参照。標識・窓・柵などは対象にしない。 */
function collect(scene: THREE.Scene): Shell[] {
  const shells: Shell[] = [];
  const town = scene.getObjectByName('town');
  if (!town) return shells;
  town.updateWorldMatrix(true, true);
  const identity = new THREE.Matrix4();
  const box = new THREE.Box3(), sphere = new THREE.Sphere();
  town.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o.name !== 'body' || o.castShadow) return;
    const g = o.geometry as THREE.BufferGeometry, p = g.attributes.position;
    const ranges = g.userData.partRanges as PartRange[] | undefined;
    // GeoBatchの頂点はワールド座標。異なる形式のメッシュに誤った影を付けない。
    if (!ranges || g.index || !o.matrixWorld.equals(identity) || !(p.array instanceof Float32Array)) return;
    for (const { first, count, tag } of ranges) {
      if ((tag !== 'wall' && tag !== 'roof') || count < 3 || count % 3 || first < 0 || first + count > p.count) continue;
      const vertices = p.array.subarray(first * 3, (first + count) * 3);
      box.setFromArray(vertices).getBoundingSphere(sphere);
      shells.push({ center: sphere.center.clone(), radius: sphere.radius, vertices, distance: 0 });
    }
  });
  return shells;
}

export function createBuildingShadows(scene: THREE.Scene) {
  const shells = collect(scene);
  if (!shells.length) return null;
  const geometry = new THREE.InstancedBufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(BUILDING_SHADOW_TRIANGLES * 9), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.instanceCount = 0;
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'pilot-building-shadows';
  mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = true;
  mesh.userData.castOverride = true;
  // 通常の描画と雨雪の屋根検査では0個、影の描画中だけ1組。透明な複製を毎回描かない。
  mesh.onBeforeShadow = () => { geometry.instanceCount = 1; };
  mesh.onAfterShadow = () => { geometry.instanceCount = 0; };
  scene.add(mesh);

  const last = new THREE.Vector3(Infinity, 0, 0), nearby: Shell[] = [];
  const nearest = (a: Shell, b: Shell) => a.distance - b.distance;
  return {
    hide() { mesh.visible = false; },
    update(focus: THREE.Vector3) {
      if (last.distanceToSquared(focus) >= REFRESH * REFRESH) {
        last.copy(focus);
        nearby.length = 0;
        let total = 0;
        for (const part of shells) {
          part.distance = part.center.distanceToSquared(focus);
          if (part.distance > (RADIUS + part.radius) ** 2) continue;
          nearby.push(part);
          total += part.vertices.length;
        }
        // 混雑する駅前では近い建物から採用。部品の途中で三角形を切らない。
        if (total > position.array.length) nearby.sort(nearest);
        let n = 0;
        for (const part of nearby) {
          if (n + part.vertices.length > position.array.length) break;
          position.array.set(part.vertices, n);
          n += part.vertices.length;
        }
        geometry.setDrawRange(0, n / 3);
        if (n) {
          position.clearUpdateRanges();
          position.addUpdateRange(0, n);
          position.needsUpdate = true;
        }
      }
      mesh.visible = geometry.drawRange.count > 0;
    },
  };
}
