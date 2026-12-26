"""Check actual GLB positions against the existing faceted tunnel bore."""
from pathlib import Path
from math import isfinite, cos,sin,pi
template=Path('tools/hamadera/verify.py').read_text()
values=Path('tools/south/verify-kit.py').read_text()
checks=values[values.index('  # Inspect actual binary'):values.index("  name=m['name']")]
exec(template[:template.index(' # Structural bounds')].replace('hamadera','kyoshi')+"""
 assert len(j['meshes'])==(1 if n.endswith('lite') else 2)
 for m in j['meshes']:
"""+checks+"""
  assert m['name'] in ['Shell_Kyoshi','Detail_Kyoshi']
  assert all(.79<=z<=1.23 and abs(x)<=8.5 and y<=10.24 for x,y,z in points)
  def clear(x,y,z):
   if y<3.2:return abs(x)-5
   return max(x*cos((k+.5)*pi/14)+(y-3.2)*sin((k+.5)*pi/14) for k in range(14))-5*cos(pi/28)
  # A triangle belongs to one half-plane exterior to the bore, including
  # its connecting faces and edges. Retain contact on the spring line.
  for i in range(0,len(indices),3):
   tri=[points[v[0]] for v in indices[i:i+3]]
   assert min(map(lambda p:clear(*p),tri))>=-.0001
   assert (min(x for x,y,z in tri)>=4.9999 or max(x for x,y,z in tri)<=-4.9999 or
     any(min(x*cos((k+.5)*pi/14)+(y-3.2)*sin((k+.5)*pi/14) for x,y,z in tri)>=5*cos(pi/28)-.0001 for k in range(14)))
  print(n,m['name'],'bore clear',len(indices)//3)
""")
