// node_modules/.bin/esbuild scripts/verify-bridge-junctions.ts --bundle --platform=node --format=esm --outfile=output/verify-bridge-junctions.mjs
// node output/verify-bridge-junctions.mjs
import assert from 'node:assert/strict';
import { continueBankJoins, innerRailInset, junctionRise, railPanels } from '../src/world/bridge-junctions';
import { streetOpenings, type Street } from '../src/world/street-network';

const road = (pc: number[], w = 5): Street => ({ pc, w, cls: 3, first: w, last: w });
const near = () => true;
const main = road([0,160, 45,160]);
const side = road([21,160, 21,175]);
const joins = streetOpenings([main, side], near, 320, 1);
const branch = joins.get(main);
assert.equal(branch?.length, 1, '河岸道路の丁字');
assert.equal(branch?.[0].side, 1, '接道側のみ');
assert.deepEqual(railPanels(17, 25, -1, branch), [[17,25]], '対岸には連続した高欄を残す');
assert.deepEqual(railPanels(17, 25, 1, branch), [[17,18.32-.15],[23.68+.15,25]], '枝道を跨ぐ部分だけ開く');
assert.deepEqual(railPanels(20, 22, 1, branch), []);
assert.equal(junctionRise(21, branch), 0);
assert.equal(junctionRise(21, joins.get(side)), 1);
assert.equal(junctionRise(0, joins.get(side)), 0);
assert.equal(junctionRise(4, branch), 1, '接道範囲の外では元の橋の高さ');
assert.ok(junctionRise(13, branch) > 0 && junctionRise(13, branch) < 1, '高さを徐々にすり合わせる');
assert.equal(streetOpenings([main,side], () => false, 320, 1).size, 0, '立体交差の高欄は動かさない');
assert.equal(streetOpenings([main,side], near).size, 0, '遠景の白線は既定のまま');
assert.equal(streetOpenings([main,road([21,160.6, 21,175])], near, 320, 1).size, 2,
  '枝道の舗装が本線の内側まで届いている場合');
assert.equal(streetOpenings([main,road([21,162.8, 21,175])], near, 320, 1).size, 0, '別の袋小路');
assert.equal(streetOpenings([main,road([2,164, 40,164])], near, 320, 1).size, 0, '並行する別の道');
const incoming = road([-20,0, 0,0]), tail = road([3,0, 0,0]);
const openings = new Map([[tail,[{from: 1, to: 4, side: 1}]]]);
continueBankJoins([incoming,tail], openings);
assert.deepEqual(openings.get(incoming), [{from: 19, to: 22, side: -1}], '逆向きの way の接続');
assert.deepEqual(railPanels(17,20,1,openings.get(incoming)), [[17,20]], '対岸の高欄は連続する');
assert.equal(junctionRise(20, openings.get(incoming)), 0);
const bend = [{x:0,z:0},{x:10,z:0},{x:10,z:10}];
assert.equal(innerRailInset(bend,1,1,2.65), 2.65);
assert.equal(innerRailInset(bend,1,-1,2.65), 0);
console.log('Bridge junctions: actual T, intact stream side, guardrail cuts, grade, distant and non-intersecting roads OK');
