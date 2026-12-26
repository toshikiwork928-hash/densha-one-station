"""Reuse Hamadera's complete binary/normal/UV/colour checks for both LODs."""
from pathlib import Path
from math import isfinite
template=Path('tools/hamadera/verify.py').read_text()
exec(template[:template.index(' # Structural bounds')].replace('hamadera','south')+"""
 assert len(j['meshes'])==(23 if n.endswith('lite') else 43)
 for m in j['meshes']:
  # Inspect actual binary streams, independent of the declared bounds.
  def values(i,fmt):
   attr=a[i];view=j['bufferViews'][attr['bufferView']]
   start=28+struct.unpack_from('<I',glb,12)[0]+view.get('byteOffset',0)+attr.get('byteOffset',0)
   step=view.get('byteStride',struct.calcsize(fmt))
   return [struct.unpack_from(fmt,glb,start+k*step) for k in range(attr['count'])]
  prim=m['primitives'][0]
  ix=prim['indices']
  points=values(prim['attributes']['POSITION'],'<fff')
  normals=values(prim['attributes']['NORMAL'],'<fff')
  assert len(points)==len(normals) and all(.999<sum(v*v for v in norm)<1.001 for norm in normals),m['name']
  assert all(isfinite(v) for pt in points for v in pt)
  indices=values(ix,{5123:'<H',5125:'<I'}[a[ix]['componentType']])
  assert len(indices)%3==0 and all(i<len(points) for i, in indices)
  name=m['name'].split('_')[1]
  p=a[m['primitives'][0]['attributes']['POSITION']]
  for k,axis in enumerate(zip(*points)):
   assert abs(min(axis)-p['min'][k])<1e-5 and abs(max(axis)-p['max'][k])<1e-5
  x,y,z=p['min'];X,Y,Z=p['max']
  if name.startswith('Home'):
   assert -.01<=x+4 and X<=5.18 and -4<=z<Z<=4 and y>=-.12 and Y*.96<7.4
  elif name=='Ticket':assert -13.26<x<X<13.26 and -8.8<z<Z<8.8 and -.41<y<Y<8.1
  elif name=='Industrial':assert -4.028<x<X<4.028 and -4.028<z<Z<4.028 and 0<=y<Y<=7.51
  elif name in ('Spire','Tree') and m['name'].startswith('Detail_'):assert -.97<x<X<.97 and -.97<z<Z<.97 and y>.3 and Y<2.4
  elif name=='Bank':assert -4.1<x<X<4.1 and -5.1<z<Z<5.1 and -5.7<y<Y<.5
  elif name=='Shoe':assert -2.41<x<X<2.41 and -1.11<z<Z<1.11 and -.67<y<Y<=.001
  elif name in ('Brick','Ashlar'):assert -2.11<x<X<2.11 and -.86<z<Z<.86 and 0<=y<Y<=1.001
  elif name=='Joint':
   assert max(abs(x),X)<=.36 and 7.88+Y<8.7 and 7.88+y>7.1
   assert 5.7-2-max(abs(x),X)>3.3
  elif name in ('Tree','Spire','Bush','Office'):
   assert -.84<x<X<.84 and -.84<z<Z<.84 and -.15<=y<=.04 and Y<2.4
  elif name=='Quay':assert -.59<x<X<.59 and -.751<z<Z<.751 and 0<=y<Y<7.08
  elif name=='Low':assert y<=.01 and Y<2.3
  elif name=='Node':assert -.32<x<X<.32 and -.54<z<Z<.54
  elif name=='Rib':assert -2.93<x<X<2.93 and -.08<=y<Y<1.651
  elif name=='Rinku':assert -1.90<x<X<1.90 and -.281<z<Z<.281 and 0<=y<Y<4.736
  elif name=='Walk':assert 5<=y<Y<7.3 and -.01<1.5+x and X<1.51
  elif name=='Pier':
   assert -.52<x<X<.52 and -.15<z<Z<.15 and 0<=y<Y<=2.511
  else:
   if m['name'].startswith('Shell_'):assert y==0
   assert -.35<x<X<.41 and -.475<z<Z<.475 and Y<=1.84
  if not n.endswith('lite'):print(m['name'],*(round(v,3) for v in (x,y,z,X,Y,Z)))
""")
