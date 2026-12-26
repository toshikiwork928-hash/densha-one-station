import { shadeRoad, shadeFoot } from './field/rinku-ground';
import { viaductClearance } from './viaduct-clearance';
import { openRamp } from './rinku-ramps';
import { reserveRoad } from './road-verge';
import { southFixtures } from './field/south';
// 関西国際空港連絡橋。中央は道路の下を鉄道が通るトラス、両端は道路が線路の脇へ開く。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import type { Track } from '../route/track';
import { airport } from '../route/routes/airport';
import { sectionFrame } from './section-frame';
import { AirportParts, airportRailCorridors, buildAirportJunction, setAirportRailCorridors } from './airport-junction';
import { buildAirportArchitecture } from './airport-architecture';
import { buildKixStation } from './kix-station';
import { getTerrain } from './terrain';
import { buildAirportAircraft } from './airport-aircraft';
import { airportLinkRoadLat, bridgeApproaches } from './airport-link-roads';
import { buildRinkuCanopy } from './rinku-canopy';
import { GeoBatch } from './batch';
import { deckSections, sweepDeck } from './viaduct-profile';
import { attachAirportMaterialTrial } from '../render/airport-material-trial';

function airportInboundFrame(ctx: GameContext): GameContext | null {
  if (!ctx.route.airportBridge?.islandAtStart) return ctx;
  const frame = sectionFrame(airport, ctx.route);
  if (!frame) return null;
  const real = ctx.track, L = airport.extent.to;
  const map = (s: number) => frame.mapS(s);
  const unmap = (s: number) => {
    let lo = airport.extent.from, hi = L;
    for (let i = 0; i < 36; i++) { const mid = (lo + hi) / 2; if (map(mid) > s) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const track: Track = {
    trackAt(s) {
      const t = real.trackAt(map(s)), p = real.at(map(s), frame.mapL(0), 0);
      return { ...t, x: p.x, y: p.y, z: p.z, phi: t.phi + Math.PI, rx: -t.rx, rz: -t.rz };
    },
    at: (s, lat, y) => real.at(map(s), frame.mapL(lat), y),
    gradeAt: s => -real.gradeAt(map(s)), limitAt: s => real.limitAt(map(s)), length: L,
    pathLat: s => frame.mapL(real.pathLat(map(s))),
    pathAt: (s, lat, y) => real.pathAt(map(s), -lat, y),
  };
  if(!ctx.state)return {...ctx,route:airport,track};
  const train = new Proxy(ctx.state.train, { get: (t, k) => k === 's' ? unmap(t.s) : Reflect.get(t, k) });
  const state = new Proxy(ctx.state, { get: (st, k) => k === 'train' ? train : Reflect.get(st, k) });
  return { ...ctx, route: airport, track, state };
}

export function buildAirportTerminal(ctx: GameContext): void {
  const base = airportInboundFrame(ctx);
  if (!base) return;
  const bridge = base.route.airportBridge;
  if (!bridge) return;
  buildAirportJunction(base);
  buildAirportArchitecture(base);
  buildKixStation(base);
  buildRinkuCanopy(base);
  buildAirportAircraft(base, ctx);
  if (base !== ctx) {
    const frame = sectionFrame(airport, ctx.route);
    if (frame) setAirportRailCorridors(ctx, airportRailCorridors(base).map(z => ({
      ...z, from: Math.min(frame.mapS(z.from), frame.mapS(z.to)), to: Math.max(frame.mapS(z.from), frame.mapS(z.to)),
      lat0: Math.min(frame.mapL(z.lat0), frame.mapL(z.lat1)), lat1: Math.max(frame.mapL(z.lat0), frame.mapL(z.lat1)),
    })));
  }
  const { from, to } = bridge, { track, scene } = base;
  const a = track.at(from, 2, 0), b = track.at(to, 2, 0);
  const sea = new THREE.Mesh(new THREE.BoxGeometry(14000, .1, Math.hypot(b.x-a.x,b.z-a.z)),
    new THREE.MeshPhongMaterial({ color: 0x749ba9, shininess: 55 }));
  sea.position.copy(a).lerp(b,.5); sea.position.y = -.64;
  sea.rotation.y = Math.atan2(a.x-b.x,a.z-b.z); sea.name = 'airport-sea'; scene.add(sea);

  const count = 30, span = (to-from)/count, steel = 0x85a5a6, concrete = 0xabaea7;
  const roadAt = (s: number, side: number) => airportLinkRoadLat(bridge, s, side);
  for (let i = 0; i < count; i++) {
    const start = from+i*span, parts = new AirportParts();
    const fittings=southFixtures(ctx,scene);
    const central = i >= 4 && i < count-4;
    for (let k = 0; k < 6; k++) {
      const s = start+k*span/6, t = s+span/6;
      for (const side of [-1,1]) {
        const road = (q:number,l:number,h:number) => track.at(q,roadAt(q,side)+l,h);
        const along = (l:number,h:number,w:number,d:number,col:number) =>
          parts.span(road(s,l,h),road(t,l,h),w,d,col);
        along(0,9.3,14.72,1.2,0x727f82);
        for (const l of [-7.12,7.12]) along(l,10.4,.42,1,0xbcc3be);
        for (const l of [-1.8,1.8]) parts.span(road(s,l,9.92),road(s+6,l,9.92),.15,.04,0xeae6cc);
        const lat = 2+side*5.7, truss = (q:number,h:number) => track.at(q,lat,h);
        if (central) {
          for (const h of [-1.45,8.45]) parts.span(truss(s,h),truss(t,h),.65,.72,steel);
          parts.span(truss(s,-1.45),truss(s,8.65),.52,.52,steel);
          // 節点板・上弦材下端の縁。既存インスタンスと同じ鋼材・コンクリート色。
          const node=truss(s,7.88);
          if (!fittings.place('Joint',node.x,node.y,node.z,-track.trackAt(s).phi))
            parts.span(truss(s,7.16),truss(s,8.65),.61,1.42,steel);
          parts.span(truss(s,8.04),truss(t,8.04),.91,.12,steel);
          parts.span(truss(s,-1.6),truss(s,.47),.61,1.38,steel);
          const walk = (q:number,h:number) => track.at(q,lat-side*.64,h);
          parts.span(walk(s,.05),walk(t,.05),.89,.18,concrete);
          parts.span(walk(s,.14),walk(s,1.21),.083,.083,steel);
          parts.span(walk(s,1.2),walk(t,1.2),.086,.086,steel);
          parts.span(walk(s,.69),walk(t,.69),.059,.059,steel);
          for (let n=1;n<5;n++) {
            const u=s+n*(t-s)/5;
            parts.span(walk(u,.13),walk(u,1.2),.065,.065,steel);
          }
          // End the maintenance rail and upper chord at the final central bay.
          if(i===count-5 && k===5){
            parts.span(walk(t,.13),walk(t,1.2),.083,.083,steel);
            parts.span(truss(t,-1.45),truss(t,8.65),.52,.52,steel);
          }
          // Longitudinal beam and flange under each road deck.
          const joist=(q:number,h:number)=>track.at(q,2+side*2.85,h);
          parts.span(joist(s,8.46),joist(t,8.46),.21,.51,steel);
          parts.span(joist(s,8.21),joist(t,8.21),.54,.084,steel);
          parts.span(truss(s,k%2 ? 8.45 : -1.45),truss(t,k%2 ? -1.45 : 8.45),.45,.45,steel);
        } else along(0,8.3,3,1.2,steel);
      }
      if (central) {
        for (const side of [-1,1]) {
          parts.span(track.at(s,2+side*5.7,5.97),track.at(s,2+side*3.2,8.41),.32,.29,steel);
          parts.span(track.at(s,2+side*5.7,8.02),track.at(t,2-side*5.7,8.02),.18,.16,steel);
        }
      }
      if (central) parts.span(track.at(s,-12.4,8.45),track.at(s,16.4,8.45),.65,.62,steel);
    }
    for (const side of [-1,1]) {
      const l = central ? 2+side*4 : roadAt(start,side);
      const top = track.at(start,l,central ? -2.225 : 7.7), foot = top.clone(); foot.y = -2;
      parts.span(foot,top,3.6,4.6,concrete);
      if (!central) {
        const p = track.at(start,2+side*3,-2.225), base=p.clone(); base.y=-2;
        parts.span(base,p,2.4,3.2,concrete);
      }
    }
    parts.span(track.at(start,-4,-1.55),track.at(start,8,-1.55),3.2,1.35,steel);
    parts.draw(scene,'airport-link-bridge');
    fittings.build();
  }
}

// Register the same elevated roadway that is actually drawn. In particular
// the rail datum is not the pavement level on the two mainland ramps.
export function buildAirportApproach(ctx: GameContext) {
  const base=airportInboundFrame(ctx),bridge=base?.route.airportBridge;
  if(!base||!bridge)return;
  const {track,scene}=base,{from,to}=bridge,span=(to-from)/30,concrete=0xabaea7;
  const roadAt=(s:number,side:number)=>airportLinkRoadLat(bridge,s,side);
  const terrain = getTerrain(base), supports = new AirportParts();
  const envelope=viaductClearance(ctx.track,getTerrain(ctx));
  const approach = new THREE.Group();
  approach.name = 'airport-road-approach';
  const pavement = new GeoBatch();
  for (const points of bridgeApproaches(bridge)) {
    const first = points[0], last = points[points.length - 1];
    const startY = track.trackAt(first.s).y + 9.84;
    // 北側の本土車線は分岐先のデッキが架線を避ける勾配で約4.74m持ち上がる。
    // 段差をつくらず、他の3端と同じく実際の桁端の高さに納める。
    const endY = terrain.dryY(last.s) + last.rise;
    const grade = points.map(p => {
      const y = startY + (endY - startY) * p.blend, railGap = Math.abs(p.lat - 2) - 2 - p.width / 2;
      const lift = (1 - THREE.MathUtils.smoothstep(railGap, 7, 17)) * (1 - p.blend ** 6);
      return { s: p.s, l: p.lat, h: y + lift * Math.max(0, track.trackAt(p.s).y + 9.84 - y) };
    });
    // 同じ断面から舗装・ガードレール・車線を描く。箱桁を並べたときの扇形の隙間がない。
    const profile = deckSections(track, () => 0, grade, first.width);
    const inward = first.s < last.s ? 1 : -1;
    // 車線が始まる橋台では箱桁と同じ接線、地図側では相手の折れ線の接線にそろえる。
    const setTangent = (index: number, t: THREE.Vector3) => {
      const q = profile[index], length = Math.hypot(t.x,t.z);
      q.nx = t.z / length;
      q.nz = -t.x / length;
    };
    const neighborS = first.s - inward * span / 6, side = first.lat < 2 ? -1 : 1;
    const start = track.at(first.s, first.lat, 0);
    setTangent(0, start.clone().sub(track.at(neighborS, roadAt(neighborS,side), 0)));
    const tip = profile.at(-1)!;
    const continuation = track.at(last.s + inward, last.lat + last.slope * inward, 0);
    setTangent(profile.length-1, continuation.sub(track.at(last.s,last.lat,0)));
    // 数cmの縁が開かないよう、路面だけを両岸の桁にほんの少し重ねる。
    const cover = (q: typeof tip, sign: number) => ({ ...q, x: q.x + q.nz * sign * .82, z: q.z - q.nx * sign * .82, y: q.y + .006 });
    const startCover = cover(profile[0],1), endCover = cover(tip,-1);
    if (inward < 0) profile.reverse();
    let distance = 0;
    for (let j = 0; j < profile.length; j++) {
      const q = profile[j], k = first.s > last.s ? profile.length - 1 - j : j;
      q.radius = points[k].width / 2;
      if(inward<0 && openRamp(q.s-from,side))q.open=side;
      q.joined = true;
      if (inward < 0) { q.nx *= -1; q.nz *= -1; }
    }
    const makeCover = (q: typeof tip, end: typeof tip) => ({ ...end, nx: q.nx, nz: q.nz, radius: q.radius, joined: true });
    if (inward > 0) {
      profile.unshift(makeCover(profile[0],startCover));
      profile.push(makeCover(profile.at(-1)!,endCover));
    } else {
      profile.unshift(makeCover(profile[0],endCover));
      profile.push(makeCover(profile.at(-1)!,startCover));
    }
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i-1], b = profile[i], length = Math.hypot(a.x-b.x, a.z-b.z);
      shadeRoad(ctx,a,b);
      sweepDeck(pavement, a, b, distance, length);
      // Register the actual deck footprint including the splayed ends. The
      // OSM ramp support planner must see these slabs on both running directions.
      if(length>.05){
        const nx=(b.z-a.z)/length,nz=(a.x-b.x)/length;
        const corner=Math.max(...[a,b].map(p=>p.radius*Math.abs(p.nx*nz-p.nz*nx)));
        envelope.add({x:(a.x+b.x)/2,z:(a.z+b.z)/2,nx,nz,rw:Math.max(a.radius,b.radius)+.12,
          rl:length/2+corner+.1,bottom:Math.min(a.y,b.y)-1.8,top:Math.max(a.y,b.y)+1});
      }
      if(a.s!==b.s)reserveRoad(ctx,[a,b],a.radius+b.radius);
      distance += length;
      // On the island, keep the last shaft off the split at the OSM joint.
      const setback=inward>0 && side>0 && profile.length-i<=3;
      if ((i+(setback?1:0)) % 6 === 0 && (a.l < -9 || a.l > 13)) {
        const top = new THREE.Vector3(a.x, a.y - 1.8, a.z), foot = top.clone();
        foot.y = Math.min(-2, terrain.groundY(a.s));
        shadeFoot(ctx,foot.x,foot.z);
        supports.span(foot, top, 2.4, 2.8, concrete);
      }
    }
  }
  pavement.build({ body: new THREE.MeshLambertMaterial({ vertexColors: true }) }, approach);
  scene.add(approach);
  supports.draw(scene,'airport-road-piers');
  if(ctx.env)attachAirportMaterialTrial(ctx);
  return envelope;
}
