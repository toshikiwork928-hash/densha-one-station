/** Physical features to check before authoring each edge. Not field observations. */
import { ROUTES } from '../src/route';
import { strict as assert } from 'node:assert';

const edges = new Map<string,{ pair:string; routes:string[]; features:Set<string>; positions:string[] }>();
for (const route of Object.values(ROUTES)) {
  for (let i=1; i<route.stations.length; i++) {
    const a = route.stations[i-1], b = route.stations[i];
    const key = [a.name,b.name].sort().join('/');
    const edge = edges.get(key) ?? {
      pair:a.name+'〜'+b.name, routes:[] as string[], features:new Set<string>(), positions:[] as string[],
    };
    const start = a.stopS, end = b.stopS;
    assert(end > start,route.id+' '+key);
    edge.routes.push(route.id);
    if(route.theme==='mountain') edge.features.add('山岳');
    if([a,b].some(s=>s.elevated)) edge.features.add('高架駅');
    if([a,b].some(s=>s.island||s.loop||s.layout==='custom'||s.layout==='hamadera')) edge.features.add('駅構内');
    for(const obj of route.structures ?? []) if(obj.from<end && obj.to>start) edge.features.add(obj.kind);
    for(const obj of route.coastalLandmarks ?? []) if(obj.s>=start && obj.s<end) edge.features.add(obj.kind);
    for(const obj of route.crossings ?? []) if(obj.s>=start && obj.s<end) edge.features.add(obj.foot?'歩行者踏切':'踏切');
    edge.positions.push(route.id+' '+Math.round(start)+'–'+Math.round(end));
    edges.set(key,edge);
  }
}
assert.equal(edges.size,48);
console.log('|駅間|経路数|既存設定から抽出した照合項目|撮影候補のゲーム距離 (m)|');
console.log('|---|---:|---|---|');
for(const {pair,routes,features,positions} of edges.values()) {
  console.log('|'+[pair,routes.length,[...features].sort().join('・')||'駅と沿線',positions[0]].join('|')+'|');
}
