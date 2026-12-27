import { createRng, type Rng } from '../../core/rng';
import type { Route } from '../../route/types';
import { namba } from '../../route/routes/namba';
import { sectionFrame } from '../section-frame';
import { hamaderaFrame } from '../field/placement';
import runs from './namba-streams.json';

// Each pair is a row number and the draws originally spent on the other
// side of the boundary before that row. See tools/namba/lottery.mjs.
function resume(next:Rng, steps:number[]){
  let row=0, offset=0;
  return ()=>{
    if(row++===steps[offset]){
      for(let gap=steps[offset+1];gap>0;gap--)next();
      offset+=2;
    }
    return next;
  };
}

function side(plan:number[][]){
  const plots=createRng(777),landscape=createRng(4242);
  return plan.map((steps,i)=>resume(i===0?plots:landscape,steps));
}

function terminal(axis:{rev:boolean;mapS:(s:number)=>number}){
  const limit=axis.mapS(8240);
  return (s:number)=>axis.rev?s<=limit:s>=limit;
}

// A changed plot must not move a house or a garden 20 km down the line.
// Keep the original orientation and traversal order of each through route.
function schedule(route:Route){
  const data=runs[route.id as keyof typeof runs];
  // buildOsmTown uses a different street and building mask when the
  // Hamadera asset is absent. Use that same, already settled decision.
  return data&&'withoutHamadera' in data&&!hamaderaFrame.has(route)?data.withoutHamadera:data;
}

// The concrete colour and transformer are periodic by candidate number,
// including the skipped poles with no wire span. Keep indices outside the
// affected district independent of how many new candidates it contains.
function utilityOrder(axis: NonNullable<ReturnType<typeof sectionFrame>>, near: (s: number) => boolean,
                      skipped: number[]) {
  let outer = 0, offset = 0, cursor = 0;
  return {
    // First common survey vertex on the west side of Shin-Imamiya.
    s: axis.mapS(8235.2), lat: axis.mapL(-10.2),
    // Of the former straight street's 82 sample intervals, 51 remained
    // after clipping the elevated station. Preserve the old pole spacing.
    run: Math.hypot(axis.mapS(8478.8) - axis.mapS(8235.2), 2) * 51 / 82,
    number(s: number, original: number) {
      if (near(s)) return original;
      if (outer === skipped[cursor]) {
        offset += skipped[cursor + 1];
        cursor += 2;
      }
      return outer++ + offset;
    }
  };
}

export function townStreams(route:Route,axis:ReturnType<typeof sectionFrame>){
  const data=schedule(route);
  if(!axis||!data)return;
  const near=terminal(axis),outer=side(data.outside),local=side(data.inside);
  const pass=(i:number)=>(s:number)=>(near(s)?local:outer)[i]();
  return {lot:pass(0),wall:pass(1),park:pass(2),road:pass(3),capacity:data.capacity,near,
    poles:utilityOrder(axis,near,data.poles)};
}

// placeScenery picks a tree model and an orientation after town assembly.
// Leave the shared generator where it was for each outside tree and at exit.
export function treeStreams(route:Route,shared:Rng){
  const data=schedule(route);
  const axis=data&&sectionFrame(namba,route);
  if(!axis)return;
  const near=terminal(axis),outside=resume(shared,data.foliage),local=createRng(8240);
  return {at:(s:number)=>near(s)?local:outside(),finish:outside};
}
