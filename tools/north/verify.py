"""Static asset checks, Python 3. Run from the repository root."""
import json,struct,gzip
from pathlib import Path
P=Path('tools/north')
for n in ['north-city','north-city-lite']:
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
 assert ('normalTexture' in j['materials'][0])==(n=='north-city')
 assert j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']
 for mesh in j['meshes']:
  pos=a[mesh['primitives'][0]['attributes']['POSITION']];b=j['bufferViews'][pos['bufferView']]
  buf=28+struct.unpack('<I',glb[12:16])[0]+b.get('byteOffset',0)+pos.get('byteOffset',0)
  pts=list(struct.iter_unpack('<fff',glb[buf:buf+pos['count']*12]))
  name=mesh['name']
  if name.endswith('_Bridge'):
   assert all(abs(x)<3.05 and abs(z)<40.6 and y<9.65 for x,y,z in pts)
   assert all(abs(x)>2.12 or y>6.8 for x,y,z in pts)
  if name=='Shell_Bench':
   assert abs(min(y for x,y,z in pts))<.0001
   assert all(abs(x)<.3 and abs(z)<.8 and -.0001<=y<.85 for x,y,z in pts)
  print(name,*(tuple(round(k,3) for k in pos[x]) for x in ('min','max')))
