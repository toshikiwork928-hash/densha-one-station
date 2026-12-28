// Match the maintained ledger to the game's actual routes, including platforms
// that are only rendered on the parallel Koya line. Run from the repository root.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const {outputFiles} = buildSync({
  stdin: {contents: `export {ROUTES} from './src/route';
    export {KOYA_STATIONS} from './src/route/routes/namba';`, resolveDir: process.cwd()},
  platform: 'node', bundle: true, write: false, format: 'esm',
});
const { ROUTES, KOYA_STATIONS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const counts = new Map();
const ground = new Set();
for (const route of Object.values(ROUTES)) {
  if (route.id === 'sakuragaoka') continue;
  for (const station of route.stations) {
    counts.set(station.name, (counts.get(station.name) ?? 0) + 1);
    if (!station.elevated) ground.add(station.name);
  }
}
const active = counts.size;
for (const {name} of KOYA_STATIONS) counts.set(name, '並走');
const rows = readFileSync('docs/station-architecture/inventory.md', 'utf8').split('\n').filter(line=>line.startsWith('|['));
const pilot = [], first = [];
for (const row of rows) {
  const cells = row.split('|').slice(1,-1);
  const name = /^\[([^\]]+)\]/.exec(cells[0])?.[1];
  assert(counts.has(name), 'Unknown or duplicate station ' + name);
  assert.equal(cells[1], String(counts.get(name)), name);
  assert.equal(cells.length, 9, name);
  assert(cells.every(cell => cell.trim()), name);
  assert.match(cells[7], /^(?:[0-3]|保留)・.+/, name);
  assert.match(cells[8], /^\[\d{4}-\d{1,2}-\d{1,2}\]\(https:\/\/www\.nankai\.co\.jp\/.+\.pdf\) \[写真\]\(https:.+\)$/, name);
  if (cells[7].startsWith('0・')) pilot.push(name);
  if (cells[7].startsWith('1・')) first.push(name);
  counts.delete(name);
}
assert.deepEqual([...counts.keys()], []);
assert.deepEqual(pilot, ['七道', '蛸地蔵']);
// Track the complete ground group, including the station-specific exemptions.
const handoff = readFileSync('docs/station-architecture/ground-next.md','utf8').split('\n');
const listed = prefix => handoff.filter(row => row.startsWith(prefix))
  .flatMap(row => row.split('|')[2].split('・'));
const next = listed('|1');
assert.deepEqual(listed('|1A|'), ['忠岡','和泉大宮','孝子']);
assert.deepEqual([...next].sort(), first.sort());
assert.deepEqual([...next, ...listed('|専用部を個別点検|'), ...listed('|今回|')].sort(), [...ground].sort());
console.log({ routes: Object.keys(ROUTES).length, active, parallel: KOYA_STATIONS.length, total: rows.length, pilot,
  ground:ground.size, first:next.length });
