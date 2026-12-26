"""Compare entire clearance groups; compare road summaries separately."""
from pathlib import Path
import json,sys,hashlib
before,after,oldroad,newroad,out=map(Path,sys.argv[1:])
def groups(log):
    cases={}
    complete=set()
    for row in log.read_text().splitlines():
        if row.startswith('検査開始 '):
            route=row.split()[1]
            assert route not in cases
            cases[route]=[]
        if row.startswith('  s '):
            cases[route].append(row)
        if row.startswith('建築限界の違反 '):
            assert len(cases[route])==int(row.split()[1])
            complete.add(route)
        elif row.startswith('建築限界の違反なし'):
            assert not cases[route]
            complete.add(route)
    assert complete==set(cases)=={'namba','namba-up'}
    return cases
def roads(log):
    return [json.loads(r) for r in log.read_text().splitlines() if r.startswith('{"id"')]
road=roads(oldroad)
assert len(road)==2 and road==roads(newroad)
a,b=groups(before),groups(after)
summary={}
for route in a:
    def digest(rows):
        return hashlib.sha256(('\n'.join(sorted(rows))+'\n').encode()).hexdigest()
    summary[route]={'old':len(a[route]),'new':len(b[route]),'oldDigest':digest(a[route]),'newDigest':digest(b[route])}
    assert sorted(a[route])==sorted(b[route]),(set(a[route])-set(b[route]),set(b[route])-set(a[route]))
summary['reports']=[r for log in (before,after) for r in log.read_text().splitlines() if ' local: 違反 ' in r]
assert len(summary['reports'])==4
out.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
