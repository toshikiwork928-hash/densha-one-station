import { ebisuLoop, expresswaySteel } from './north/loop';
import { terminalSection } from './north/namba';
import { minatoFrame } from './field/minato-spans';
import { shadeRoad, shadeFoot } from './field/rinku-ground';
import { rinkuRamp } from './rinku-ramps';
import { northPart } from './north/field';
import type { GameContext } from '../core/context';
import { M, P, type ChunkedBatch } from './batch';
import { getTerrain } from './terrain';
import { portDeck, type PortFork } from './port-interchange';
import { reserveRoad } from './road-verge';
import { bridgeReplacesHighway } from './airport-link-roads';
import type { buildRoadCollisionIndex } from './road-collision';
import { bridgeForks, joinDeckWays, type Highway } from './viaduct-graph';
import { bridgeLanding, type Landing } from './viaduct-landing';
import { deckSections, fitParallelDecks, forkSections, sweepDeck, type Section } from './viaduct-profile';
import { prepareTadaokaBridge, sweepTadaoka } from './tadaoka-bridge';
import { viaductClearance } from './viaduct-clearance';
import type { Street } from './street-network';

type Limits = {
  approachDecks?: ReturnType<typeof viaductClearance>;
  ground(s: number): number;
  gap(s: number, l: number): number;
  nearLine(s0: number, s1: number, l0: number, l1: number): boolean;
  inReserved(s0: number, s1: number, l0: number, l1: number): boolean;
  underNear(s: number, l: number, m: number): boolean;
  streets: ReturnType<typeof buildRoadCollisionIndex>;
  surfaceStreets?: readonly Street[];
  port?: PortFork;
};

/** 桁の高さと範囲を先に確定し、下道・線路を外して橋脚を置いた後、家屋の配置側へ空間を渡す。 */
export function buildViaducts(ctx: GameContext, rows: Highway[], chunks: ChunkedBatch, limits: Limits) {
  const { track, route } = ctx, T = getTerrain(ctx), bridge = route.airportBridge;
  const { ground, gap, nearLine, inReserved, underNear, streets } = limits;
  const occupancy = viaductClearance(track, T), { rest, forks } = bridgeForks(rows);
  const loop=ebisuLoop(ctx,rest,ground);
  const highways = joinDeckWays(loop?.rest??rest);
  const S0 = route.extent.from - 60, S1 = route.extent.to + 60;
  // The Hanshin expressway continues past the buffers at Namba. Keep
  // the surveyed continuation at that end only, in either direction.
  // The terrain sampling limits and rail extent are independent.
  const terminal=terminalSection(route);
  const roadStart=terminal?.rev?-Infinity:S0;
  const roadEnd=terminal&&!terminal.rev?Infinity:S1;
  // Hanshin 15 crosses both single-track Warren spans obliquely.
  // Work in the actual bridge frame, including reverse and through courses.
  const yamato=route.coastalLandmarks?.find(m=>m.label==='大和川橋梁');
  // Reserve the air above each ramp as well as the deck thickness.
  const towardNamba=route.stations.findIndex(t=>t.name==='堺')<route.stations.findIndex(t=>t.name==='なんば')?1:-1;
  const lanes=yamato?viaductClearance(track,T):undefined;
  const frame=minatoFrame(route);
  // The oblique crossing north of Kitasukematsu is separate from the
  // level crossing at 2382. Restrict the lining to high deck sections.
  const sukematsu=(s:number,l:number)=>!!frame&&Math.abs(frame.physical(s)-2270)<98&&Math.abs(l-2)<76;
  const supports: { a: Section; b: Section; length: number; start: boolean; pilot: boolean }[] = [];
  const span = (a: Section, b: Section, d: number, start: boolean, pilot = false) => {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    if (length < .05 || a.s < roadStart || a.s > roadEnd) return d;
    const batch = chunks.at(a.s);
    batch.parent = null;
    (pilot ? sweepTadaoka : sweepDeck)(batch, a, b, d, length);
    if(a.loop===3)expresswaySteel(ctx,a,b,length);
    const liner=sukematsu(a.s,a.l)&&sukematsu(b.s,b.l)&&Math.min(a.h,b.h)>8.8;
    if(liner || yamato && Math.abs(a.s-yamato.s)<106 && Math.abs(a.l)<90 && a.h>4){
      const rise=b.y-a.y;
      northPart(ctx.scene,'Soffit',M((a.x+b.x)/2,(a.y+b.y)/2-1.8,(a.z+b.z)/2,
        Math.atan2(dx,dz),2*Math.min(a.radius,b.radius),liner?.83:1,Math.hypot(length,rise),-Math.atan2(rise,length)));
    }
    const radius = Math.max(a.radius, b.radius);
    if(bridge)shadeRoad(ctx,a,b);
    reserveRoad(ctx, [a, b], radius * 2);
    const nx = dz / length, nz = -dx / length;
    const corner = Math.max(...[a, b].map(p => p.radius * Math.abs(p.nx * nz - p.nz * nx)));
    occupancy.add({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx, nz, rw: radius + .12,
      rl: length / 2 + corner + .1, bottom: Math.min(a.y, b.y) - (a.loop===3?2.36:liner?2.1:1.9), top: Math.max(a.y, b.y) + (a.loop===3?2.4:1) });
    if(yamato&&Math.abs(a.s-yamato.s)<900)
      lanes?.add({x:(a.x+b.x)/2,z:(a.z+b.z)/2,nx,nz,rw:radius,rl:length/2+corner,
        bottom:Math.min(a.y,b.y),top:Math.max(a.y,b.y)+4.5});
    supports.push({ a, b, length, start, pilot });
    return d + length;
  };
  for(const path of loop?.paths??[]){
    let distance=0;
    for(let i=1;i<path.length;i++)distance=span(path[i-1],path[i],distance,i===1);
  }
  for (const fork of forks) {
    let distance = 0;
    const paths = forkSections(fork, track, ground, s => T.trackY(s) - ground(s) + 10);
    const pilot = prepareTadaokaBridge(ctx, paths);
    paths.forEach((path, k) => {
      if (k >= 2) distance = 0;
      for (let i = 1; i < path.length; i++) distance = span(path[i - 1], path[i], distance, i === 1 && k !== 1, pilot);
    });
  }
  // 同じ高さで並走する車道だけ桁を共有する。接続点で前後に続く道路や、上下に交差する道路は別の桁を持つ。
  const parallelDeck = (pts: number[], s: number, l: number, h: number, ds: number, dl: number, w: number) => {
    let spacing = Infinity;
    for (let i = 3; i < pts.length; i += 3) {
      const x = pts[i - 3], y = pts[i - 2], dx = pts[i] - x, dy = pts[i + 1] - y, len2 = dx * dx + dy * dy;
      if (!len2 || Math.abs(ds * dx + dl * dy) < .96 * Math.hypot(ds, dl) * Math.sqrt(len2)) continue;
      const u = ((s - x) * dx + (l - y) * dy) / len2;
      if (u < 0 || u > 1 || Math.abs(h - (pts[i - 1] + (pts[i + 2] - pts[i - 1]) * u)) > 1.5) continue;
      spacing = Math.min(spacing, Math.hypot(s - x - u * dx, l - y - u * dy));
    }
    // 中心線が12m以内でも、車道幅が触れていなければ独立した桁を残す。
    return spacing < Math.min(12, w - .25) ? spacing : undefined;
  };
  const profiles: { path: Section[]; draw(): void }[] = [];
  const rinku = bridge && route.stations.find(st => st.name === 'りんくうタウン');
  const buildHighway = (w: number, pts: number[], k: number) => {
    const n = pts.length / 3;
    const P3: { s: number; l: number; h: number }[] = [];
    for (let i = 0; i < n; i++) P3.push({ s: pts[i * 3], l: pts[i * 3 + 1], h: pts[i * 3 + 2] });
    if (P3.length < 2) return;
    // One elevated pedestrian way doubles back across itself beside
    // Rinku. Replace the overlapping return by a rounded, level elbow.
    if(bridge&&w===7){
      const sign=bridge.islandAtStart?-1:1;
      const origin=sign===1?bridge.from:bridge.to;
      const i=P3.findIndex(p=>Math.abs((p.s-origin)*sign+716.3)<.1&&Math.abs(2+(p.l-2)*sign-111.9)<.1);
      const first=sign>0?i:i-3;
      if(i>=0&&first>0&&first+4<P3.length){
        const path=P3.slice(first,first+4);
        if(path.some(p=>Math.abs((p.s-origin)*sign+724.7)<.1&&Math.abs(2+(p.l-2)*sign-106.8)<.1)){
          const turn=[{s:1985.3,l:106.0,h:6.9},{s:1987.5,l:107.0,h:6.1}].map(p=>({
            s:origin+sign*(p.s-2700),l:2+sign*(p.l-2),h:p.h
          }));
          P3.splice(first,4,...(sign>0?turn:turn.reverse()));
        }
      }
    }
    // 細かく分ける（線路の曲がりに沿わせる）
    const Q: { s: number; l: number; h: number; skip?: boolean; merged?: boolean; wide?: number }[] = [];
    for (let i = 0; i + 1 < P3.length; i++) {
      const a = P3[i], c = P3[i + 1], m = Math.max(1, Math.ceil(Math.hypot(c.s - a.s, c.l - a.l) / 10));
      for (let k = i ? 1 : 0; k <= m; k++) Q.push({ s: a.s + (c.s - a.s) * k / m, l: a.l + (c.l - a.l) * k / m, h: a.h + (c.h - a.h) * k / m });
    }
    // 元データの高さで照合する。架線を避ける補正後は別の層も同じ高さになる。
    if (highways[k][2] !== 1) for (let i = 0; i + 1 < Q.length; i++) {
      const a = Q[i], c = Q[i + 1];
      for (let j = 0; j < highways.length; j++) {
        if (j === k || highways[j][2] === 1 || highways[j][0] !== w) continue;
        const spacing = parallelDeck(highways[j][1] as number[], (a.s + c.s) / 2, (a.l + c.l) / 2,
          (a.h + c.h) / 2, c.s - a.s, c.l - a.l, w);
        if (spacing === undefined) continue;
        if (j < k) a.merged = true;
        else a.wide = Math.max(a.wide ?? w / 2, w / 2 + spacing);
      }
    }
    // 線路の上・近くは架線の上を越える高さへ上げ、前後は 6% の勾配でならす。地上へ下りるランプが線路に近い所は描かない
    const sc = (q: number) => Math.max(route.extent.from, Math.min(route.extent.to, q));
    // りんくうタウンの横断通路は3階ホームの下を通る。一般の跨線道路とは上下関係が逆になる。
    const underRinku = rinku && P3.some((a,i) => {
      const b = P3[i + 1];
      return b && a.s > rinku.platform.from && a.s < rinku.platform.to
        && (a.l - 2) * (b.l - 2) <= 0 && Math.abs(b.l - a.l) > Math.abs(b.s - a.s);
    });
    for (const q of Q) {
      if (underRinku) {
        q.h = Math.min(q.h, Math.max(0, T.trackY(sc(q.s)) - ground(q.s) - 4.8));
        continue;
      }
      if (yamato && q.h>4 && Math.abs(q.s-yamato.s)<105 && Math.abs(q.l)<42) {
        // Top of gusset +9.60. Keep the 1.8 m deck soffit above it.
        q.h=Math.max(q.h,track.trackAt(yamato.s).y+13.1-ground(q.s));
      }
      if (gap(q.s, q.l) > w / 2 + 15 && !nearLine(q.s - w / 2 - 6, q.s + w / 2 + 6, q.l - w / 2 - 6, q.l + w / 2 + 6)) continue;
      if (q.h < 4) { q.skip = true; continue; }
      q.h = Math.max(q.h, T.trackY(sc(q.s)) - ground(q.s) + 10);
    }
    const dist = (a: { s: number; l: number }, b: { s: number; l: number }) => Math.hypot(a.s - b.s, a.l - b.l);
    for (let i = 1; i < Q.length; i++) if (Q[i].h > 4) Q[i].h = Math.max(Q[i].h, Q[i - 1].h - .06 * dist(Q[i], Q[i - 1]));
    for (let i = Q.length - 2; i >= 0; i--) if (Q[i].h > 4) Q[i].h = Math.max(Q[i].h, Q[i + 1].h - .06 * dist(Q[i], Q[i + 1]));
    const landings: [Landing | undefined, Landing | undefined] = [undefined, undefined];
    // 専用の関空・りんくう景観、明示的に並行する別桁は既存の境界を変えない。
    if (!bridge && highways[k][2] !== 1 && limits.surfaceStreets?.length) {
      const allowed = (s: number, l: number, width: number) => {
        const r = width / 2;
        return !underNear(s, l, r) && !T.riverNear(s, l, r) && gap(s, l) > r + 7 &&
          !nearLine(s - r, s + r, l - r, l + r) && !inReserved(s - r, s + r, l - r, l + r) &&
          Math.abs(T.terrainY(s, l) - ground(s)) < 1.1;
      };
      for (const [side, end, inner] of [[0, Q[0], Q[1]], [1, Q.at(-1)!, Q.at(-2)!]] as const) {
        if (end.skip || end.merged || inner.skip || inner.merged) continue;
        const landing = bridgeLanding(inner, end, w, limits.surfaceStreets, allowed);
        if (!landing) continue;
        // 舗装高さは地上道路とそろえる。数cmの段差・隣の路肩線を跨いで延ばさない。
        landings[side] = landing;
      }
      if (landings[0]) Q.unshift(landings[0]);
      if (landings[1]) Q.push(landings[1]);
    }
    const profile = deckSections(track, ground, Q, w);
    if(bridge)rinkuRamp(ctx,profile,w);
    for (const [edge, landing] of [[profile[0], landings[0]], [profile.at(-1)!, landings[1]]] as const) {
      if (!landing) continue;
      edge.radius = landing.w / 2;
      edge.y += T.reliefY(landing.s, landing.l);
      edge.groundJoin = true;
    }
    for (let i = 0; i < Q.length - 1; i++) {
      const wide = Q[i].wide;
      if (!wide || Q[i].merged) continue;
      profile[i].radius = Math.max(wide, profile[i].radius);
      profile[i + 1].radius = Math.max(wide, profile[i + 1].radius);
    }
    // Carry the extra width of a shared deck through a gradual gore.
    // A single ten-metre chord must not lose an entire lane at a merge.
    if(yamato){
      const taper=(a:Section,b:Section)=>{
        const along=(b.s-yamato.s)*towardNamba;
        if(a.groundJoin||b.groundJoin||along< -700||along>7350)return;
        b.radius=Math.max(b.radius,a.radius-.125*Math.hypot(a.x-b.x,a.z-b.z));
      };
      for(let j=1;j<profile.length;j++)taper(profile[j-1],profile[j]);
      for(let j=profile.length-1;j>0;j--)taper(profile[j],profile[j-1]);
    }
    // Cap the exposed end perpendicular to the last visible ramp chord,
    // independent of the next (absorbed) section's tangent.
    if(yamato)for(let i=1;i+1<Q.length;i++){
      if(!!Q[i].merged===!!Q[i-1].merged||Math.abs(Q[i].s-yamato.s)>700)continue;
      const j=Q[i].merged?i-1:i,a=profile[j],b=profile[j+1];
      const d=Math.hypot(b.x-a.x,b.z-a.z);
      if(d>.05){profile[i].nx=(b.z-a.z)/d;profile[i].nz=(a.x-b.x)/d;}
    }
    const fork = limits.port && portDeck(limits.port, highways[k], profile, track, ground);
    const draw = () => {
      let distance = 0;
      for (let i = 0; i + 1 < Q.length; i++) {
        const a = Q[i], c = Q[i + 1];
        if (a.skip || c.skip || a.merged || profile[i].omit || profile[i+1].omit) continue;
        // 関空連絡橋の道路桁は専用景観と重なるため、OSM の同区間だけ省く。
        if (bridge && bridgeReplacesHighway(bridge, (a.s + c.s) / 2, (a.l + c.l) / 2, w)) continue;
        distance = span(fork?.(i,i+1) ?? profile[i], fork?.(i+1,i) ?? profile[i+1], distance, distance === 0);
      }
    };
    if (highways[k][2] === 1) profiles.push({ path: profile, draw });
    else draw();
  };
  highways.forEach((hw, k) => buildHighway(hw[0] as number, hw[1] as number[], k));
  fitParallelDecks(profiles.map(p => p.path));
  for (const p of profiles) p.draw();

  // 支点を固定ピッチで強行しない。2.5m ごとに候補を探し、交差する下道・線路と
  // 他の桁を避ける。本線から離れた分流路は実際の支点から s/lat に逆投影する。
  let elapsed = 0;
  for (const { a, b, length, start, pilot } of supports) {
    if (start) elapsed = 25;
    const steps = Math.ceil(length / 2.5), nx = (b.z - a.z) / length, nz = (a.x - b.x) / length;
    for (let i = 0; i < steps; i++, elapsed += length / steps) {
      if (elapsed < 26) continue;
      const u = i / steps, y = a.y + (b.y - a.y) * u;
      if (y - ground(a.s) < 3.55) continue;
      const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
      let s = a.s + (b.s - a.s) * u;
      for (let j = 0; j < 2; j++) {
        const p = track.trackAt(s);
        s += (x - p.x) * p.rz - (z - p.z) * p.rx;
      }
      const p = track.trackAt(s), l = (x - p.x) * p.rx + (z - p.z) * p.rz;
      const rx = (a.radius + (b.radius - a.radius) * u) * .82;
      if (gap(s, l) < 4.5 + rx || nearLine(s - 2, s + 2, l - 2, l + 2) || inReserved(s - 2, s + 2, l - 2, l + 2)) continue;
      // 試走区間の下道はワールド座標の直線。曲線上の s/l 補間との差も取って橋脚を離す。
      const clearance = pilot ? 9 : 7;
      if (underNear(s, l, 2) || streets.intersectsBuilding(s, l, clearance, clearance, 0)) continue;
      const bottom = T.terrainY(Math.max(S0 + 60, Math.min(S1 - 60, s)), l);
      if (y - bottom < 3.4) continue;
      const column = { x, z, nx, nz, rw: 1.25, rl: 1.25, bottom, top: y - 1.8 };
      const cap = { x, z, nx, nz, rw: rx, rl: 1.3, bottom: y - 3, top: y - 1.8 };
      if (occupancy.hits({ ...column, top: y - 3.1 }) || occupancy.hits({ ...cap, top: y - 2.8 })) continue;
      if (y - ground(s) < 7.6 && streets.intersectsBuilding(s, l, 2 * rx, 3.2, Math.atan2(nx, -nz) - p.phi)) continue;
      if(lanes?.hits(column)||lanes?.hits(cap))continue;
      // Include vehicle headroom above lower ramp decks, in addition to the
      // physical slab. Keep searching along the same highway for a free support.
      if (bridge && occupancy.hits({ ...cap, bottom:y-5.35, top:y-2.8 })) continue;
      // At the outer cut-off two airport carriageways meet on unequal
      // grades. Check the underside of the lower one closer to the seat.
      if (bridge && Math.abs(l-2)>320 && occupancy.hits({...column,top:y-2.24})) continue;
      if (limits.approachDecks?.hits({...cap,bottom,top:y-1.82})) continue;
      if(bridge)shadeFoot(ctx,x,z);
      occupancy.add(column);
      occupancy.add(cap);
      const batch = chunks.at(s), yaw = Math.atan2(-nz, nx);
      batch.parent = null;
      batch.add('body', P.boxB, M(x, bottom, z, yaw, 2.4, y - 1.8 - bottom, 2.4), 0xaeada5);
      if(sukematsu(s,l)&&y-bottom>8.8&&gap(s,l)>10&&!streets.intersectsBuilding(s,l,4.5,4.5,0)){
        northPart(ctx.scene,'Plinth',M(x,bottom,z,yaw,2.23,1,2.23));
      }
      batch.add('body', P.box, M(x, y - 2.4, z, yaw, rx * 2, 1.2, 2.6), 0xaeada5);
      elapsed = 0;
    }
  }
  return occupancy;
}
