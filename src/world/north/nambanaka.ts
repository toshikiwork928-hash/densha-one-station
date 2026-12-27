// The lots nearest the hall are on the final tangent. Distances along
// this grid remain physical metres south of the tight railway curve.
// Projecting them back to chainage first would squeeze three frontages
// into the width of one and reverse the order of the east-west alleys.
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { getTerrain } from '../terrain';
import { placeFrontage } from './infill';

type House='Row'|'Gallery'|'BrickFlats'|'Rental';
// Footprint centre (east, north), sides, rotation in degrees, height band.
// Centres and setbacks drawn from the GSI plan. Heights of anonymous
// premises use the low/medium/high classes of this block in the extract.
type Lot=[number,number,number,number,number,number,House];
const lots:Lot[]=[
  // Two rows west of the hall, split at the narrow shopping street.
  [-329.3,9867.4,18.9,22.4,-2,6,'Rental'],
  [-329.5,9846.9,18.5,16.9,-2,4,'Gallery'],
  [-331,9821.2,15.4,30.1,-1,7,'BrickFlats'],
  [-310.3,9874.3,15.1,13.4,0,3,'Row'],
  [-309.2,9853.2,16.1,22.3,-3,5,'Gallery'],
  [-300.6,9821.3,11.4,30.4,0,6,'Rental'],
  [-315.5,9822.2,14.7,27.6,0,4,'Gallery'],
  [-329.8,9784.1,20,21.3,0,7,'Rental'],
  [-329.2,9760.5,21.2,22.1,-1,6,'Gallery'],
  [-305.8,9785.7,19.5,15.6,-3,3,'Row'],
  [-300.4,9760.6,12.9,25.8,-1,9,'BrickFlats'],
  [-314.4,9760,7.1,20,0,5,'Gallery'],
  // East of the arena, between the two cross streets and the highway.
  [-188.3,9870.6,20.1,14.6,-2,5,'Gallery'],
  [-169.1,9869.8,13.7,16.5,-2,7,'Rental'],
  [-149.4,9866.6,16.9,18.5,-9,4,'Gallery'],
  [-188.2,9839,23.5,15.9,-2,8,'Rental'],
  [-168.8,9839.4,12.6,10.1,0,3,'Row'],
  [-191.4,9809.3,18.3,21.2,-7,5,'Gallery'],
  // The returns south of the hall and the narrow lot opposite them.
  [-275.3,9725.9,12.7,21.2,1,5,'Gallery'],
  [-274,9707.4,11.8,12.3,1,3,'Row'],
  [-275.7,9686.5,10.1,23.2,0,8,'BrickFlats'],
  [-304.3,9728.8,18.9,20.6,3,3,'Row'],
  [-329.9,9722.7,19.9,30.9,-2,9,'Rental'],
];

export function nambanaka(ctx:GameContext) {
  const p=ctx.track.at(9800,0,0),phi=ctx.track.trackAt(9800).phi;
  const root=M(p.x,getTerrain(ctx).groundY(9800),p.z,-phi).clone();
  for(const [x,y,w,d,a,floors,name] of lots){
    const parent=root.clone().multiply(M(x,0,9800-y,a*Math.PI/180));
    placeFrontage(ctx.scene,parent,{kind:`NM_${name}`,floors},w,d);
  }
}
