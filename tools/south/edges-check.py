"""Compare captured browser instances, road coordinates and CPU surfaces to the previous nine-leg review."""
import json,gzip,sys,statistics
from pathlib import Path
src=Path(sys.argv[1])
base=Path('docs/south-nine')
out=base/'edges'
def save(name,data):
 (out/name).write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
prior=json.load(gzip.open(base/'roads.json.gz'))
roads={x['id']:x for x in map(json.loads,(src/'road').read_text().splitlines()[1:])}
holes=list(map(json.loads,(src/'holes').read_text().splitlines()))
assert roads==prior['roads'] and holes==prior['diagnostics']
assert (src/'geo').read_bytes()==(base/'integrated-geometry.jsonl').read_bytes()
save('probes.json.gz',dict(roads=roads,diagnostics=holes,geometry=list(map(json.loads,(src/'geo').read_text().splitlines()))))
print('Same CPU surfaces and road samples. Reservation gaps',len(holes))
instances=[]
for direction in ('mid','up-low'):
 data=json.loads((src/'after/placed'/('izumisano-misaki-'+direction+'.json')).read_text())
 instances.append(data)
 assert not data['hits'] and not data['samples']['hits']
 print(data['route'],data['instances'],data['tested'],data['samples']['tris'])
 for key in ['Yard','Hedge','Pond']:
  part=data['result']['South_Shell_'+key]
  assert part['count'] and not part['inside']
  print(key,part['count'],part['vertices'])
save('instances.json.gz',instances)
records=sum((json.loads((out/(k+'.json')).read_text()) for k in ('town','shore')),[])
for width in ('1152','393'):
 selected=[r for r in records if '-'+width in r['after']['key']]
 assert len(selected)==18
 for phase in ('before','after'):
  print(width,phase,*(statistics.median(r[phase][k] for r in selected) for k in ['calls','triangles','ms']))
