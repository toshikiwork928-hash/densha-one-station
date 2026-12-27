// The platform slabs, furniture, timetable and wire geometry are shared
// with the other custom stations. Only replace the external hall here.
import type { Group, Object3D, Scene } from 'three';
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { catenaryPoles } from '../catenary';
import { hasNorthPart, northPart } from './field';
import { terminalSection } from './namba';

// Only a successfully installed shelter carries its own lighting. The
// model cache has already been released when createNightLights runs.
type Bay = { s:number; lat:number; width:number };
const fitted = new WeakMap<Object3D, { bays:Bay[]; lamps:{s:number;lat:number}[] }>();

export function shinLighting(scene:Scene) {
  const hall = scene.children.find(o => o.name==='station-hall-新今宮');
  return hall && fitted.get(hall);
}

export function shinShelters(ctx: GameContext, group: Group, sc: number) {
  const { scene } = ctx;
  const frame = terminalSection(ctx.route);
  if (!frame || !hasNorthPart(scene,'NM_Cover')) return false;
  const { mapS, mapL, rev } = frame;
  const z = (s: number) => sc - mapS(s);
  const poles = catenaryPoles(scene);
  const lighting = { bays:[] as Bay[], lamps:[] as {s:number;lat:number}[] };
  // South end of the 220 m in-game station. Three separate 124.8 m
  // roofs. The first platform projects farther south than the other two.
  for (const side of [-1,0,1]) {
    const x = 9.2 + side * 13.28;
    const width = side ? 4.56 : 6.76;
    const start = side === 1 ? 8404.6 : 8415;
    for (let j=0;j<12;j++) {
      const centre = start+(j+.5)*10.4, at = z(centre);
      northPart(scene,'NM_Cover',M(mapL(x),0,at,0,width/6),group);
      // One diffuse patch under each pair of continuous strips. Put the
      // two existing real lights just below the main-line cassettes.
      lighting.bays.push({ s:mapS(centre), lat:mapL(x), width });
      if (!side && (j===4 || j===9)) {
        lighting.lamps.push({ s:mapS(centre+2.55), lat:mapL(x-1.72*width/6) });
      }
      if (side) northPart(scene,'NM_Glazing',M(mapL(9.2+side*15.58),0,at),group);
    }
    for (const s of [start,start+124.8]) {
      const yaw = (s === start) !== rev ? 0 : Math.PI;
      northPart(scene,'NM_Fascia',M(mapL(x),0,z(s),yaw,width/6),group);
    }
    // Back of the side platforms and centreline of the island. Leave
    // the stair head, clock, benches and vending positions unobstructed.
    const posts = side ? [-102,-92,-81,-70,-59,-50.4,-33,-22,-11,1,12,23]
                       : [-92,-81,-71.5,-57,-48,-32,-24,-14,-9,9,15,23.3];
    for (const delta of posts) {
      const s = 8510 + delta;
      if (s < start+1 || s > start+123.8) continue;
      const pos = mapL(9.2 + side * 15.44);
      northPart(scene,'NM_Post',M(pos,0,z(s)),group);
      if (side) northPart(scene,'NM_Arm',M(pos,0,z(s),mapL(x)>pos?0:Math.PI),group);
    }
  }
  // Each raised steel knee crosses a pair of tracks above the existing
  // messengers. Do not double up with a rigid catenary portal.
  for (const [x,count] of [[2,12],[16.4,11]]) for (let i=0;i<count;i++) {
    const s = 8415+(i+.5)*10.4;
    if (poles.some(p=>Math.abs(p.s-mapS(s))<1.3)) continue;
    northPart(scene,'NM_Knee',M(mapL(x),0,z(s)),group);
  }
  fitted.set(group,lighting);
  return true;
}
