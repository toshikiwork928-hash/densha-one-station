import type { GeoBatch } from '../batch';
import { add7100Cooler } from './c7100-roof';

// Photos of 6301 and 6373 show an almost upright forward cap, shared
// rectangular housing and two dark recessed side openings with mullions.
// Use the straight-end variant; do not copy 7100's asymmetric forward cap.
export function add6300NoseCooler(b:GeoBatch,z:number,roof:number){
  add7100Cooler(b,z,roof);
}
