"""python tools/south/release-roads.py baseline-log candidate-log decks-log"""
import json,sys,gzip
from pathlib import Path
def read(path):
 return {r['id']:r for r in (json.loads(s) for s in open(path) if s.startswith('{"id"'))}
base,change,decks=map(read,sys.argv[1:])
assert len(base)==len(change)==6 and len(decks)==2
for id,r in change.items():
 old=base[id]
 for k in ['firstHoles','firstBlocks']:
  assert all(p in old[k] for p in r[k]),(id,k)
 assert len(r['firstHoles'])==r['holes'] and len(r['firstBlocks'])==r['blocks']
 if id.startswith('izumisano-misaki'):assert r==old
 if id.startswith('misaki-wakayamako'):assert r['firstBlocks']==old['firstBlocks']
 print(id,'holes, blocks',old['holes'],r['holes'],old['blocks'],r['blocks'],'additional 0')
 if id.startswith('airport'):
  d=decks[id]
  assert not r['blocks'] and not d['contacts']
  assert all(col['bottom']<=col['ground']+.05 and abs(col.get('gap',0))<.001 for col in d['columns'])
  assert not any(hit['gap']<4 for hit in d['cross'])
  print('supports',len(d['columns']),'contacts',len(d['contacts']))
with gzip.open('docs/south-three/roads.json.gz','wt') as f:
 json.dump(dict(base=base,release=change,decks=decks),f,separators=(',',':'))
