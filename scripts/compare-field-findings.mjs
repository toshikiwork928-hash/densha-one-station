// Compare complete findings, including duplicates. The underlying road and
// structure tests still fail when there are pre-existing findings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

function read(file) {
  const groups=new Map();
  function add(id) {
    assert(!groups.has(id),'duplicate group '+id);
    const list=[];
    groups.set(id,list);
    return list;
  }
  let hits,total=0,closed=false;
  for(const line of readFileSync(file,'utf8').split(/\r?\n/)){
    const m=line.match(/^(.+): 違反 (\d+) 群（/);
    if(m){
      const group=add('rail '+m[1]);
      hits=group;
      total+=Number(m[2]);
    }else if(line.startsWith('  s ')){
      assert(hits, 'missing route heading');
      hits.push(line.trim());
    }else if(line.startsWith('建築限界の違反')){
      assert.equal(line,total?'建築限界の違反 '+total+' 群':'建築限界の違反なし');
      closed=true;
    }else if(line.startsWith('{"id"')){
      const r=JSON.parse(line);
      assert(r.id && Number.isInteger(r.pathProbes));
      for(const [kind,records] of [['holes',r.firstHoles],['blocks',r.firstBlocks]]){
        const dest=add('road '+r.id+' '+kind);
        assert.equal(records.length,r[kind],'truncated road output. Use --all-findings');
        for(const row of records)dest.push(JSON.stringify(row));
      }
    }
  }
  assert(groups.size>0,'no findings report in '+file);
  if(hits){
    assert(closed,'incomplete clearance run');
    let count=0;
    for(const [id,rows] of groups)if(id.startsWith('rail '))count+=rows.length;
    assert.equal(count,total,'truncated clearance output. Use --all');
  }
  return groups;
}

function excess(a,b){
  const counts=new Map(),extra=[];
  for(const k of b)counts.set(k,(counts.get(k)??0)+1);
  for(const k of a){
    const n=counts.get(k);
    if(n)counts.set(k,n-1);
    else extra.push(k);
  }
  return extra;
}

assert.equal(process.argv.length,4,'Supply two full audit logs');
const [a,b]=process.argv.slice(2).map(read);
assert.deepEqual([...a.keys()].sort(),[...b.keys()].sort(),'different route or service coverage');
for(const [id,left] of a){
  const right=b.get(id),added=excess(right,left),removed=excess(left,right);
  console.log(JSON.stringify({id,before:left.length,after:right.length,added:added.length,removed:removed.length,firstNew:added[0]}));
  if(added.length)process.exitCode=1;
}
