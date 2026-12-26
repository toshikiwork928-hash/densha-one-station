// Verify the actual table, including duplicate directions and the dev-only line.
// Run via tools/koya/coverage.sh from the repository root.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROUTES} from '../../src/route';

const key=(a:string,b:string)=>[a,b].sort().join('〜');
const expected=new Map<string,Set<string>>();
for(const r of Object.values(ROUTES)){
  for(let i=1;i<r.stations.length;i++){
    const k=key(r.stations[i-1].name,r.stations[i].name);
    if(!expected.has(k))expected.set(k,new Set());
    expected.get(k)!.add(r.id);
  }
}
const table=readFileSync('docs/scenery-coverage.md','utf8').split('|駅間|対象コース数|調査|制作|実走比較|配信|')[1].trim().split('\n\n')[0].split('\n').slice(1);
assert.equal(table.length,48);
const seen=new Set<string>();
for(const row of table){
  const [,label,count,research,work,evidence,release]=row.split('|');
  const [a,b]=label.split('〜'), k=key(a,b);
  assert(!seen.has(k),label);
  seen.add(k);
  assert.equal(Number(count),expected.get(k)?.size,label);
  for(const col of [research,work,evidence,release])assert(col.trim()&&col!=='未',label);
}
assert.deepEqual(new Set(expected.keys()),seen);
console.log({unique:seen.size,coursePairs:Array.from(expected.values()).reduce((n,s)=>n+s.size,0)});
