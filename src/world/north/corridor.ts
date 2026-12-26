import {northPart} from './field';
import { mobileDisplay } from '../../env/settings';
import type { GameContext } from '../../core/context';
import { namba } from '../../route/routes/namba';
import { GeoBatch, M, P } from '../batch';
import { sectionFrame } from '../section-frame';
import type { MidriseOrigin } from '../shinimamiya-midrise';
import parts from './parts.json';

// Distances are in the Sakai → Namba frame, measured at platform centres.
const limits = [110, 9910];
const panelZones = [
  // Vermilion upper and lower members on the shrine station parapets.
  { from: 4110, to: 4310, tint: 0x963f31, bays: 0 },
  // Wall-mounted poster frames at Shichido, without branding.
  { from: 1610, to: 1810, tint: 0xb6aca0, bays: 3 },
];

export function northEdge(ctx: GameContext, batch: (s: number) => GeoBatch) {
  const f = sectionFrame(namba, ctx.route);
  if (!f) return;
  const ends = [f.mapS(limits[0]), f.mapS(limits.at(-1)!)];
  const lo = Math.min(...ends), hi = Math.max(...ends);
  const zones = panelZones.map(z => {
    const start = f.mapS(z.from), end = f.mapS(z.to);
    return { ...z, min: Math.min(start,end), max: Math.max(start,end) };
  });
  return (a: number, b: number, side: number, bounds: (s: number) => [number, number]) => {
    // Follow exactly the existing 2 m parapet chords. Skip steps, including turnouts.
    const edge = (s: number) => bounds(s)[side < 0 ? 0 : 1];
    for (let s = a; s < b; s += 2) {
      const t = Math.min(b, s + 2);
      if (s < lo || t > hi || Math.abs(edge(t) - edge(s)) > .35) continue;
      if (t-s>1.99 && Math.abs(edge(t)-edge(s))<.05) {
        const v=ctx.track.at(s+1,edge(s+1)-side*.294,0);
        northPart(ctx.scene,'Wall',M(v.x,v.y,v.z,-ctx.track.trackAt(s+1).phi+(side>0?Math.PI:0),1,1,.5));
      }
      const at = (q: number, inset: number, h: number) =>
        ctx.track.at(q, edge(q) - side * inset, h).toArray();
      const face = (x: number, y: number, u: number, v: number, col: number) => {
        const p = at(s,x,y), q = at(t,x,y), r = at(s,u,v), z = at(t,u,v);
        batch(s).addTris('mbody', side < 0 ? [...p,...q,...r,...r,...q,...z] : [...p,...r,...q,...r,...z,...q], col);
      };
      const panel = zones.find(z => s >= z.min && t <= z.max);
      if (panel && t-s > 1.9) {
        const index = Math.floor((s-panel.min)/2);
        if (!panel.bays) {
          face(.27,.21,.27,.4,panel.tint);
          face(.27,.98,.27,1.14,panel.tint);
        } else if (index % (panel.bays+1) < panel.bays) {
          face(.265,.33,.265,1.04,panel.tint);
          face(.269,.34,.269,.39,0x6b635b);
          face(.269,.975,.269,1.055,0xcfcac1);
          if (index % 2) face(.269,.46,.269,.88,0x829599);
        }
      }
      // Service trough in the lee of the parapet. The deck surface is at +.02.
      face(.59,.02,.59,.205,0x77746e);
      face(.59,.205,.245,.205,Math.floor(s/2)%3 ? 0xbdbab0 : 0xb1aea5);
    }
  };
}

function part(b: GeoBatch, key: keyof typeof parts, x: number, y: number, z: number, tint?: number, scale = 1) {
  const compact = mobileDisplay();
  for (const [dx,dy,dz,w,h,d,angle,col,fine] of parts[key]) {
    if (!compact || !fine) b.add('body', P.box, M(x+dx*scale,y+dy,z+dz,0,w*scale,h,d,0,Math.atan(Math.tan(angle)/scale)), tint ?? col);
  }
}

export function shichidoRib(b: GeoBatch, z: number, y: number, tint?: number, scale = 1) {
  part(b,'rib',0,y,z,tint,scale);
}

export function northPlant(b: GeoBatch, origin: MidriseOrigin | undefined, w: number, d: number, y: number) {
  if (!origin || origin[0] !== 'namba' || w < 12 || d < 9) return;
  const [,s,l] = origin;
  if (s < limits[0] || s > limits.at(-1)! || Math.abs(l) > 66) return;
  // Never overhang an accepted footprint or touch the existing penthouse at +.2w.
  part(b,'plant',-w*.25,y,d*.28);
}
