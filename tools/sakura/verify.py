"""Verify Blender transport, both LODs, road surfaces and gameplay QA data."""
from pathlib import Path
import sys,json,math
src=Path('tools/hamadera/verify.py').read_text()
exec(src[:src.index(" if asset=='station-entries'")].replace('hamadera','sakura')+'''
 names={m['name'] for m in j['meshes']}
 assert names=={k+s for k in (['Shell_'] if n.endswith('lite') else ['Shell_','Detail_']) for s in ('Sakura','SakuraB','Warren','Levee','LocalBridge')}
 def values(idx,fmt):
  attr=a[idx];v=j['bufferViews'][attr['bufferView']]
  start=28+struct.unpack_from('<I',glb,12)[0]+v.get('byteOffset',0)+attr.get('byteOffset',0)
  return [struct.unpack_from(fmt,glb,start+k*v.get('byteStride',struct.calcsize(fmt))) for k in range(attr['count'])]
 # Inspect the actual embedded alpha channel, including the shared civil cells.
 from PIL import Image
 from io import BytesIO
 mat=j['materials'][0]
 tex=j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]
 view=j['bufferViews'][j['images'][tex['source']]['bufferView']]
 start=28+struct.unpack_from('<I',glb,12)[0]+view.get('byteOffset',0)
 alpha=Image.open(BytesIO(glb[start:start+view['byteLength']])).getchannel('A')
 assert alpha.size==(384,384)
 assert alpha.crop((0,0,384,288)).getextrema()==(255,255)
 ratios=[alpha.crop((96*i,288,96*(i+1),384)).histogram()[255]/96**2 for i in range(3)]
 assert all(.18<x<.64 for x in ratios)
 print('flower coverage', [round(x,3) for x in ratios])
 samples=[]
 for m in j['meshes']:
  p=m['primitives'][0]
  xyz=values(p['attributes']['POSITION'],'<fff')
  assert all(math.isfinite(sum(pt)) for pt in xyz)
  if not m['name'].endswith('LocalBridge'): continue
  it=iter(values(p['indices'],{5123:'<H',5125:'<I'}[a[p['indices']]['componentType']]))
  for i,k,l in zip(it,it,it):
   A,B,C=[xyz[v[0]] for v in (i,k,l)]
   if max(abs(p[0]) for p in (A,B,C))<2.48 and min(p[1] for p in (A,B,C))>.2:raise ValueError('blocked deck')
   if all(abs(p[1]-.078)<.001 for p in (A,B,C)):samples.append((A,B,C))
 def side(p,q,x,z):return (q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0])
 def inside(t,x,z):
  signs=[side(t[i-1],t[i],x,z) for i in range(3)]
  return max(signs)<1e-4 or min(signs)>-1e-4
 assert all(any(inside(t,x,z) for t in samples) for x in (-2,0,2) for z in range(-5,6))
 print('road deck 33 probes per bay OK, 12 mm join with street')
''')
if len(sys.argv)==1:sys.exit()
base=Path(sys.argv[1])
def read(d,k):return json.loads((base/d/(k+'.json')).read_text())
def pair(x):return x['obj'],x['color'],x['line'],x['s0'],x['s1']
for q in ['mid','low']:
 a,b=[read(d,q) for d in ('old','final')]
 assert b['roads']==152 and not b['rHits'] and not b['hits']
 assert all('South_Shell_'+k in b['result'] for k in ('Warren','Sakura','SakuraB','Levee','LocalBridge','Home0','Pier','Yard'))
 stats=b['structure']
 assert len(stats['trusses'])==32 and len(stats['banks'])==40 and len(stats['bridges'])==40
 assert min(stats['rails'])>2.24 and min(stats['road'])>10
 assert len(stats['bearing'])==12 and max(stats['bearing'])<.003
 for row in ('shoes','piers'):
  parts=stats[row]
  assert len(parts)==12
  for i,x in enumerate(parts):
   for y in parts[:i]:
    assert any(x['min'][k]>y['max'][k]+.1 or x['max'][k]<y['min'][k]-.1 for k in (0,2))
 for x in stats['piers']:
  matches=[y for y in stats['shoes'] if abs(x['min'][2]-y['min'][2])<1 and abs(x['min'][0]-y['min'][0])<1]
  assert len(matches)==1 and abs(matches[0]['min'][1]-x['max'][1])<.02
 for side in [-1,1]:
  parts=sorted([x for x in stats['bridges'] if side*x['min'][0]>0],key=lambda t:t['min'][2])
  for i,t in enumerate(parts):
   assert abs(t['min'][2]-1680-10*i)<.001 and abs(t['max'][2]-1690-10*i)<.001
   assert min(abs(t['min'][0]-2),abs(t['max'][0]-2))>12
 existing={pair(x):x for x in a['samples']['hits']}
 fresh=b['samples']['hits']
 added=[x for x in fresh if pair(x) not in existing or x['minD']<existing[pair(x)]['minD']-.001]
 print(q,'strict clearance',len(existing),'to',len(fresh),'new',len(added),added[:1])
 assert not added
 print(q,'decoded',b['instances'],b['tested'],'envelope hits',len(b['hits']),'road hits',len(b['rHits']),'closest steel',min(stats['rails']))
 pa,pb=[read(d,q+'-play') for d in ('old','final')]
 assert not pa['errors'] and not pb['errors'] and pa['play']['rows']==pb['play']['rows']
 # The capture itself advances real-time animation. Record its difference,
 # and demand an exact match of every second of the uninterrupted run.
 assert pa['end']['state']==pb['end']['state']=='result'
 print(q,'captured run',pa['end']['log'][-1],pb['end']['log'][-1],pa['end']['s'],pb['end']['s'])
 fa,fb=[read(d,q+'-fixed') for d in ('old','final')]
 assert fa==fb and fb['state']=='result'
 assert fb['env']==(['noon','clear'] if q=='mid' else ['night','rain'])
 print(q,'continuous fixed-step play matched',len(fb['rows']),'seconds',fb['rows'][-1],fb['log'][-1])
 print(q,'play',pb['end']['s'],pb['end']['log'][-1])
