import assert from 'node:assert/strict';
import { namba, nambaUp } from '../src/route/routes/namba';
import { loadOsmFor, osmFor, osmSectionsFor, releaseOsmData } from '../src/world/osm-town';

for (const route of [namba, nambaUp]) {
  assert.deepEqual(osmSectionsFor(route), ['namba']);
  await loadOsmFor(route);
  const data = osmFor(route)!;
  assert.ok(data);
  const results: string[] = [];
  for (let i=1; i<route.stations.length; i++) {
    const a=route.stations[i-1], b=route.stations[i], from=a.stopS, to=b.stopS;
    const buildings=data.buildings.filter(([s])=>s>from&&s<to).length;
    const roads=data.roads.filter((r)=>{
      const points=r[3] as number[];
      return points.some((s,j)=>j%2===0 && s>from && s<to);
    }).length;
    assert.ok(buildings>0 && roads>0, [route.id,a.name,b.name,buildings,roads].join('/'));
    results.push(`${a.name}–${b.name}:${buildings}棟/${roads}道路`);
  }
  assert.equal(results.length,8);
  console.log(route.id, results.join(' | '));
  releaseOsmData();
}
