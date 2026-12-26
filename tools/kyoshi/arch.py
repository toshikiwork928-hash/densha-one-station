"""blender -b -t 2 -P tools/kyoshi/arch.py. Match the existing 14-chord bore.
Local X is across the portal, -Y faces the driver. Face at .80 m.
Dimensions are art direction based on the game shell, not a measured survey.
"""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
exec(source[:source.index('def road(')].replace("seats='--seating' in sys.argv", 'seats=True'))
asset='kyoshi'
local()
# Build voussoirs in the tangent plane of each chord. Preserve the inside
# dimension including the arris; lap only the unused outer concrete.
def voussoir(i):
 a,b=i*pi/14,(i+1)*pi/14
 def ring(radius,depth,cut):
  return [(r*cos(t),-depth,3.2+r*sin(t)) for r,t in
          [(5+cut,a+.0018+cut/6),(radius-cut,a+.0018+cut/6),
           (radius-cut,b-.0018-cut/6),(5+cut,b-.0018-cut/6)]]
 rise=.075 if i in [6,7] else 0
 tone=[0xb4afa0,0xb9b6ac,0xaaa99e,0xa6a398][i%4]
 back,shoulder,front=ring(5.55+rise,.796,0),ring(5.55+rise,.941+rise,0),ring(5.55+rise,.972+rise,.026)
 for u,v,c in [(back,shoulder,0x737367),(shoulder,front,0xaaa99e)]:
  for j in range(4):face([u[j-1],u[j],v[j],v[j-1]],c,15)
 face(front,tone,15)
for fine in [False,True]:
 begin('Kyoshi')
 if not fine:
  for i in range(14):voussoir(i)
  box(0,-.924,10.01,17.0,.26,.19,0x85867c)
 for side in [-1,1]:
  if not fine:
   for j in range(6):box(side*5.275,-.884,(j+.5)*3.2/6,.55,.18,3.2/6-.018,0xa29e91 if j%2 else 0xb2b0a4)
   box(side*5.36,-.938,3.2,.72,.285,.14,0x7d7d74)
   box(side*7.55,-.905,4.99,.44,.22,9.88,0x85867b)
   box(side*7.55,-.99,.58,.81,.388,1.16,0x74756e)
   box(side*7.55,-.976,9.72,.69,.37,.32,0x999a8f)
  else:
   for j in range(1,7):
    box(side*6.46,-.804,j*1.41,1.68,.013,.022,0x686c67)
    for x in (6,6.99):box(side*x,-.814,j*1.41-.19,.046,.022,.046,0x606056)
   box(side*7.55,-1.02,5.32,.23,.045,8.17,0x99988c)
   for j in range(1,6):box(side*7.55,-1.03,1.38+j*1.4,.42,.035,.056,0x66685e)
   for j in range(4):box(side*7.55,-1.192,.18+.21*j,.48,.036,.072,0x55584c)
bake=source[source.index('# Ray-baked'):source.index("if not seats and",source.index("# Ray-baked"))]
exec(bake)
