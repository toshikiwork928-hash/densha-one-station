// 沿線データで配置済みの陸屋根だけを利用する。
// 屋上設備・窓割りは実物の記録でなく、高架の運転台から見える建物のための演出。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { appearanceRng } from './north/appearance';
import { ChunkedBatch, M, P } from './batch';
import { cullByDistance } from './cull';

interface Block { s: number; parent: THREE.Matrix4; w: number; d: number; levels: number; top: number }
const layouts = new WeakMap<GameContext, Block[]>();
// Replaced blocks still contribute the original choice of panes and roof
// plant to the two independent appearance streams. Each lot has its own pose.
const retired = new WeakSet<THREE.Matrix4>();

/** 街区登録は元の並びを保つ。置換した建物には窓と設備を重ねない。 */
export function collectCityBlocks(ctx: GameContext) {
  const blocks: Block[] = [];
  layouts.set(ctx, blocks);
  return (s: number, parent: THREE.Matrix4, w: number, d: number, levels: number, top: number, discarded = false) => {
    if (discarded) retired.add(parent);
    if (w >= 7 && d >= 5 && levels >= 2) blocks.push({ s, parent, w, d, levels, top });
  };
}

export function buildCityDetails(ctx: GameContext, root: THREE.Group,
  pane: (parent: THREE.Matrix4, local: THREE.Matrix4, lamp: number, balcony?: boolean, discarded?: boolean) => void) {
  const blocks = layouts.get(ctx);
  if (!blocks?.length) return;
  const next = appearanceRng(ctx.route, 'block', blocks.length, 403801), batch = new ChunkedBatch(210);
  for (const { s, parent, w, d, levels, top } of blocks) {
    const rng = next();
    const discarded = retired.has(parent);
    // 真っ黒な帯が続かないよう正面の既存の窓帯に沿ってガラスを張り、側面にも窓を設ける。
    // 既存の縦桟は外側に残す。住宅と同じ反射材・バッチを共有。
    const bays = Math.max(1, Math.floor(w / 4));
    for (let floor = 1; floor < Math.min(levels, 14); floor++) {
      const tone = rng() < .5 ? 0xffdfad : 0xe0eff8;
      for (let i = 0; i < bays; i++) {
        const from = Math.max(-w * .43, -w / 2 + w * i / bays);
        const to = Math.min(w * .43, -w / 2 + w * (i + 1) / bays);
        if (to - from < .4) continue;
        pane(parent, M((from + to) / 2, 1.8 + floor * 3.1, -d / 2 - .04, Math.PI, to - from, 1.2), rng() < .43 ? tone : 0, false, discarded);
      }
    }
    const cols = Math.min(8, Math.floor(d / 3.4)), pitch = (d - 1) / cols;
    const width = Math.min(2.65, pitch * (.57 + .31 * rng()));
    for (const side of [-1, 1]) {
      for (let floor = 1; floor < Math.min(levels, 14); floor++) {
        const tone = rng() < .5 ? 0xf8deaf : 0xe0eff8;
        for (let col = 0; col < cols; col++) {
          const z = (col + .5 - cols * .5) * pitch;
          pane(parent, M(side * (w / 2 + .042), 1.8 + floor * 3.1, z, side * Math.PI / 2, width, 1.35), rng() < .37 ? tone : 0, false, discarded);
        }
      }
    }
    // 塔屋は建物中心より +X 側。反対側の十分広い陸屋根に架台、室外機、吸気口、配管をまとめる。
    if (top > 22 || w < 9 || d < 6 || rng() < .35 || discarded) continue;
    const b = batch.at(s); b.parent = parent;
    const x = -w * .24, n = w > 19 ? 3 : 2, z = -.19 * d, length = n * 1.36;
    const box = (dx: number, dy: number, dz: number, a: number, h: number, c: number, tint: number) =>
      b.add('roof-plant', P.boxB, M(x + dx, top + dy, z + dz, 0, a, h, c), tint);
    box(0, 0, 0, length + .12, .14, 1.24, 0x74777a);
    box(0, 0, .78, length, .27, .24, 0x989a9d);
    box(0, 0, .82 + d * .085, .33, .28, d * .17, 0xbfc0be);
    for (let i = 0; i < n; i++) {
      const cx = (i + .5 - n / 2) * 1.36;
      box(cx, .14, 0, 1.23, 1.21, .95, 0xd8d7cb);
      box(cx, .34, -.48, 1.02, .82, .03, 0x5d696e);
      b.add('roof-plant', P.cyl, M(x + cx, top + 1.38, z, 0, .79, .08, .79), 0x515d60);
    }
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const group of batch.build({ 'roof-plant': material }, root)) cullByDistance(ctx, group, 180);
  layouts.delete(ctx);
}
