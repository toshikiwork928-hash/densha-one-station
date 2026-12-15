import assert from 'node:assert/strict';
import { joinDeckWays } from '../src/world/viaduct-graph';
import { bridgeLanding } from '../src/world/viaduct-landing';
import { linkSplitCrossings, type Street } from '../src/world/street-network';

const w = 8;
const road = (pc: number[], cls = 2, width = w): Street => ({ pc, cls, w: width, first: width, last: width });
const west = [w, [-30, 0, .05, -10, 0, 6, 0, 0, 8]];
const east = [w, [0, 0, 8, 10, 1, 8, 30, 1, .05]];
assert.deepEqual(joinDeckWays([west, east]), [[w, [-30, 0, .05, -10, 0, 6, 0, 0, 8, 10, 1, 8, 30, 1, .05]]]);
const upper = [w, [0, 0, 14, 15, 0, 14]];
const branch = [w, [0, 0, 8, 10, 14, 8]];
assert.equal(joinDeckWays([west, upper]).length, 2, 'stacked decks must not be welded');
assert.equal(joinDeckWays([west, east, branch]).length, 3, 'a true fork is not a degree-2 seam');
assert.equal(joinDeckWays([west, [...east, 1]]).length, 2, 'explicitly independent spans must not be welded');
assert.equal(joinDeckWays([west, [w, [0, .2, 8, 15, .2, 8]]]).length, 2, 'nearby coordinates are not a shared node');

const from = { s: -12, l: 0, h: 1 }, end = { s: 0, l: 0, h: .055 };
const street = road([6, 0, 9, 0, 19, 0]);
const landing = bridgeLanding(from, end, w, [street], () => true);
assert(landing && Math.abs(landing.h - .042) < 1e-8);
assert.deepEqual({ ...landing, h: 0 }, { s: 6, l: 0, h: 0, w });
assert.deepEqual(bridgeLanding(from, end, w, [road([19, 0, 9, 0, 6, 0])], () => true), landing, 'direction of OSM way is irrelevant');
assert(!bridgeLanding(from, { ...end, h: 4 }, w, [street], () => true), 'a grade-separated bridge must not be joined');
assert(!bridgeLanding(from, end, w, [road([6, 4, 19, 4])], () => true), 'do not jump to an adjacent parallel road');
assert(!bridgeLanding(from, end, w, [road([6, -9, 6, 9])], () => true), 'do not turn a bridge into a cross street');
assert(!bridgeLanding(from, end, w, [road([6, 0, 19, 0], 4)], () => true), 'do not join a footpath');
assert(!bridgeLanding(from, end, w, [street], s => Math.abs(s - 2) > .6), 'a protected interval inside the landing is not skipped');
assert(!bridgeLanding(from, end, w, [road([6, 0, 7, 0])], () => true), 'do not extend a road into a leftover spur');

const crossing = [{ c: { id: 'road', s: 0, roadWidth: 6 }, lo: 0, hi: 4 }];
const crossingRoads = () => [road([2, -10, 2, -26, 2, -32], 3, 6), road([-2, 14, -2, 31, -2, 45], 3, 6)];
const connected = new Map<string, [boolean, boolean]>([['road', [false, false]]]);
const served = crossingRoads();
linkSplitCrossings(served, crossing, connected, () => true);
assert.deepEqual(connected.get('road'), [true, true]);
assert.deepEqual(served[0].pc.slice(0, 2), [0, -8.5]);
assert.deepEqual(served[1].pc.slice(0, 2), [0, 12.5]);
// 阻害物が取付部の奥にあれば、地図上の中心線が接近しても舗装が通るとは限らない。
const obstructed = crossingRoads();
const blocked = new Map<string, [boolean, boolean]>([['road', [false, false]]]);
linkSplitCrossings(obstructed, crossing, blocked, (_s, l) => l > -17.5 || l < -20.25);
assert.deepEqual(blocked.get('road'), [false, false]);
assert.deepEqual(obstructed, crossingRoads(), 'do not leave half-applied road changes');
console.log('shared deck joins, bridge landings, and actual crossing approach geometry OK');
