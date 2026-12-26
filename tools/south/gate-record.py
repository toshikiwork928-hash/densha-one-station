"""Merge targeted retakes without mixing conditions, collect GLB and entrance checks."""
from pathlib import Path
import json,shutil,gzip,sys
src,dest=map(Path,sys.argv[1:3])
out=Path('docs/south/gate')
for folder,parts in [('gateold',['gateold','gatejointold']),('gate',['gate','gatefixed','gatejoint'])]:
 d=dest/folder;d.mkdir(exist_ok=True,parents=True)
 frames={}
 for part in parts:
  for row in map(json.loads,(src/part/'views.jsonl').read_text().splitlines()):
   key=row['key']
   if key in frames:
    for field in ('cam','trainS','v','fov','light'):assert row[field]==frames[key][field]
   frames[key]=row
   shutil.copyfile(src/part/(key+'.jpg'),d/(key+'.jpg'))
 (d/'views.jsonl').write_text(''.join(json.dumps(r)+'\n' for r in frames.values()))
print(len(frames))
if len(sys.argv)>3:sys.exit()
mesh={}
for id in ('airport','airport-up','misaki-wakayamako','misaki-wakayamako-up'):
 for quality in ['mid','low']:
  k=id+'-'+quality
  row=json.loads((src/'gatecheck'/(k+'.json')).read_text())
  assert row['tested'] and not row['hits'] and not row['samples']['hits']
  if id.startswith('airport'):
   for part in ['Rinku','Quay','Rib','Joint']:assert row['result']['South_Shell_'+part]['count']>0
  else:
   for part in ['Bank','Shoe','Pier']:assert row['result']['South_Shell_'+part]['count']>0
  mesh[k]=row
(out/'instances.json.gz').write_bytes(gzip.compress(json.dumps(mesh,ensure_ascii=False).encode(),mtime=0))
for name in ['airport','misaki']:
 rows=[v for k,v in mesh.items() if k.startswith(name)]
 print(name,sum(v['instances']for v in rows),sum(v['tested']for v in rows),sum(v['samples']['tris']for v in rows))
entry=[]
for name in ['airport','izumisano-wakayamako']:
 r=json.loads((src/'gateinput'/(name+'.json')).read_text())
 assert r['ok'] and not r['errors'] and r['actual']==name
 entry.append({k:r[k] for k in ['actual','actualService','loaded','ok','errors','touch']})
(out/'entry.json').write_text(json.dumps(entry,ensure_ascii=False,indent=1)+'\n')
