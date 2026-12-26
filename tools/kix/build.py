"""Blender 4.3.2. Dimensions in metres. X across track, Y along, Z above ballast."""
from pathlib import Path
import sys
sys.argv.append('--grove')
src=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
exec(src[:src.index('def road(')])
grey,white,dark,steel=0xb4b3a9,0xdedfd9,0x43484a,0x757e7e
def culvert():
 # Fig. 2. Section 3. 10.4 m clear between side walls, chamfered haunches.
 if not fine:
  box(0,0,7.05,12,10,.9,grey,3,True)
  for sd in [-1,1]:
   box(sd*5.6,0,3.15,.8,10,6.9,grey,3,True)
   for k in range(5):
    # arc tangent to soffit and wall
    a=k*pi/10;b=a+pi/10
    p=[(sd*(4.08+1.12*cos(t)),5.48+1.12*sin(t)) for t in (a,b)]
    v=[(x,y,z) for (x,z),y in [(p[0],-5),(p[0],5),(p[1],5),(p[1],-5)]]
    face(v[::-1] if sd>0 else v,grey,3)
   box(sd*4.75,0,.13,.88,10,.53,0x878782,3,True)
   box(sd*4.34,0,.394,.07,10,.04,white)
   box(sd*5.13,0,1.19,.14,10,.26,dark,9)
   box(sd*4.89,0,5.32,.55,1.32,.16,steel,9)
   box(sd*4.86,0,5.23,.19,1.18,.06,white)
   box(sd*5.18,-4.95,2.86,.045,.082,5.13,steel)
 else:
  for sd in [-1,1]:
   for z in [1.52,1.64,3.96]:box(sd*5.05,0,z,.082,10,.069,steel,9)
   for v in (-4,-2,0,2,4):
    box(sd*5.09,v,1.43,.2,.09,.65,dark,9)
    box(sd*4.8,v,.401,.73,.036,.016,dark)
def mouth():
 if not fine:
  box(0,0,7.19,13,.82,1.16,0xb0b2ad,3,True)
  box(0,0,7.87,13.2,.95,.2,white)
  box(0,-.43,6.74,12.78,.14,.13,dark)
  for sd in (-1,1):
   box(sd*5.88,0,3.17,1.36,.84,6.88,grey,3,True)
   for i in range(5):
    def point(t):return (sd*(4.08+1.12*cos(t)),5.48+1.12*sin(t))
    p,q=point(pi*i/10),point(pi*(i+1)/10)
    face([(x,-.424,z) for x,z in ([p,(sd*5.2,6.61),q] if sd>0 else [q,(sd*5.2,6.61),p])],white,3)
  for i in range(-5,6):box(i*1.24,0,8.59,.065,.07,1.25,steel)
  for i in range(3):box(0,0,8.24+.47*i,12.5,.067,.06,steel)
 else:
  for sd in (-1,1):
   for j in range(6):box(sd*5.85,-.43,.5+j,.95,.04,.031,steel)
   box(sd*5.35,-.448,1.38,.18,.053,1.9,white)
  for j in range(8):box(0,0,8.02+.155*j,12.5,.018,.019,steel)
def meshwall():
 # Origin: top of retaining wall. Recessed joint, coping and open wire mesh.
 if not fine:
  box(0,0,0,.68,10,.16,0xc1c3bc,3,True)
  for i in range(5):box(0,-5+i*2,1.03,.081,.076,1.9,steel)
  for z in (.15,1.08,1.96):box(0,0,z,.063,10,.065,steel)
 else:
  for i in range(50):box(0,-4.9+i*.2,1.04,.014,.015,1.8,steel)
  for i in range(9):box(0,0,.21+i*.2,.014,10,.014,steel)
def pier():
 if not fine:
  box(0,0,.17,1.94,2.14,.56,0x888781,3,True)
  box(0,0,3.22,1.06,1.23,5.61,white,3)
  box(0,0,6.29,1.44,1.7,.67,grey,3)
  box(0,0,6.71,2.35,1.88,.21,white)
  box(0,0,.69,1.12,1.29,.54,0x7c807c)
 else:
  for z in (.49,.98,5.82):box(0,0,z,1.13,1.3,.049,steel)
  for sd in [-1,1]:
   box(sd*.555,0,3.43,.07,.09,4.96,steel,9)
   for j in range(5):box(sd*.54,0,1.4+j,.13,.2,.07,dark)
def sign():
 # Cast feet, hollow sections, mounting shoes and extruded aluminium bezel.
 if not fine:
  for z in (-1.49,1.49):
   box(0,z,.042,.36,.32,.084,0x858c8e,9,True)
   box(0,z,.68,.122,.126,1.28,steel,9)
   box(0,z,1.285,.18,.21,.15,0x454c4c)
  box(0,0,1.9,.144,3.48,1.08,dark,9,True)
  for sd in (-1,1):
   box(0,0,1.9+.526*sd,.18,3.52,.044,grey)
   box(0,sd*1.729,1.9,.18,.044,1.04,steel)
 else:
  for sd in (-1,1):
   for z in (-1.49,1.49):
    for k in (-1,1):box(sd*.13,z+.104*k,.098,.052,.052,.045,dark)
    box(.065*sd,z,.705,.018,.056,1.195,0xbfc3c1)
  box(0,0,2.464,.214,3.54,.035,white)
for fine in (False,True):
 for i,(name,draw) in enumerate([('Bore',culvert),('Mouth',mouth),('MeshWall',meshwall),('ParkingPier',pier),('RinkuBoard',sign)]):
  begin(name);local(i*20);draw()
bake=src[src.index('# Ray-baked'):src.index('if not seats and',src.index('# Ray-baked'))]
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-20*round(ob.data.vertices[0].co.x/20),0,0)))
# Secondary export""")
asset='kix'
exec(bake)
