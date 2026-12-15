import type { Track } from '../route/track';
import type { Street } from './street-network';
import type { Highway } from './viaduct-graph';
import type { Section } from './viaduct-profile';

// 和歌山港線の跨線橋。中央の橋に二つの側道が合流するV字部分は、単独では
// 線路を横断しない。旧データではこの約100mだけ地上の公道として扱われ、
// 同時に両側の橋の末端から仮の120mの坂道が河川まで描かれていた。
// 全3点と両方の仮設勾配がそろった時だけ、Vを分流部の断面に組み替える。
export function portFork(lanes: Street[], rows: Highway[]) {
  const approach = (s: number, l: number) => {
    for (const row of rows) {
      if (row[0] !== 6.5 || row[2] === 1) continue;
      const p = row[1] as number[];
      if (p.length < 78) continue;
      for (const step of [3,-3]) {
        const j = step > 0 ? 0 : p.length-3, at = j+12*step;
        if (p[at] !== s || p[at+1] !== l) continue;
        let synthetic = true;
        for (let k = 0; k <= 12; k++) if (p[j+step*k+2] !== k*.5) synthetic = false;
        if (!synthetic) continue;
        const arm = step > 0 ? p.slice(at) : p.slice(0,at+3);
        // 実ノードからの高さを本線と合わせ、残りは生成時と同じ5%以内で戻す。
        let distance = 0;
        const from = step > 0 ? 0 : arm.length-3;
        for (let i = from; i >= 0 && i < arm.length; i += step) {
          if (i !== from) distance += Math.hypot(arm[i]-arm[i-step],arm[i+1]-arm[i-step+1]);
          arm[i+2] = Math.max(arm[i+2],10-distance*.05);
        }
        return { row, replacement: [6.5,arm] as Highway, s, l };
      }
    }
  };
  for (const lane of lanes) {
    if (lane.cls !== 2 || lane.w !== 9 || lane.pc.length !== 6) continue;
    const [a,b,s,l,x,y] = lane.pc;
    if (Math.abs(a-x) < 15 || Math.abs(a-x) > 18 || Math.abs(b-y) > 3 ||
        Math.abs(l-b) < 98 || Math.abs(l-b) > 104 || (a-s)*(x-s) <= 0) continue;
    const main = rows.find(row => row[0] === 10 && row[2] !== 1 &&
      (row[1] as number[]).some((n,i,p) => i%3 === 0 && i > 0 && i+3 < p.length &&
        n === s && p[i+1] === l && p[i+2] === 10));
    if (!main) continue;
    const armA = approach(a,b), armB = approach(x,y);
    if (!armA || !armB || armA.row === armB.row) continue;
    const arms = [armA, armB];
    const p = main[1] as number[], target = (b+y)/2;
    let nearest = Infinity, split = -1;
    for (let i = 3; i < p.length-3; i += 3) {
      const d = Math.abs(p[i+1]-target);
      if (d < nearest && p[i+2] === 10 && (p[i]-a)*(p[i]-x) < 0) { nearest = d; split = i; }
    }
    if (split < 0 || nearest > 5) continue;
    const modified = rows.map(r => arms.find(m => m.row === r)?.replacement ?? r);
    return { lane, rows: modified, main, arms, apex: l, s: p[split], l: p[split+1] };
  }
}

export type PortFork = NonNullable<ReturnType<typeof portFork>>;

// 本線の左右各1車線分を広げ、分流点で3桁に分ける。白線・桁・高欄の断面を共有。
// 線路側の架線を越す高さの補正は、他の道路橋と同じ処理に任せる。
export function portDeck(
  fork: PortFork, row: Highway, path: Section[], track: Track,
  ground: (s: number) => number,
): ((i: number, toward: number) => Section) | undefined {
  if (row === fork.main) {
    const split = path.findIndex(q => Math.abs(q.s-fork.s) < .01 && Math.abs(q.l-fork.l) < .01);
    if (split < 0) return;
    for (const q of path) {
      const t = (q.l-fork.apex)/(fork.l-fork.apex);
      if (t <= 0 || t > 1.0001) continue;
      q.shoulder = 5;
      q.radius = 5 + 6.5 * t*t*(3-2*t);
    }
    const through = { ...path[split], radius: 5, shoulder: undefined };
    return (i,toward) => i === split && (path[toward].l-fork.l)*(fork.l-fork.apex) > 0 ? through : path[i];
  }
  const side = fork.arms.find(m => m.replacement === row);
  if (!side) return;
  const edge = path[0].s === side.s && path[0].l === side.l ? 0 : path.length-1;
  const start = path[edge];
  const p = fork.main[1] as number[];
  const j = p.findIndex((v,k) => k%3 === 0 && v === fork.s && p[k+1] === fork.l);
  const c = track.at(fork.s,fork.l,0), a = track.at(p[j-3],p[j-2],0), b = track.at(p[j+3],p[j+4],0);
  const len = Math.hypot(b.x-a.x,b.z-a.z);
  const nx = (b.z-a.z)/len, nz = (a.x-b.x)/len;
  const sign = Math.sign((start.x-c.x)*nx + (start.z-c.z)*nz);
  const forward = Math.sign(nx*start.nx+nz*start.nz);
  Object.assign(start, { x:c.x+sign*8.25*nx, z:c.z+sign*8.25*nz, nx:nx*forward, nz:nz*forward,
    s:side.s, l:fork.l,
    y:ground(fork.s)+10, h:10, radius:3.25 });
}
