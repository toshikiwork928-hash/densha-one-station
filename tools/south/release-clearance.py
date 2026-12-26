"""Compare complete check-clearance.ts --all output by location, side,
height, minimum separation, number of hits and part. Retain original colours.
Run with two folders of <route>.log files. Each must include the final total.
"""
import json,re,gzip,sys
from pathlib import Path
from collections import Counter
def read(f):
 text=f.read_text()
 count,triangles,samples=map(int,re.search(r'違反 (\d+) 群（三角形 (\d+)、標本 (\d+)',text).groups())
 hits=[line.strip() for line in text.splitlines() if line.startswith('  s ')]
 assert len(hits)==count and '建築限界の違反' in text
 return dict(count=count,triangles=triangles,samples=samples,hits=hits)
def normalized(group):
 return Counter(re.sub(r' #[0-9a-fA-F]{6}$','',hit) for hit in group['hits'])
out={}
land=sys.argv[1:2]==["--land"]
if land:sys.argv.pop(1)
first="izumisano-misaki" if land else "airport"
for id in ((first,first+'-up') if land else (first,first+'-up','misaki-wakayamako','misaki-wakayamako-up')):
 base,release=[read(Path(root)/(id+'.log')) for root in sys.argv[1:]]
 additions=normalized(release)-normalized(base)
 removed=normalized(base)-normalized(release)
 print(id,base['count'],release['count'],'added',sum(additions.values()),'removed',sum(removed.values()),
       'raw',sum((Counter(release['hits'])-Counter(base['hits'])).values()))
 out[id]=dict(base=base,release=release,additions=additions,removed=removed)
folder='south-nine' if land else 'south-three'
with gzip.open(f'docs/{folder}/clearance.json.gz','wt') as f:json.dump(out,f,ensure_ascii=False)
assert all(not row['additions'] for row in out.values())
