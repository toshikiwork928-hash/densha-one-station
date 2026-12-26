/** Compare two recorded game runs. No recording or image editing is done here.
 * Usage: node scripts/compare-field-views.mjs BASE_DIR CANDIDATE_DIR
 * File layout in .agents/skills/train-sim-look/references/field-checks.md.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

function load(dir) {
  const json = name => JSON.parse(readFileSync(join(dir, name),'utf8'));
  const {meta, stats, errors} = json('stats.json');
  assert.deepEqual(errors, [], dir);
  const shots = new Map();
  for (const row of stats) {
    const {name,s,env,eye,fov,mode,doors,lost,api} = row;
    assert(/^[A-Za-z0-9._-]+$/.test(name) && !shots.has(name), name);
    assert.equal(lost,false,name);
    assert(eye.length===3 && [...eye,s,fov,api.calls,api.triangles].every(Number.isFinite),name);
    assert(env && env.timeOfDay && env.weather && mode && doors && api.calls>0 && api.triangles>0,name);
    const png=readFileSync(join(dir,name+'.png'));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
    const hash = createHash('sha256').update(png).digest('hex');
    shots.set(name,{fixed:{s,env,eye,fov,mode,doors,size},hash,api});
  }
  assert(shots.size>0);
  const {route,stops,car,shadows,camera} = meta;
  assert(route && Array.isArray(stops) && stops.length>1 && car && Number.isFinite(camera) && camera>0);
  assert.equal(typeof shadows,'boolean');
  const journey=json('journey.json');
  assert(Array.isArray(journey) && journey.length>0);
  for (const row of journey) {
    assert([row.s,row.t,row.n,row.v].every(Number.isFinite),dir);
    assert(row.mode && row.door && row.cam && row.ats,dir);
  }
  return {fixed:{route,stops,car,shadows,camera},journey,shots};
}
assert.equal(process.argv.length,4,'Supply two capture folders');
const [a,b] = process.argv.slice(2).map(load);
assert.deepEqual(a.fixed,b.fixed);
assert.deepEqual(a.journey,b.journey);
assert.deepEqual([...a.shots.keys()],[...b.shots.keys()]);
for(const [name,l] of a.shots){
  const r=b.shots.get(name);
  assert.deepEqual(l.fixed,r.fixed,name);
  console.log(JSON.stringify({name,s:l.fixed.s,changed:l.hash!==r.hash,calls:[l.api.calls,r.api.calls],triangles:[l.api.triangles,r.api.triangles]}));
}
