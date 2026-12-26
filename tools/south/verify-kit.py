"""Reuse Hamadera's complete binary/normal/UV/colour checks for both LODs."""
from pathlib import Path
template=Path('tools/hamadera/verify.py').read_text()
exec(template[:template.index(' # Structural bounds')].replace('hamadera','south')+"""
 assert len(j['meshes'])==(11 if n.endswith('lite') else 18)
 for m in j['meshes']:
  name=m['name'].split('_')[1]
  p=a[m['primitives'][0]['attributes']['POSITION']]
  x,y,z=p['min'];X,Y,Z=p['max']
  if name.startswith('Home'):
   assert -.01<=x+4 and X<=5.18 and -4<=z<Z<=4 and y>=-.12 and Y*.96<7.4
  elif name=='Joint':
   assert max(abs(x),X)<=.36 and 7.88+Y<8.7 and 7.88+y>7.1
   assert 5.7-2-max(abs(x),X)>3.3
  elif name in ('Tree','Spire','Bush','Office'):
   assert -.84<x<X<.84 and -.84<z<Z<.84 and -.15<=y<=.04 and Y<2.4
  elif name=='Pier':
   assert -.52<x<X<.52 and -.15<z<Z<.15 and 0<=y<Y<=2.511
  else:
   if m['name'].startswith('Shell_'):assert y==0
   assert -.35<x<X<.41 and -.475<z<Z<.475 and Y<=1.84
  if not n.endswith('lite'):print(m['name'],*(round(v,3) for v in (x,y,z,X,Y,Z)))
""")
