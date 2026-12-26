"""Run on the JSON-lines output of decks.mjs for izumisano-misaki and -up."""
from pathlib import Path
import sys,json,gzip
rows=[json.loads(line) for line in open(sys.argv[1]) if line.startswith('{')]
assert len(rows)==2
for d in rows:
 assert len(d['rail'])==12 and min(r['gap'] for r in d['rail'])>=10
 assert not d['contacts'] and all(r['bottom']<=r['ground']+.05 for r in d['columns'])
 same=[r for r in d['cross'] if r['gap']<4]
 assert len(same)==1 and same[0]['gap']==0 and abs(same[0]['l'])>500
 print(d['id'],len(d['columns']),same)
# Retain both terminal segments for examining the existing level merge.
roads=json.load(open('src/data/osm/izumisano-misaki.json'))['highways']
ends=[]
for w,pts in roads:
 for i in (0,len(pts)-3):
  if abs(pts[i]-16717)<6 and abs(pts[i+1]+511)<6:ends.append([w,pts[:6] if not i else pts[-6:]])
assert len(ends)==2 and all(a[2]==a[5]==12 for _,a in ends)
Path('docs/south-nine/spans.json.gz').write_bytes(gzip.compress(json.dumps(dict(routes=rows,ends=ends)).encode(),mtime=0))
