"""Assemble changed-site QA alongside the two checker logs. Run from project root."""
from pathlib import Path
import json,sys,collections
root=Path(sys.argv[1]); out=Path('docs/south/review')
out.mkdir(parents=True,exist_ok=True)
def load(file):
 return [json.loads(l) for l in (root/file).read_text().splitlines() if l.startswith('{"id"')]
def save(file,x):
 (out/file).write_text(json.dumps(x,ensure_ascii=False,indent=1)+'\n')
sites=load('decks')
assert len(sites)==3
updated=load('decks6')
assert len(updated)==2
save('decks.json',dict(beforeRamp=sites[0],candidate=sites[1:]+updated))
for d in updated:
 assert all(r['gap']-1.8>=7.5 or r['gap']==-4.8 for r in d['rail'])
 print(d['id'],len(d['cross']),len(d['rail']),[z for z in d['cross'] if z['gap']<3])
touch=[]
for folder in ('touch2/airport','touch/izumisano-wakayamako'):
 item=json.loads((root/(folder+'.json')).read_text())
 assert len(item['touch'])==2 and item['actual']==item['id']
 for record in item['touch']:
  assert not record['lost'] and all(b[3] for b in record['buttons'])
  assert record['notches'][0]==record['notches'][2]!=record['notches'][1]
 touch.append({k:item[k] for k in ('actual','actualService','loaded','path','touch') }|
   {'console':dict(collections.Counter(item['errors'][:-1])),'result':item['errors'][-1].splitlines()[0]})
save('touch.json',touch)
