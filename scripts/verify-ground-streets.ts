import { stabilizeGroundStreets } from '../src/world/ground-streets';
import { streetOpenings, type Street } from '../src/world/street-network';

const road = (pc: number[], cls=3, w=5): Street => ({pc, cls, w, first: w, last: w});
function check(condition: boolean, message: string) { if (!condition) throw new Error(message); }

{
  const ways = [road([0,0,20,0],2,8), road([52,0,21,0],2,8)];
  const result = stabilizeGroundStreets(ways, [], () => true);
  check(result.joined === 1 && ways.length === 1, 'two parts of the arterial should form one ribbon');
  check(ways[0].pc.join() === '0,0,20,0,21,0,52,0', 'gap must be paved once with continuous alignment');
}
{
  const base = road([0,0,60,0],2,8), branch = road([25,20,25,1.4]);
  const ways = [base,branch];
  const result = stabilizeGroundStreets(ways, [], () => true);
  check(result.snapped === 1, 'short incoming perpendicular branch should join');
  check(branch.pc.slice(-2).join() === '25,0', 'junction must reach exact centerline');
  const opening = streetOpenings(ways, () => true).get(base) ?? [];
  check(opening.length === 1 && opening[0].from < 25 && opening[0].to > 25, 'shared road needs one shoulder opening');
}
{
  const ways = [road([0,0,60,0],2,8), road([25,20,25,1.4]), road([6,20,9,20])];
  const result = stabilizeGroundStreets(ways, [], () => false);
  check(result.snapped === 0, 'blocked site must not be joined');
  check(result.dropped === 1 && ways.length === 2, 'omit isolated service stubs, keep connected-looking frontage');
}
{
  const ways = [road([0,30,50,30]),road([50,31,0,31])];
  check(stabilizeGroundStreets(ways, [], () => true).joined === 0, 'parallel streets must not be merged');
}
{
  const ways = [road([10,14.5,10,22]),road([10,14.5,10,7])];
  const gate = { c: {s: 10}, lo: -3, hi: 6 } as Parameters<typeof stabilizeGroundStreets>[1][number];
  check(stabilizeGroundStreets(ways, [gate], () => true).joined === 0 && ways.length === 2, 'level crossing mouth is not a snap/prune candidate');
}
console.log('Ground streets: arterial chain, T-junction shoulder, reserved plot, tiny service stub, parallel street and crossing OK');
