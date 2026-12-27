// Site coordinates are in the local Blender frame, measured from the
// canonical 堺→なんば line. downFrame maps that frame to either direction.
import { Vector3 } from 'three';
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { ebisuStreet } from './ebisu';
import { nambanaka } from './nambanaka';
import { getTerrain } from '../terrain';
import { plant } from '../field/vegetation';
import gardens from '../field/namba-garden.json';
import { northPart, hasNorthPart } from './field';
import type { TerminalPart } from './namba';

type Root = [number,number,number,number,number,'Tree'|'Bush'|'Spire'];
const roots: Record<string, Root[]> = gardens as unknown as Record<string, Root[]>;

function site(ctx: GameContext, name: TerminalPart, s: number, lat = 0, angle = 0) {
  const { track, scene } = ctx;
  const p = track.at(s,lat,0);
  const base = M(p.x,getTerrain(ctx).groundY(s),p.z,-track.trackAt(s).phi+angle).clone();
  if (!northPart(scene,name,base)) return false;
  // The exported roots are in the same coordinates as the building, so
  // even a rotated footprint has the same soil contact on both LODs.
  for (const [x,y,z,h,r,kind] of roots[name.slice(3)] ?? []) {
    const pose = base.clone().multiply(M(x,z,-y,x*2.35+y*3.1));
    if (name==='NM_Parks'&&kind!=='Spire'){
      // Low, spreading crowns on the terrace. The tree kit's common
      // fit is intended for narrow sidewalks, so adapt both LODs here.
      const tree=kind==='Tree',large=tree&&r>1.86;
      const spread=r*((large?1.237:.976)+.14*Math.sin(x*31+y));
      if(tree)pose.scale(new Vector3(large?1.58:1.22,large?.726:.84,large?1.41:1.16));
      northPart(scene,'NM_Crown',base.clone().multiply(M(x,z,-y,y*.72,spread,h*(large?.623:.692),spread*.947)));
    }
    if (!plant(scene,scene,kind,pose,h,r)) northPart(scene,'Tree',pose);
  }
  return true;
}

export function buildNambaPlaces(ctx: GameContext,active:GameContext) {
  if (!hasNorthPart(ctx.scene,'NM_Parks')) return false;
  site(ctx,'NM_Lawn',8600);
  if(site(ctx,'NM_EbisuGate',8986))ebisuStreet(ctx,active);
  if(site(ctx,'NM_Arena',9800,-250))nambanaka(ctx);
  site(ctx,'NM_SkyO',10000);
  site(ctx,'NM_Swiss',10000);
  site(ctx,'NM_Nankai',10000);
  site(ctx,'NM_Hiroba',10208);
  site(ctx,'NM_Display',9360);
  site(ctx,'NM_Junction',9100);
  site(ctx,'NM_Shikitsu',9200);
  site(ctx,'NM_Grounds',8800);
  site(ctx,'NM_Centara',9420);
  site(ctx,'NM_Square',9420);
  site(ctx,'NM_Parks',9420);
  site(ctx,'NM_Promenade',9420);
  site(ctx,'NM_ParkTower',9420);
  site(ctx,'NM_Residence',9420);
  site(ctx,'NM_Arrival',9855,-38.5);
  return true;
}
