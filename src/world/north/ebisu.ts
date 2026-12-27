import type { GameContext } from '../../core/context';
import type { Group } from 'three';
import { M } from '../batch';
import { northPart } from './field';

export function ebisuShelter(ctx:GameContext,grp:Group,rl:number,people:number[]){
  // Keep the existing roof limits and all of the original furniture and
  // passenger positions. Shift the nearest steel portal along its own bay.
  const n=Math.round(rl/10.8);
  for(let i=0;i<n;i++)northPart(ctx.scene,'NM_Gable',M(0,0,(i+.5)*rl/n-rl/2,0,1,1,rl/n/10.8),grp);
  const reserved=people.map(z=>[z,.78]);
  for(let z=-rl/2+8;z<=rl/2-8;z+=16)reserved.push([z,1.92]);
  const pitch=rl/(n+1);
  for(let i=0;i<=n;i++){
    const z=(i+.5)*pitch-rl/2;
    for(let j=0;j<=24;j++){
      const place=z+(j%2?1:-1)*.305*Math.ceil(j/2);
      if(reserved.some(([q,d])=>Math.abs(place-q)<d))continue;
      northPart(ctx.scene,'NM_Arch',M(0,0,place),grp);
      break;
    }
  }
}
