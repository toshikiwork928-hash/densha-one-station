// A mountain must not move into town when the direction changes.
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { reverseRoute, totalLength } from '../src/route/reverse';
import type { Route } from '../src/route/types';
import { sectionFrame } from '../src/world/section-frame';

const fields = ['reliefNear', 'noInfill'] as const;
const contains = (zones: Route['reliefNear'], s: number) => !!zones?.some(z => z.from <= s && z.to >= s);
const twice = (r: Route) => reverseRoute(r, { id: 'test', name: 'test', timetable: {} });
const sample = { ...ROUTES['misaki-wakayamako'], reliefNear: [{from:90,to:142},{from:250,to:557}],
  noInfill: [{from:831,to:873}] };
const roundTrip = twice(twice(sample));
for (const field of fields) assert.deepEqual(roundTrip[field]!.map(z => [Math.round(z.from), Math.round(z.to)]),
  sample[field].map(z => [z.from,z.to]));
for (const name of ['misaki-wakayamako','izumisano-wakayamako','airport']) {
  const down = ROUTES[name], up = ROUTES[name+'-up'], length = totalLength(down);
  for (const field of fields) {
    for (let s=0; s<length; s+=19.7)
      assert.equal(contains(down[field], s), contains(up[field], length-s), name+' '+field+' at '+s);
    if (name==='airport') {
      if (field==='noInfill') assert(up[field]?.length);
      continue;
    }
    for (const route of [down,up]) {
      const frame = sectionFrame(ROUTES['misaki-wakayamako'],route)!;
      for (const s of [11991,12043,12059,12070,12122,12410]) assert(!contains(route[field],frame.mapS(s)),route.id+' city');
      for (const s of [2710,7100]) assert(contains(route[field],frame.mapS(s)),route.id+' mountain');
    }
  }
  console.log(name,'both directions OK');
}
