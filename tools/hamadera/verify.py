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
