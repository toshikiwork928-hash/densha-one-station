// 和歌山市駅北、新和歌浦梅原線の跨線橋と側道。© OpenStreetMap contributors, ODbL。
// misaki-wakayamako.json の座標で補正する。分岐点・取付部と駐車枠はゲーム用の近似。
import type { OsmData } from './osm-town';
import type { RoadRow } from './road-collision';
import type { GameContext } from '../core/context';
import { M, P, type ChunkedBatch } from './batch';
import { LOT_LEVEL } from './parking-bays';
import { emitParkedCar } from './parked-car';
import { sectionFrame } from './section-frame';
import { misakiWakayamako } from '../route/routes/misaki-wakayamako';
import { createRng } from '../core/rng';

const angle = Math.atan2(31.9, 41.5), ca = Math.cos(angle), sa = Math.sin(angle);
// 大型駐車場の長辺から右手に進む局所座標。u=0,v=0 が敷地の南西の角。
function lotAt(u: number, v: number): [number, number] {
  return [12022.5 + u * ca + v * sa, 85.6 + u * sa - v * ca];
}

/** 実際の側道の折れ線は往復一筆書き。2横断を別々に直すため、遠い折返し部分で分ける。
 * 道路の両端は元の交点へ戻す。新しい地図で交点が変わったら一律の補正はかけない。 */
export function alignWakayamaStreets(data: OsmData): OsmData {
  const is = (p: number[], s: number, l: number) => p[0] === s && p[1] === l;
  const loop = data.roads.find(r => is(r[3] as number[], 12147.8, -110.2) && (r[3] as number[]).includes(12018.9));
  if (!loop) return data;
  const tunnel = data.underpasses?.find(r => r[0] === 11757.8)?.[4] as number[] | undefined;
  const guard = tunnel?.[0] === 11758.2 && tunnel[1] === -4 && tunnel[18] === 11687 && tunnel[19] === -140.6;
  const roads: RoadRow[] = [];
  const road = (pc: number[], w = 5) => roads.push([3, w, '', pc]);
  for (const row of data.roads) {
    const p = row[3] as number[];
    if (row === loop) {
      // 二つの踏切が16m間隔。停止線と車一台分は線路に直角にしておく。
      road([12147.8,-110.2, 12144.3,-101.4, 12135.2,-88.1, 12102,-54, 12079,-41, 12059,-34,
        12059,-30, 12059,17, 12055,23, 12042,30, 12031.1,40.3, ...p.slice(10,20)], 5.2);
      road([...p.slice(18,34), 12033,25, 12041,21, 12043,17, 12043,-30, 12043,-34,
        12047,-40, 12083,-56, 12121.5,-95.1, 12137.8,-112.8, 12147.8,-130.9], 5.2);
    } else if (is(p,11992.5,71.1) && p[6] === 11758.2 && p[20] === 11455.2) {
      // 紀ノ川側の側道。地図を線路座標へ簡略化した際に本線の内側へ
      // 入り込んだ箇所を戻し、掘割の勾配を上り切ってから交差させる。
      road([11992.5,71.1,11928,20,11913,16,11844,16,11788,17,11776,23,11774,54,
        11774,70,11769,76,11763.3,79,11748,79,11713,82,11688,93,11666,120,11649.3,158.4]);
      // 駐車場の通用口。踏切のない本線側には伸ばさず、生活道路と同じ交点へ。
      road([11576,40,11590,37,11615.2,38.9,11640,24.5,11649,21,11654,22,11658,29]);
      road([11582.9,65.4,11593.8,66.4]);
      road(p.slice(20));
    } else if (guard && is(p,11758.2,-4) && p[14] === 11658.6) {
      // 地下道に沿わない東側の生活道路だけ残し、掘割を斜めに横切らせない。
      road([...p.slice(4,-2),11673.3,-158.6]);
    } else if (guard && is(p,11732.3,-71.2) && p[4] === 11687) {
      // この3点の簡略線は下の掘割の実線形に置き換える。旧路面との重複を避ける。
      continue;
    } else if (is(p, 12027.2, -15.6)) {
      // 線路沿いの道は簡略化したJRの中心線 (-17.8m) と重なるので線路外へ移す。
      road([12027.2,-34, 12043,-34, 12059,-34, 12086,-33, 12122,-33, 12133,-30]);
    } else if (is(p, 11816.3, -27.9)) {
      // JRの取付き部を横断していた街路は、線路の外側で住宅街へ戻す。
      road([11926.5,-97.1, 11991.2,-104.9, 11993,-69, 11994,-45, 12003.9,-33.6, 12027.2,-34]);
      road(p.slice(6));
    } else if (is(p, 12085.2, 136)) {
      // 未登録の第三の踏切を作らず、鉄道の両側の住宅街の交点を引き継ぐ。
      road(p.slice(0,8));
      road([12205.3,-126.6, 12203.9,-115.7, 12200,-76, 12198.1,-54.8]);
    } else if (is(p, 12144.3, -101.4)) {
      road([...p.slice(0,-4), 12133,-30, 12083,-56]);
    } else if (is(p, 12181.7, 24)) {
      road([12186.5,18.8, 12150,21.3, 12101.1,22.1]);
    } else roads.push(row);
  }
  // ガード西口。throughTrack が補った坑口は、元の折れ線を同じ勾配で
  // 延長した位置にある。そこから地上へ出て、側道と既存の交点を結ぶ。
  if (guard) {
    const exitS = tunnel[0] + (tunnel[2]-tunnel[0]) * (70.75-tunnel[1]) / (tunnel[3]-tunnel[1]);
    road([exitS,70.75,11763.3,79,11764,111,11748.9,202.8]);
    road([11649.3,158.4,11639.5,185.956]);
  }
  road([12042,30, 12053.6,37.3]);
  road([12085.7,11.4, 12150,12, 12150,21.3]);
  // 2か所の出入口と通路。駐車マスと同じ基準で実際の街路に接続させる。
  const lot = data.areas.find(([type, a]) => type === 'lot' && is(a as number[], 12082.4, 129.9));
  if (lot) {
    const aisle = (points: [number, number][]) => road(points.flatMap(([u, v]) => lotAt(u,v)), 5.8);
    for (const u of [3,20,37,54,71]) {
      const v0 = u === 3 ? -3.2 : 8, v1 = u === 54 ? 99.6 : u === 71 ? 86 : 35;
      aisle([[u,v0], [u,v1]]);
    }
    for (const v of [8,35]) aisle([[3,v], [71,v]]);
    aisle([[54,86], [71,86]]);
  }
  return { ...data, roads, tunnelRoad: guard ? tunnel : undefined };
}

/** 入出庫の通路を先に割り付けた上で各列を同じ向きに整列。既存の車道・橋脚は避ける。 */
export function wakayamaParking(ctx: GameContext, data: OsmData) {
  const frame = sectionFrame(misakiWakayamako, ctx.route);
  if (!frame) return;
  const { mapS, mapL, rev } = frame, s0 = mapS(12082.4), l0 = mapL(129.9);
  const lot = data.areas.find(([type, p]) => type === 'lot' && (p as number[]).length === 18 &&
    (p as number[]).some((s, i, a) => i % 2 === 0 && Math.abs(s - s0) < .1 && Math.abs(a[i + 1] - l0) < .1))?.[1] as number[] | undefined;
  if (!lot) return;
  function draw(chunks: ChunkedBatch, ground: (s: number) => number, ok: (s: number, l: number, a: number) => boolean) {
    railMargins(ctx,chunks,ground,frame!);
    const palette = [0xf1f1ed,0x3e4752,0xf7f7ef,0x8a949d,0x354865,0x8d4241,0xb0afb0,0x454846];
    const rnd = createRng(650);
    for (const u of [3,20,37,54,71]) for (const side of [-1,1]) {
      for (const [from, count] of [[13.3,7], [40.6,15]]) {
        if (from > 35 && u < 54) continue;
        for (let n = 0; n < count; n++) {
          const [x,z] = lotAt(u + side * 5.8, from + n * 2.75);
          const s = mapS(x), l = mapL(z);
          if (!ok(s,l,angle)) continue;
          const p = ctx.track.at(s,l,0), y = ground(s), t = ctx.track.trackAt(s);
          const yaw = -t.phi - angle + (rev ? 0 : Math.PI);
          const batch = chunks.at(s); batch.parent = null;
          for (const k of [-1, 1]) {
            const a = k * 1.37;
            batch.add('body',P.box,M(p.x+Math.cos(yaw)*a,y+LOT_LEVEL+.027,p.z-Math.sin(yaw)*a,yaw,.14,.02,5.12),0xe5e4d9);
          }
          if (rnd() < .28) continue;
          emitParkedCar(batch,p.x,y+LOT_LEVEL+.005,p.z,yaw+(side>0?Math.PI:0),palette[Math.floor(rnd()*palette.length)],true,n%3);
        }
      }
    }
  }
  return { lot, draw };
}

// JRと南海の間の保線帯。通路の面と境界、手すりの隙間は同じ踏切位置を参照。
// 建物を置けない広さをすべてアスファルトにせず、砕石・細い草地・側溝を分ける。
function railMargins(ctx: GameContext, chunks: ChunkedBatch, ground: (s: number) => number,
  frame: NonNullable<ReturnType<typeof sectionFrame>>) {
  const {mapS,mapL} = frame;
  const line = (s0: number,l0: number,s1: number,l1: number,w: number,h: number,y: number,color: number) => {
    const a = mapS(s0), b = mapS(s1), p = ctx.track.at(a,mapL(l0),0), q = ctx.track.at(b,mapL(l1),0);
    const x = q.x-p.x, z = q.z-p.z, sy = ground(a), ey = ground(b), len = Math.hypot(x,z);
    const batch = chunks.at(a); batch.parent = null;
    batch.add('body',P.box,M((p.x+q.x)/2,(sy+ey)/2+y,(p.z+q.z)/2,Math.atan2(x,z),
      w,h,Math.hypot(len,sy-ey),-Math.atan2(ey-sy,len)),color);
  };
  // 草地の縁が4mごとの矩形の段差にならないよう、曲線上の同じ断面を共有する。
  const strip = (s: number,t: number,l: number,w0: number,w1: number,h: number,color: number) => {
    const edge = (u: number,x: number) => {
      const p = ctx.track.at(mapS(u),mapL(x),0);
      return [p.x,ground(mapS(u))+h,p.z];
    };
    const a = edge(s,l-w0/2), b = edge(s,l+w0/2), c = edge(t,l-w1/2), d = edge(t,l+w1/2);
    chunks.at(mapS(s)).addTris('body',[...a,...b,...c,...c,...b,...d],color);
  };
  const rand = createRng(3430);
  for (const [a,b] of [[11995,12038.6],[12047.4,12054.6],[12063.4,12159]]) {
    const n = Math.ceil((b-a)/4), step = (b-a)/n;
    let previous = .45;
    for (let i=0;i<n;i++) {
      const s = a+i*step, t = s+step;
      strip(s,t,-9.3,11.4,11.4,.021,0x998f7e);
      strip(s,t,-12.1,1.8,1.8,.043,0xb5ad9c);
      strip(s,t,-21.9,2.3,2.3,.021,0x8c8d76);
      const w = i===n-1 ? .45 : .9+rand()*1.1;
      strip(s,t,-6.9,previous,w,.041,0x888763);
      previous = w;
      // 境界柵。通過列車と踏切の遮断桿の動域には入れない。
      for (const l of [-21.9,7.1]) {
        const p = ctx.track.at(mapS(s),mapL(l),0);
        chunks.at(mapS(s)).add('body',P.boxB,M(p.x,ground(mapS(s)),p.z,-ctx.track.trackAt(mapS(s)).phi,.115,1.19,.115),0x7d837e);
        for (const y of [.44,1.02]) line(s,l,t,l,.095,.11,y,0x9ba7a1);
        if (i===n-1) line(t-.06,l,t+.06,l,.115,1.19,.595,0x7d837e);
      }
    }
  }
  // 側道と平行な街路だけに縁石。交差点の幅を開けて、踏切両側の枝道につなぐ。
  for (const [a,b] of [[12028,12039],[12047,12055],[12063,12085]]) {
    const edge = (s: number) => -31.35+Math.max(0,s-12059)/27;
    line(a,edge(a),b,edge(b),.38,.16,.079,0xc4c0b5);
  }
  for (const gate of [12043,12059]) for (const side of [-1,1]) {
    const s = gate+side*2.69;
    line(s,-14.2,s,-3.6,.35,.17,.43,0xcfcbc0);
    for (const l of [-14,-9,-4]) line(s,l-.06,s,l+.06,.1,.73,.88,0x8f9495);
    line(s,-14,s,-4,.11,.13,1.16,0xc8cdcb);
    line(s,-30,s,-26.5,.33,.16,.08,0xb6b3aa);
    line(s,12.6,s,17,.33,.16,.08,0xb6b3aa);
  }
}
