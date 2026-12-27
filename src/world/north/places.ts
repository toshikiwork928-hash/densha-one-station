// Site coordinates are in the local Blender frame, measured from the
// canonical 堺→なんば line. downFrame maps that frame to either direction.
import { Vector3 } from 'three';
import { JR_CROSSING } from '../../route/namba-sites';
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { ebisuStreet } from './ebisu';
import { nambanaka } from './nambanaka';
import { cityCornerSign, nankaiArcadeSign, stationStreetSigns } from './inn-signs';
import { getTerrain } from '../terrain';
import { plant } from '../field/vegetation';
import gardens from '../field/namba-garden.json';
import { northPart, hasNorthPart } from './field';
import type { TerminalPart } from './namba';

type Root = [number,number,number,number,number,'Tree'|'Bush'|'Spire'];
const roots: Record<string, Root[]> = gardens as unknown as Record<string, Root[]>;

function site(ctx: GameContext, name: TerminalPart, s: number, lat = 0, angle = 0) {
  const { track, scene } = ctx;
  // The curved mall, its walks and the station form one rigid site.
  // Reversing a route maps its local centre to the other track. An
  // offset arc and a straight then meet at different local distances.
  // Express the mall's Blender datum in the straight *walk* frame, so
  // that the 2F threshold and its columns agree in both directions.
  const onCurve=s===9420,anchor=onCurve?9950:s;
  const p = track.at(anchor,lat,0);
  const base = M(p.x,getTerrain(ctx).groundY(s),p.z,-track.trackAt(anchor).phi+angle).clone();
  if(onCurve){
    const a=.75,r=375;
    base.multiply(M(r*(Math.cos(a)-1),0,anchor-9419.908-r*(a-Math.sin(a)),-a));
  }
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
  site(ctx,'NM_Hanazono',8450);
  site(ctx,'NM_Median',8450);
  site(ctx,'NM_AvenueSpan',8468);
  site(ctx,'NM_CrossFrame',8468);
  site(ctx,'NM_JRBank',JR_CROSSING.s0,0,Math.PI/2-JR_CROSSING.angle);
  if(site(ctx,'NM_Inns',8450))stationStreetSigns(ctx,active);
  site(ctx,'NM_Airin',8450);
  site(ctx,'NM_SouthCourt',8390);
  site(ctx,'NM_WestSquare',8500);
  site(ctx,'NM_Sankaku',8560);
  site(ctx,'NM_ColourWall',8635);
  site(ctx,'NM_HanazonoWest',8450);
  site(ctx,'NM_TileSite',8600);
  site(ctx,'NM_Honmachi',8600);
  site(ctx,'NM_RedRoof',8600);
  site(ctx,'NM_Round',8600);
  site(ctx,'NM_Elbow',8600);
  site(ctx,'NM_Alley',8600);
  site(ctx,'NM_Diagonal',8600);
  site(ctx,'NM_Lawn',8600);
  if(site(ctx,'NM_EbisuGate',8986))ebisuStreet(ctx,active);
  if(site(ctx,'NM_Arena',9800,-250))nambanaka(ctx);
  site(ctx,'NM_SkyO',10000);
  site(ctx,'NM_Swiss',10000);
  site(ctx,'NM_Nankai',10000);
  site(ctx,'NM_Hiroba',10208);
  site(ctx,'NM_Approach',9950);
  site(ctx,'NM_Display',9360);
  site(ctx,'NM_Junction',9100);
  site(ctx,'NM_Shikitsu',9200);
  site(ctx,'NM_Grounds',8800);
  site(ctx,'NM_Nipponbashi',9300);
  // This row follows the straight approach from the *south* of the
  // bend. Keep the same local datum as east.py and the adjoining lots.
  site(ctx,'NM_EastRow',9419.908);
  site(ctx,'NM_Centara',9420);
  site(ctx,'NM_Square',9420);
  site(ctx,'NM_Parks',9420);
  site(ctx,'NM_Promenade',9420);
  site(ctx,'NM_ParkTower',9420);
  site(ctx,'NM_Residence',9420);
  site(ctx,'NM_Arrival',9855,-38.5);
  site(ctx,'NM_Toho',10000);
  site(ctx,'NM_Seika',10000);
  site(ctx,'NM_Kabuki',10000);
  site(ctx,'NM_Nansan',10000);
  site(ctx,'NM_WestWing',10000);
  site(ctx,'NM_NansanShops',10000);
  if (site(ctx,'NM_NankaiArcade',10000)) nankaiArcadeSign(ctx,active);
  site(ctx,'NM_Rakuza',10000);
  site(ctx,'NM_CityPassage',10000);
  if(site(ctx,'NM_CityFront',10000))cityCornerSign(ctx,active);
  site(ctx,'NM_NambanakaEast',10000);
  return true;
}
