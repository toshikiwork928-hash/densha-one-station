import { stationFinish } from './station-finish';
import { washPlatform } from './field/concourse-light';
import { PLATFORM_TOP } from './platform-level';
// 駅と運転台の高精細仕上げ。同じ位置・時刻で比較できるよう、走行状態には触らない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { supportsSceneryPilot, type SceneryPilotLayer } from '../render/scenery-pilot-switch';
import { canvasTex } from './canvas-tex';
import { cullByDistance } from './cull';

type Repaint = (enabled: boolean) => void;
interface Finishes {
  enabled: boolean;
  stations: Repaint[];
  cab?: Repaint;
  windscreen?: Repaint;
  trim?: THREE.MeshLambertMaterial;
  floor?: THREE.MeshLambertMaterial;
  slab?: THREE.MeshLambertMaterial;
}
const finishes = new WeakMap<GameContext, Finishes>();
function forRoute(ctx: GameContext) {
  if (!supportsSceneryPilot(ctx.route.id)) return;
  let f = finishes.get(ctx);
  if (!f) {
    f = { enabled: false, stations: [] };
    finishes.set(ctx, f);
  }
  return f;
}

/** 車種変更で運転台を作り直したら、旧テクスチャへの参照もここで置き換える。 */
export function registerCabFinish(ctx: GameContext, repaint: Repaint) {
  const f = forRoute(ctx);
  if (!f) return;
  f.cab = repaint;
  if (f.enabled) repaint(true);
}

export function registerWindscreenFinish(ctx: GameContext, repaint: Repaint) {
  const f = forRoute(ctx);
  if (!f) return;
  f.windscreen = repaint;
  if (f.enabled) repaint(true);
}

export function registerNameboardFinish(ctx: GameContext, repaint: Repaint) {
  forRoute(ctx)?.stations.push(repaint);
}

/** 左半分に4枚の点字ブロック、右半分に滑り止め入りの縁石。突起は陰影を焼き込み、
 *  1個ずつ立体にせず、遠くではミップマップで細かな模様を自然に消す。 */
function platformTrim() {
  const map = canvasTex(256, 512, g => {
    g.fillStyle = '#dfae29'; g.fillRect(0, 0, 128, 512);
    g.fillStyle = '#dedbd0'; g.fillRect(128, 0, 128, 512);
    for (let row = 0; row < 4; row++) {
      const y = row * 128;
      g.fillStyle = ['#f4bf27', '#eab728', '#f1bf32', '#f8c632'][row];
      g.fillRect(3, y + 2, 122, 125);
      g.fillStyle = '#916d22'; g.fillRect(0, y, 128, 2);
      g.fillStyle = '#ffe07e'; g.fillRect(4, y + 2, 120, 2);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        const x = 18 + 23 * i, cy = y + 18 + 23 * j;
        const stud = g.createRadialGradient(x - 2, cy - 2, 1, x, cy + 1, 6);
        stud.addColorStop(0, '#fff3a4'); stud.addColorStop(.58, '#ffd34c');
        stud.addColorStop(.85, '#ba841f'); stud.addColorStop(1, '#856629');
        g.fillStyle = stud; g.beginPath(); g.arc(x, cy + 1, 6, 0, Math.PI * 2); g.fill();
      }
    }
    for (let x = 148; x <= 234; x += 11) {
      g.fillStyle = '#a4a299'; g.fillRect(x, 0, 3, 512);
      g.fillStyle = '#fbfaf3'; g.fillRect(x + 3, 0, 2, 512);
    }
    for (const y of [0, 256]) {
      g.fillStyle = '#6a6865'; g.fillRect(129, y, 127, 3);
      g.fillStyle = '#f6f3e9'; g.fillRect(129, y + 3, 127, 2);
    }
  });
  map.name = 'pilot-platform-trim'; map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

function floorMaterial(f: Finishes): THREE.MeshLambertMaterial {
  if (!f.floor) {
      const map = canvasTex(256, 256, g => {
        const cell = 256 / 3;
        g.fillStyle = '#9a978e'; g.fillRect(0, 0, 256, 256);
        for (let y=0;y<3;y++) for(let x=0;x<3;x++) {
          const a=x*cell, b=y*cell, v=201 + ((3*x+5*y)%7) - 3;
          const patina=g.createLinearGradient(a,b,a+cell,b+cell);
          patina.addColorStop(0,`rgb(${v-7},${v-8},${v-13})`);
          patina.addColorStop(.23,`rgb(${v},${v-1},${v-6})`);
          patina.addColorStop(.84,`rgb(${v-3},${v-4},${v-8})`);
          patina.addColorStop(1,`rgb(${v-10},${v-11},${v-15})`);
          g.fillStyle=patina;g.fillRect(a+1,b+1,cell-2,cell-2);
          g.fillStyle='rgba(245,241,229,.35)'; g.fillRect(a+2,b+2,cell-4,1);
          g.fillStyle='rgba(75,70,57,.13)'; g.fillRect(a+2,b+cell-3,cell-4,1);
        }
        // 微細な骨材。陰は地面に描き込み、モデルや描画呼び出しを増やさない。
        for(let i=0;i<1700;i++) {
          const x=(i*73+i*i*3)%257, y=(i*49+i*i*7)%251;
          g.fillStyle = i%5===0 ? 'rgba(245,243,238,.24)' : 'rgba(92,84,68,.12)';
          g.fillRect(x,y,i%7===0?2:1,1);
        }
        for(let i=0;i<19;i++) {
          const x=(i*77+13)%256,y=(i*39+7)%256, r=4+i%6;
          const stain=g.createRadialGradient(x,y,0,x,y,r);
          stain.addColorStop(0,'rgba(111,98,76,.18)');
          stain.addColorStop(1,'rgba(111,98,76,0)');
          g.fillStyle=stain;g.fillRect(x-r,y-r,r*2,r*2);
        }
      });
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      f.floor = new THREE.MeshLambertMaterial({ map });
    }
  return f.floor;
}

/** 専用ホームの舗装は元の床を差し替えず、線路にはみ出さない上面だけを一つのメッシュで描く。 */
export function registerPlatformPaving(ctx: GameContext, group: THREE.Group, length: number,
  spans: { cx: number; w: number }[], finish: (m: THREE.MeshLambertMaterial) => THREE.MeshLambertMaterial) {
  const f = forRoute(ctx);
  if (!f) return;
  let mesh: THREE.Mesh | undefined;
  f.stations.push(enabled => {
    if (enabled && !mesh) {
      const p: number[] = [], uv: number[] = [], idx: number[] = [];
      const h = length / 2;
      for (const { cx, w } of spans) {
        const i = p.length / 3, left = cx - w / 2, right = cx + w / 2;
        p.push(left,PLATFORM_TOP + .003,-h, left,PLATFORM_TOP + .003,h, right,PLATFORM_TOP + .003,h, right,PLATFORM_TOP + .003,-h);
        uv.push(0,0, 0,length/1.8, w/1.8,length/1.8, w/1.8,0);
        idx.push(i,i+1,i+2, i,i+2,i+3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p,3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
      geo.setIndex(idx); geo.computeVertexNormals();
      mesh = new THREE.Mesh(geo, finish(floorMaterial(f)));
      mesh.name = 'pilot-platform-paving'; mesh.userData.noShadow = true;
      const near = new THREE.Group(); near.add(mesh); group.add(near);
      near.updateWorldMatrix(true, false);
      cullByDistance(ctx, near, 115);
    }
    if (mesh) mesh.visible = enabled;
  });
}

/** 上面のUVを実寸で割り、長いホームでも目地が引き伸ばされない。床の形やレールとの距離はそのまま。 */
export function registerPlatformFloor(ctx: GameContext, mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>) {
  const f = forRoute(ctx);
  if (!f || mesh.material.name !== 'platform-slab') return;
  const original = mesh.material;
  let localSlab: THREE.MeshLambertMaterial | undefined;
  let prepared = false;
  f.stations.push(enabled => {
    if (!enabled) { mesh.material = original; return; }
    if (!prepared) {
      const { width, depth } = mesh.geometry.parameters;
      const uv = mesh.geometry.attributes.uv, n = mesh.geometry.attributes.normal;
      for (let i=0; i<uv.count; i++) {
        if (n.getY(i) > .99) uv.setXY(i, uv.getX(i) * width / 1.8, uv.getY(i) * depth / 1.8);
        else uv.setXY(i, .27, .38); // 側面は灰色のまま。床模様を側面に貼らない。
      }
      uv.needsUpdate = true;
      prepared = true;
    }
    if(original.userData.concourse){
      if(!localSlab){
        localSlab=original.clone();
        localSlab.onBeforeCompile=original.onBeforeCompile;
        localSlab.customProgramCacheKey=original.customProgramCacheKey;
        localSlab.map=floorMaterial(f).map;
        localSlab.color.set(0xffffff);
      }
      mesh.material=localSlab;
      return;
    }
    if (!f.slab) { f.slab = original.clone(); f.slab.map = floorMaterial(f).map; f.slab.color.set(0xffffff); }
    mesh.material = f.slab;
  });
}

const regularTrim = new WeakMap<GameContext, THREE.MeshLambertMaterial>();

/** 片面・島式とも、既存の黄色帯と白線の真上だけに重ねる。階段口や線路には張り出さない。 */
export function registerPlatformTrim(ctx: GameContext, group: THREE.Group, length: number,
  edges: { tactile: number; white: number; whiteHalfWidth?: number }[], covered?:boolean) {
  const f = forRoute(ctx);
  const permanent = ctx.route.theme !== 'mountain' && (ctx.route.lineId === 'shiokaze' || ctx.route.lineId === 'airport');
  if (!f && !permanent) return;
  let mesh: THREE.Mesh | undefined;
  const repaint = (enabled: boolean) => {
    if (enabled && !mesh) {
      const p: number[] = [], uv: number[] = [], indices: number[] = [];
      const half = length / 2, repeats = length / 1.2;
      const strip = (x: number, y: number, r: number, u: number) => {
        const i = p.length / 3;
        p.push(x-r,y,-half, x-r,y,half, x+r,y,half, x+r,y,-half);
        uv.push(u+.015,0, u+.015,repeats, u+.485,repeats, u+.485,0);
        indices.push(i,i+1,i+2, i,i+2,i+3);
      };
      for (const edge of edges) {
        strip(edge.tactile, PLATFORM_TOP + .011, .15, 0);
        strip(edge.white, PLATFORM_TOP + .009, edge.whiteHalfWidth ?? .125, .5);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(indices); geo.computeVertexNormals();
      let material = f?.trim ?? regularTrim.get(ctx);
      if (!material) {
        material = platformTrim(); regularTrim.set(ctx, material);
        if (f) f.trim = material;
      }
      if(covered!==undefined)material=washPlatform(ctx,covered,stationFinish(material.clone()),'trim');
      mesh = new THREE.Mesh(geo, material);
      mesh.name = 'pilot-platform-trim'; mesh.userData.noShadow = true;
      const near = new THREE.Group(); near.add(mesh); group.add(near);
      near.updateWorldMatrix(true, false);
      cullByDistance(ctx, near, 95);
    }
    if (mesh) mesh.visible = enabled;
  };
  if (permanent) repaint(true);
  else f?.stations.push(repaint);
}

export function attachPilotCabStation(ctx: GameContext): SceneryPilotLayer {
  const f = forRoute(ctx);
  return { setEnabled(value) {
    if (!f || f.enabled === value) return;
    f.enabled = value;
    for (const repaint of f.stations) repaint(value);
    f.cab?.(value);
    f.windscreen?.(value);
  } };
}
