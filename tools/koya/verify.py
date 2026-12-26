"""Run from repo root. Decode the actual transport GLBs and check both LODs."""
from pathlib import Path
from math import isfinite
template=Path('tools/hamadera/verify.py').read_text()
values=Path('tools/south/verify-kit.py').read_text()
checks=values[values.index('  # Inspect actual binary'):values.index("  if name.startswith('Home')")]
exec(template[:template.index(' # Structural bounds')].replace('hamadera','koya')+"""
 assert len(j['meshes'])==(17 if n.endswith('lite') else 27)
 for m in j['meshes']:
"""+checks+"""
  print(n,m['name'],len(indices)//3,[round(a,3) for a in (x,y,z,X,Y,Z)])
  if name=='Sill':
   assert max(abs(x),X)<.26 and min(z,-Z)>-2.51 and -.61<y<Y<1.19
   assert all(abs(u)<.151 for u,v,w in points if v>0)
  elif name in ('Hut','Kudo'):
   # origin at 3.95 m offset, keep clear of the rear fence and tactile strip
   assert x>-.98 and X<.88 and y>=-.001 and Y<3.12 and z>=-3.301 and Z<=3.301
   if m['name'].startswith('Shell_'):assert abs(y)<.001
  elif name=='Hall':assert -5.62<x<X<4.84 and -7.81<z<Z<7.81 and y>=-.051 and Y<5.4
  elif name=='Eave':
   assert -18.26<x<X<18.26 and -9.26<z<Z<9.26 and y>-.36 and Y<2.8
   assert all(abs(u)>5 or abs(w)<6.3 or abs(w)>8.09 for u,v,w in points)
  elif name in ('Large','Small'):
   assert -2.41<x<X<2.41 and -1.11<z<Z<1.11 and -.67<y<Y<=.001
   if m['name'].startswith('Shell_'):
    f=1.1 if name=='Large' else .89
    b=[abs(x)*f for x,y,z in points if abs(y)<.0001]
    assert abs((max(b)+min(b))*.5-(2.2 if name=='Large' else 1.05))<1e-5
  elif name=='Corbel':assert -1.01<x<X<.56 and -.59<y<Y<.04 and -.51<z<Z<.51
  elif name=='Pad':assert -.62<x<X<.62 and -1.001<y<Y<.001 and -.62<z<Z<.62
  elif name in ('Fir','Oak'):assert -.41<x<X<.41 and y<0 and Y<=1.01 and -.41<z<Z<.41
  elif name=='Cable':
   assert -7.6<x<X<7.6 and y>=-.001 and Y<10.53 and -6.83<z<Z<6.83
   assert all(abs(w)>=5.99 for u,v,w in points)
  elif name in ('Tree','Spire','Bush','Leaves','Needle'):
   assert -.95<x<X<.95 and -.18<y<Y<2.31 and -.95<z<Z<.95
  else:raise AssertionError(name)
  if name in ('Fir','Oak','Bush','Leaves','Needle'):
   assert set(values(prim['attributes']['TEXCOORD_0'],'<ff'))=={(0,0),(1,0),(1,1),(0,1)}
""")
