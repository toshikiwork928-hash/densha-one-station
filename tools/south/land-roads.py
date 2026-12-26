"""python tools/south/land-roads.py /path/to/probe-folder"""
import json,sys,gzip,collections
from pathlib import Path
root=Path(sys.argv[1])
def rows(name):
 return [json.loads(line) for line in (root/name).read_text().splitlines() if line.startswith('{')]
base=json.load(gzip.open('docs/south-three/roads.json.gz'))['release']
roads={r['id']:r for r in rows('road')}
surfaces={r['id']:r for r in rows('surface')}
diag=rows('holes')
roads={k:r for k,r in roads.items() if k.startswith('izumisano-misaki')}
surfaces={k:r for k,r in surfaces.items() if k in roads}
assert len(roads)==len(surfaces)==2
total=collections.Counter()
for k,r in roads.items():
 old=base[k]
 assert r['probes']==old['probes'] and r['pathProbes']==old['pathProbes']
 assert not r['blocks'] and all(p in old['firstHoles'] for p in r['firstHoles'])
 assert len(r['firstHoles'])==r['holes']
 print(k,'holes',old['holes'],r['holes'],'blocks',old['blocks'],r['blocks'])
 if k.startswith('airport'):continue
 x=surfaces[k]
 assert not x['bad'] and not x['streetBad']
 total.update(street=x['streetProbes'],walk=x['walkway'],deck=x['probes'],holes=r['holes'],pathProbes=r['pathProbes'],probes=r['probes'])
diag=[r for r in diag if r['id'] in surfaces]
assert len(diag)==total['holes']
print(total,collections.Counter((d['source'],d['dy'] is None) for d in diag))
with gzip.open('docs/south-nine/roads.json.gz','wt') as f:json.dump(dict(roads=roads,sections=surfaces,diagnostics=diag),f,separators=(',',':'))
