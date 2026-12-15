// 駅の保護帯や線路際を除く前はつながっていても、描画用に切った後には
// ①接続先のない踏切、②接続済みと記録された短い進入路だけが残る。
// 近くの道へ一律に延ばさず、確認した取り付け先が実際に残っている場合だけ補う。
// 数値は踏切中心からの距離と外側線路からの奥行き (m)。駅を迂回する曲がりは
// 地図そのものではなく、ゲーム内のホーム・駅舎寸法に合わせた街区の演出。
import type { RoadApproaches, crossingSpans } from './crossing-roads';
import type { Street } from './street-network';
import { CROSSING_END } from './road-profile';

type Gate = ReturnType<typeof crossingSpans>[number];
type Point = [number, number];
type Join = {
  side: -1 | 1;
  path: Point[];
  // 切り残された孤立片だけ置き換える。末端がこの位置から外れていたら触らない。
  stub?: Point;
  // 線路側で切れた既存の道路の先端だけ、取り付け部の向きに直す。
  trim?: number;
  // 歩道のみ。道路ではなく公園内の地図にある駐車場が終点。
  lot?: true;
  // 踏切の線路側へ折れていた生活道路を、同じ側の二つの丁字路に戻す。
  branch?: Point[];
  corners?: [Point, Point][];
};
type Clear = (s: number, l: number, halfAlong: number, halfAcross: number) => boolean;

const access: Record<string, Join[]> = {
  // 紀ノ川停車場線・紀ノ川駅南側。駅端の一律12mの保護帯で切れた同じ街路に復帰。
  mw9691: [
    { side: -1, path: [[0,14],[-2.2,19],[-6.4,22.5]], trim: 11 },
    { side: 1, path: [[0,17],[0,23],[2,26],[5.5,28],[11.7,29.8]] },
  ],
  mw9925: [
    { side: -1, path: [[0,17],[0,23],[-1.5,26],[-4,27],[-6.9,27.5]] },
    { side: 1, path: [[0,15],[.8,19],[4.1,26.5]] },
  ],
  // 孝子。北側は県道まで。柳池川手前では橋の桁を接続先にせず、川を避けた側道に戻す。
  mw4422: [
    { side: -1, path: [[0,15],[0,24.3]] },
    { side: 1, path: [[0,15],[0,22.9]], stub: [0,11.3] },
  ],
  mw3394: [
    { side: -1, path: [[0,14],[1,17],[4,19],[9,20],[23,18],[41,13],[60,10.8],[90.4,9.3]], trim: 38 },
  ],
  // 和歌山港線。単線区間の側道が線路際で間引かれるので、隣の街区まで後退させる。
  mw13395: [
    { side: 1, path: [[0,14],[1,17],[4,20],[10,21],[42,23],[74.2,25]] },
  ],
  // 羽倉崎。1番線の外から日根野羽倉崎線の西側支線へ、反対は駐車場の横の生活道路へ。
  iz2294: [
    { side: -1, path: [[0,14],[1,18],[5,21],[11,22],[32.2,20.8]] },
    { side: 1, path: [[0,14],[1,18],[4.5,23],[6.1,28.2]] },
  ],
  // 岡田浦停車場線と南側の街路。ホーム際は直角を保ち、駅舎・駅前の外側で曲げる。
  iz4840: [
    { side: -1, path: [[0,16],[0,23],[1.3,26],[4.5,28],[10,28.1]] },
    { side: 1, path: [[0,15],[0,23],[1.5,26],[4.5,27.8]] },
  ],
  iz4995: [
    { side: -1, path: [[0,15],[0,23],[-1.5,26],[-5,27.5],[-14,27.8],[-16.9,27.9]] },
    { side: 1, path: [[0,15],[0,23],[-1.5,26],[-5,27.5],[-16,27.8],[-20.3,28.2]] },
  ],
  // 尾崎・鳥取ノ荘・箱作。地図上で1本のwayでも、線路や駅端のクリップ後に
  // その最初の数mしか残っていない例。停車場側は駅前広場を避けてその裏に通す。
  iz8721: [
    {
      side: -1, stub: [0,16.6],
      path: [[0,14],[-2,17],[-7,18],[-16,16],[-26.2,12.4],[-34,12.6],[-56.2,16.6]],
      corners: [[[-29.4,7.6],[-26.2,12.4]]],
    },
  ],
  iz10542: [
    { side: 1, path: [[0,15],[1,18],[4,20],[12,22],[25,23.5],[56,28],[93,35],[131,36],[160,32.4],[170,31],[175,31.7],[178,33.4]], stub: [22.9,23.2], trim: 19 },
  ],
  iz10796: [
    { side: 1, path: [[0,15],[1,18],[5,20],[13,20],[23.9,20]] },
  ],
  iz12626: [
    { side: 1, path: [[0,15],[1.5,19],[5,22],[12,24],[15.5,28.5]], stub: [0,16.5] },
  ],
  iz12998: [
    { side: 1, path: [[0,14],[1,18],[5,21],[11,22],[45,23],[78,21],[96,17]] },
  ],
  iz13481: [
    { side: -1, path: [[0,14],[1,18],[5.6,23],[7.2,29.7]], trim: 25 },
  ],
  iz15779: [
    {
      side: -1, path: [[0,15],[1,19],[4,22],[10,23],[31,23.4]], stub: [8.8,23.4],
      branch: [[-24.2,8.7],[-16,9.4],[-7.7,10.9],[0,14]],
      corners: [[[-7.7,7.9],[-7.7,10.9]], [[-17.3,5.6],[-23.2,6.1]]],
    },
  ],
  // 諏訪ノ森の千鳥配置の両端・貝塚の分岐手前。
  'suwa-south': [
    { side: -1, path: [[0,15],[1,21],[5,25],[14,27],[19,27.5],[21.6,28.1]] },
  ],
  suwanomori: [
    { side: -1, path: [[0,15],[-1,21],[-5,25],[-17,27],[-25,27.5],[-28.9,27.7]], trim: 23 },
  ],
  'kaizuka-north': [
    { side: -1, path: [[0,15],[1.5,19],[6,22],[14,24.5],[18,27.5],[19.5,31.6]], trim: 27 },
  ],
  // 歩行者用の踏切に車道を引き込まない。駅構内の連絡踏切は公道ではないので対象外。
  iz5134: [
    { side: -1, path: [[0,13],[-2,39.4]] },
    { side: 1, path: [[0,10],[-2.7,14.5]] },
  ],
  // せんなん里海公園。山側は沿線の生活道路、海側は園内の駐車場へ。
  iz13805: [
    { side: -1, path: [[0,11],[-4,15],[-14,16],[-29,14],[-42.5,13.6]] },
    { side: 1, path: [[0,14],[2,31],[-7,44],[-19,51],[-23,61],[-18,77],[-10,96]], lot: true },
  ],
  iz14342: [
    { side: -1, path: [[0,12],[2,16.4]] },
    { side: 1, path: [[0,11],[-4,24],[-12,32],[-46,45],[-80,56],[-98,66],[-109,78]], lot: true },
  ],
  mw8448: [
    { side: -1, path: [[0,12],[-1.2,24.2]] },
    { side: 1, path: [[0,14],[-.2,45.5]] },
  ],
  mw8572: [
    { side: -1, path: [[0,11],[-2,14],[-7,18.6]] },
    { side: 1, path: [[0,12],[-3,15],[-15,16],[-31.9,18.4]] },
  ],
};

type Destination = { lane: Street; s: number; l: number; cut?: number; head?: boolean };

// 舗装済みの中心線に着地。近くに見えても高架や別の道路で代用しない。
function landing(lanes: Street[], except: Street | undefined, s: number, l: number, join: Join, foot: boolean) {
  let best: Destination | undefined, limit = 1.3;
  for (const lane of lanes) {
    if (lane === except || (!foot && lane.cls === 4)) continue;
    const p = lane.pc;
    for (let i = 2; i < p.length; i += 2) {
      const a = p[i-2], b = p[i-1], x = p[i], y = p[i+1];
      if (s < Math.min(a,x) - limit || s > Math.max(a,x) + limit ||
          l < Math.min(b,y) - limit || l > Math.max(b,y) + limit) continue;
      const dx = x-a, dy = y-b;
      const u = Math.max(0,Math.min(1,((s-a)*dx+(l-b)*dy)/(dx*dx+dy*dy || 1)));
      const ps = a+u*dx, pl = b+u*dy;
      const error = Math.hypot(s-ps,l-pl);
      if (error >= limit) continue;
      const head = Math.hypot(p[0]-ps,p[1]-pl) < Math.hypot(p.at(-2)!-ps,p.at(-1)!-pl);
      const j = head ? 0 : p.length-2;
      const trim = Math.hypot(p[j]-ps,p[j+1]-pl);
      if (join.trim) {
        // 直線距離だけでは湾曲して戻ってくる別の街区まで消してしまう。
        const step = head ? 2 : -2, end = head ? i-2 : i;
        let removed = Math.hypot(p[end]-ps,p[end+1]-pl);
        for (let t = j; t !== end && removed <= join.trim; t += step)
          removed += Math.hypot(p[t+step]-p[t],p[t+step+1]-p[t+1]);
        if (removed > join.trim) continue;
      }
      if (!foot && (join.trim || trim < .05)) {
        best = { lane, s: ps, l: pl, head, cut: head ? i : i-2 };
      } else best = { lane, s: ps, l: pl };
      limit = error;
    }
  }
  return best;
}

function canPave(path: Point[], w: number, clear: Clear) {
  return path.slice(1).every(([x,y],i) => {
    const [a,b] = path[i], len = Math.hypot(x-a,y-b), n = Math.ceil(len);
    if (len < .1) return false;
    const hs = w/2 * Math.abs(y-b)/len + .15, hl = w/2 * Math.abs(x-a)/len + .15;
    for (let j = 0; j <= n; j++) {
      const t = j/n;
      if (!clear(a+t*(x-a), b+t*(y-b), hs, hl)) return false;
    }
    return true;
  });
}

// 元の交差点から線路際へ突き出した短い先端だけを戻す。
// 両地点が実際の頂点に一致する場合に限る。未確認の位置へは延ばさない。
function endAtCorner(lanes: Street[], [a,b]: Point, [x,y]: Point) {
  for (const lane of lanes) {
    const p = lane.pc;
    const head = Math.hypot(p[0]-a,p[1]-b) < .14;
    if (!head && Math.hypot(p.at(-2)!-a,p.at(-1)!-b) >= .14) continue;
    const step = head ? 2 : -2;
    let length = 0;
    for (let i = head ? 2 : p.length-4; i > 0 && i < p.length-2; i += step) {
      length += Math.hypot(p[i]-p[i-step],p[i+1]-p[i-step+1]);
      if (length > 6.5) break;
      if (Math.hypot(p[i]-x,p[i+1]-y) > .14) continue;
      lane.pc = head ? [x,y,...p.slice(i+2)] : [...p.slice(0,i),x,y];
      return;
    }
  }
}

export function restoreCrossingStreets(
  lanes: Street[], gates: Gate[], approaches: RoadApproaches, clear: Clear,
  atLot: (s: number, l: number) => boolean,
) {
  let count = 0;
  for (const { c, lo, hi } of gates) {
    // reverseRoute は 'u'、区間連結は 'a' / 'b' を先頭に付ける。
    const match = /^([ab]*)(u?)(iz\d+|mw\d+|suwa-south|suwanomori|kaizuka-north)$/.exec(c.id);
    if (!match) continue;
    const flip = match[2] ? -1 : 1;
    const linked = approaches.get(c.id);
    if (!linked) continue;
    for (const join of access[match[3]] ?? []) {
      const side = flip * join.side, k = side < 0 ? 0 : 1, edge = k ? hi : lo;
      if (linked[k] !== !!join.stub) continue;
      const point = ([ds,d]: Point): Point => [c.s+ds*flip,edge+d*side];
      const start = point([0,CROSSING_END]);
      let old: Street | undefined;
      if (join.stub) {
        const [s,l] = point(join.stub);
        old = lanes.find(({pc:p}) => {
          const d = (i: number,j: number) => Math.hypot(p[i]-start[0],p[i+1]-start[1]) < .05 &&
            Math.hypot(p[j]-s,p[j+1]-l) < .6;
          return d(0,p.length-2) || d(p.length-2,0);
        });
        if (!old) continue;
      }
      const [s,l] = point(join.path.at(-1)!);
      const dest = join.lot ? undefined : landing(lanes,old,s,l,join,!!c.foot);
      if (join.lot ? !c.foot || !atLot(s,l) : !dest) continue;
      const w = c.roadWidth ?? 6, width = dest?.cut === undefined ? w : dest.lane.w;
      const path: Point[] = [start,...join.path.slice(0,-1).map(point),[dest?.s ?? s,dest?.l ?? l]];
      if (!canPave(path, Math.max(width,w), clear)) continue;
      if (old) lanes.splice(lanes.indexOf(old),1);
      if (dest?.cut !== undefined) {
        // 同じ道路へは断面を共有する1本の舗装として戻す。並走する区間を作らない。
        const {lane,cut,head} = dest, p = lane.pc;
        if (Math.hypot(p[cut]-dest.s,p[cut+1]-dest.l) < .1) path.pop();
        if (head) { lane.pc = [...path.flat(),...p.slice(cut)]; lane.first = w; }
        else { lane.pc = [...p.slice(0,cut+2),...path.reverse().flat()]; lane.last = w; }
      } else {
        lanes.push({ pc: path.flat(), cls: c.foot ? 4 : 3, w, first: w, last: w });
      }
      linked[k] = true;
      count++;
      if (join.branch) {
        const branch = join.branch.map(point);
        const [a,b] = branch[0];
        const start = landing(lanes, undefined, a, b, join, false);
        if (!start || Math.hypot(start.s-a, start.l-b) > .16) continue;
        branch[0] = [start.s,start.l];
        if (!canPave(branch, w, clear)) continue;
        lanes.push({ pc: branch.flat(), cls: 3, w, first: w, last: w });
      }
      for (const [tip,corner] of join.corners ?? []) endAtCorner(lanes, point(tip), point(corner));
    }
  }
  return count;
}
