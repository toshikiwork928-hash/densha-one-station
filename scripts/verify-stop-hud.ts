import assert from 'node:assert/strict';
import { stopGuideNear, stopGuideView, stopHudVisibility, type BrakeGuideKind } from '../src/ui/stop-guide';
import { STOP_FULL_CREDIT_M } from '../src/game/scoring';
import type { GameStateName } from '../src/game/state';

const visibility = (active: boolean, d: number, state: GameStateName, pass: boolean, braking: BrakeGuideKind, expected: [boolean, boolean, boolean]) => {
  const actual = stopHudVisibility(active, d, state, pass, braking);
  assert.deepEqual([actual.central, actual.precise, actual.journey], expected);
};
visibility(true, 182, 'run', false, 'stop', [true,false,false]); // user example
visibility(true, 182, 'run', false, 'none', [false,false,true]);
visibility(true, 182, 'run', false, 'warning', [false,false,true]); // ATS, red, speed
visibility(true, 182, 'run', true, 'none', [false,false,true]); // next pass remains
visibility(true, 40, 'run', true, 'warning', [false,false,true]);
visibility(true, 50.001, 'run', false, 'none', [false,false,true]);
visibility(true, 50, 'run', false, 'none', [true,true,false]);
visibility(true, 0, 'run', false, 'warning', [true,true,false]); // warning + precise in same card
visibility(true, .301, 'dwell', false, 'none', [true,true,false]);
visibility(true, -.301, 'dwell', false, 'none', [true,true,false]);
visibility(false, 0, 'dwell', false, 'none', [false,false,false]); // origin
visibility(false, 0, 'result', false, 'none', [false,false,false]); // result
visibility(false, 10, 'run', false, 'none', [false,false,false]); // replay
visibility(false, 10, 'title', false, 'none', [false,false,false]);
assert(stopGuideNear(50, 'run'));
assert(!stopGuideNear(50.01, 'run'));
for (const mode of ['normal','recovery','timeOnly'] as const) {
  const inside = stopGuideView(STOP_FULL_CREDIT_M, 'dwell', 0, 0, mode);
  const before = stopGuideView(.31, 'dwell', 0, 0, mode);
  const after = stopGuideView(-.31, 'dwell', 0, 0, mode);
  assert.equal(inside.inRange, mode !== 'timeOnly');
  assert.equal(before.inRange, false);
  assert.equal(after.inRange, false);
  assert.equal(before.value, '−0.31 m');
  assert.equal(after.value, '+0.31 m');
  assert(after.over);
  assert(!before.over);
  assert(inside.position(0) < inside.position(-STOP_FULL_CREDIT_M));
  assert(inside.position(0) > inside.position(STOP_FULL_CREDIT_M));
}
console.log('stop HUD: 14 visibility cases + scoring threshold/sign tests for all modes PASS');
