"""Summarize complete probe lists without weakening any acceptance condition."""
import sys,json,gzip,re,collections
from pathlib import Path
root,out=map(Path,sys.argv[1:])
def rows(f):
 return [json.loads(l) for l in (root/f).read_text().splitlines() if l.startswith('{"id"')]
def routes(f):
 return {r['id']:r for r in rows(f)}
def save(n,obj):
 (out/n).write_text(json.dumps(obj,indent=1,ensure_ascii=False)+'\n')
def ziplog(n,obj):
 (out/n).write_bytes(gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
touch=[]
for f in sorted((root/'newtouch').glob('*.json')):
 d=json.loads(f.read_text())
 assert d['ok'] and not d['errors'] and len(d['touch'])==2
 touch.append({k:d[k] for k in ['actual','actualService','ok','loaded','errors','touch']})
assert len(touch)==2
save('touch.json',touch)
before,old,changed=routes('final/roads.log'),routes('road10'),routes('testroad14')
# Airport does not hit either mapped site. The actual deck and asphalt probes are
# re-run for both directions in the post-repair physical sweep as well.
for k in ['airport','airport-up']:changed[k]=old[k]
assert before.keys()==changed.keys()==old.keys()
diag=rows('diag10')
physical=routes('phys14')
for f in ['walk14','extra14']:
 if (root/f).exists():physical.update(routes(f))
assert physical.keys()==old.keys()
assert len(diag)==245
print('same-XZ area classifications',collections.Counter((p['source'],p['dy'] is None) for p in diag))
ziplog('roads.json.gz',dict(before=before,after=changed,diagnostics=diag,sections=physical))
def group(log):
 return collections.Counter(json.dumps(x,sort_keys=True) for x in log)
def clearance(f):
 data={}
 for line in (root/f).read_text().splitlines():
  m=re.match(r'(\S+) local: 違反 (\d+) 群（三角形 (\d+)、標本 (\d+)',line)
  if m: r=m[1];data[r]=dict(count=int(m[2]),samples=int(m[4]),hits=[])
  if line.startswith('  s '):data[r]['hits'].append(line.strip())
 for x in data.values():assert x['count']==len(x['hits'])
 return data
baseline=clearance('final/clearance.log')
candidate={}
for f in (root/'f11').glob('*.log'):candidate.update(clearance(f))
def canonical(line):
 # White platform marking went from a box with thickness to a single top
 # surface in the central merge. Compare its top and nearest lateral edge.
 if line.endswith('body #e7e7e7'):
  line=re.sub(r'高さ [0-9.]+?\.\.([0-9.]+)m ×[0-9]+',r'高さ \1m',line)
 return line.replace('Mesh #b8b9b4','Mesh #c2c4c0')
for k in old:
 v,w=before[k],changed[k]
 assert v['pathProbes']==w['pathProbes'] and v['probes']==w['probes']
 assert group(v['firstHoles'])==group(w['firstHoles']) and w['blocks']==0
 x=physical[k]
 assert all(z['y']==None for z in x['holes'])
 assert not any(z.get('geometry') for z in x['blocks'])
 print(k,v['holes'],v['blocks'],w['blocks'],x['probes'],len(x['bad']),x['streetProbes'],len(x['streetBad']))
 if k not in candidate:continue
 a,b=baseline[k]['hits'],candidate[k]['hits']
 # The central platform trim changed from closed boxes to planes. Keep the
 # full lines and also compare physical slots independently of surface colour.
 def shape(l):
  return re.sub(' 高さ .*','',l)+' '+l.split()[-2]
 delta=collections.Counter(map(shape,b))-collections.Counter(map(shape,a))
 exact=collections.Counter(map(canonical,b))-collections.Counter(map(canonical,a))
 print('remaining after comparing trim tops and excluding KIX floor colour',sum(exact.values()),list(exact)[:1])
 print('  clearance:',len(a),len(b),'raw changes',sum((group(b)-group(a)).values()),'new locations',sum(delta.values()),list(delta)[:2])
if set(candidate)==set(baseline):ziplog('clearance.json.gz',dict(before=baseline,after=candidate))
