"""Static asset checks, Python 3. Run from the repository root."""
import json,struct,gzip
from pathlib import Path
P=Path('tools/hamadera')
for n in ['hamadera','hamadera-lite']:
 glb=gzip.decompress(Path('src/world/field/'+n+'.glb.gz').read_bytes())
 if (P/(n+'.glb')).exists():assert (P/(n+'.glb')).read_bytes()==glb
 assert glb[:4]==b'glTF'
 j=json.loads(glb[20:20+struct.unpack('<I',glb[12:16])[0]])
 a=j['accessors']
 print(n,'verts',sum(a[m['primitives'][0]['attributes']['POSITION']]['count'] for m in j['meshes']),'triangles',sum(a[m['primitives'][0]['indices']]['count']//3 for m in j['meshes']),'bytes',len(glb))
 for m in j['meshes']:
  p=m['primitives'][0]
  assert set(['COLOR_0','NORMAL','TEXCOORD_0','POSITION'])<=p['attributes'].keys()
  assert not (n.endswith('lite') and m['name'].startswith('Detail_'))
  u=a[p['attributes']['TEXCOORD_0']]
  bv=j['bufferViews'][u['bufferView']];uvbase=20+struct.unpack('<I',glb[12:16])[0]+8+bv.get('byteOffset',0)+u.get('byteOffset',0)
  assert all(0<=k<=1 for k, in struct.iter_unpack('<f',glb[uvbase:uvbase+u['count']*8]))
 assert ('normalTexture' in j['materials'][0])==(n=='hamadera')
 assert j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']
 # Structural bounds in the twin track envelope.
 m=next(m for m in j['meshes'] if m['name']=='Shell_Bridge')
 pos=a[m['primitives'][0]['attributes']['POSITION']];b=j['bufferViews'][pos['bufferView']]
 buf=20+struct.unpack('<I',glb[12:16])[0]+8+b.get('byteOffset',0)+pos.get('byteOffset',0)
 pts=list(struct.iter_unpack('<fff',glb[buf:buf+pos['count']*12]))
 print('min height, bridge vertices within +/-5.1m',min(y for x,y,z in pts if abs(x)<=5.1))
 assert min(y for x,y,z in pts if abs(x)<=5.1)>8

axes=json.loads(Path('src/world/field/tram.json').read_text())
assert all(a[0]==[0,0] and a[1][0]==a[1][1] for a in axes)
assert axes[0][1][0]<0<axes[1][1][0]
print('GLB, TEXCOORD_0, AO, low variant, bridge clearance and direction OK')

# Northern extension: unrotated roof envelopes against the source street
# centrelines in the same Sakai course. This does not test generated street meshes.
import math
lots=json.loads(Path('src/world/field/approach.json').read_text())
roads=json.loads(Path('src/data/osm/sakai-izumiotsu.json').read_text())['roads']
assert len(lots)==19
minimum=math.inf
for i,(u,x,d,w) in enumerate(lots):
 assert 222<u-d/2 and u+d/2<320 and abs(x)-w/2>9
 for v,y,e,b in lots[:i]:
  assert abs(u-v)>(d+e)/2+.5 or abs(x-y)>(w+b)/2+3
 for _,width,_,flat,*rest in roads:
  path=list(zip(flat[::2],flat[1::2]))
  for (v,y),(v2,y2) in zip(path,path[1:]):
   if min(v,v2)>6450 or max(v,v2)<6320 or min(y,y2)>60 or max(y,y2)<-60:continue
   count=math.ceil(math.hypot(v-v2,y-y2)*10)+1
   for k in range(count+1):
    ds=max(0,abs(u+6118-(v+(v2-v)*k/count))-d/2)
    dx=max(0,abs(x+2-(y+(y2-y)*k/count))-w/2)
    minimum=min(minimum,math.hypot(ds,dx)-width/2)
print('approach parcels',len(lots),'sampled road margin (m)',minimum)
assert minimum>.75
