"""Summarize inspector checks. Keep strict flags and separate geometry evidence."""
from pathlib import Path
import json,sys,gzip,collections
root,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True,parents=True)
def rows(name):
 return [json.loads(line) for line in (root/name).read_text().splitlines() if line.startswith('{')]
def indexed(name):return {d['id']:d for d in rows(name)}
def save(name,payload):
 (out/(name+'.json.gz')).write_bytes(gzip.compress(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
base=json.loads(gzip.decompress(Path('docs/south/field/roads.json.gz').read_bytes()))['after']
roads=indexed('qcheck')
surfaces=indexed('qribbon')
diag=rows('qerr')
assert base.keys()==roads.keys()==surfaces.keys()
total=collections.Counter()
for k,r in roads.items():
 before=base[k]
 assert r['probes']==before['probes'] and r['pathProbes']==before['pathProbes']
 assert r['blocks']==0 and all(p in before['firstHoles'] for p in r['firstHoles'])
 assert len(r['firstHoles'])==r['holes']
 x=surfaces[k]
 assert not x['bad'] and not x['streetBad'] and all(not e.get('geometry')for e in x['blocks'])
 total.update(dict(street=x['streetProbes'],walk=x['walkway'],deck=x['probes'],holes=r['holes'],pathProbes=r['pathProbes'],probes=r['probes']))
assert len(diag)==total['holes']
print('roads',total)
print('uncovered, off-height',collections.Counter((d['source'],d['dy'] is None) for d in diag))
save('roads',dict(roads=roads,sections=surfaces,diagnostics=diag))
mesh={}
for k in roads:
 for q in ['low','mid']:
  key=k+'-'+q
  path=root/('qmesh' if k.startswith('izumisano-misaki') else 'qfinal')/(key+'.json')
  if not path.exists():continue
  x=json.loads(path.read_text())
  assert x['route']==k and not x['hits'] and not x['samples']['hits'] and x['tested']>0
  mesh[key]=x
print('browser runs / instances / vertices / triangles',len(mesh),sum(x['instances'] for x in mesh.values()),sum(x['tested'] for x in mesh.values()),sum(x['samples']['tris'] for x in mesh.values()))
if len(mesh)==12:save('placed',mesh)
