"""blender -b -t 2 -P tools/sakura/build.py. Hamadera atlas, AO and export."""
from pathlib import Path
import sys
sys.argv.append('--grove')
src=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
exec(src[:src.index('def road(')])
leaf=src[src.index('def shrub('):src.index('def dwelling(')]
exec(leaf.replace('0x737f40,0x657338,0x475e31,0x60723c','0xf2c9c4,0xffded8,0xcf9b9b,0xe2b9b7').replace('0x889050','0xf6d9ce'))
def stem(a,b,r,t,col):
 from mathutils import Vector
 p,q=Vector(a),Vector(b)
 n=(q-p).normalized()
 u=n.orthogonal().normalized()
 v=n.cross(u)
 def ring(c,w):
  return [tuple(c+w*(u*cos(j*pi/3)+v*sin(j*pi/3))) for j in range(6)]
 l,h=ring(p,r),ring(q,t)
 for j in range(6):face([l[j-1],l[j],h[j],h[j-1]],col,9)
def blossom():
 rng=random.Random(2107)
 if not fine:
  stem((0,0,-.18),(.19,.03,2.3),.24,.14,0x504239)
  for j in range(5):
   a=j*2.4
   u,v=cos(a),sin(a)
   stem((0,0,.25),(.61*u,.61*v,-.04),.13,.044,0x504439)
 for j in range(8):
  a=j*2.4
  u,v=cos(a),sin(a)
  d=.5+1.1*rng.random()
  h=3.27+(1.6-d)*1.27+.64*rng.random()
  if not fine:
   stem((.14,.02,1.56+.08*j),(d*u,d*v,h),.103,.047,0x60483b)
   shrub(d*u,d*v,h,.69+.31*rng.random(),rng)
   for i in range(2):
    theta=a+(i-.5)*1.9
    shrub(d*u+.64*cos(theta),d*v+.64*sin(theta),h+.42*rng.random(),.39+.18*rng.random(),rng)
  else:
   for i in range(4):
    x,y,z=d*u+rng.uniform(-.88,.88),d*v+rng.uniform(-.88,.88),h+rng.uniform(-.55,.9)
    stem((d*u,d*v,h),(x,y,z),.032,.016,0x785040)
    shrub(x,y,z,rng.uniform(.29,.63),rng)
def truss():
 # One 10 m Warren pony truss bay, with paired angles and gussets.
 dark,steel,light=0x294f50,0x407975,0x79a99b
 if not fine:
  box(0,0,-.054,.41,10,.382,dark)
  for z in (.29,2.68):
   box(0,0,z,.18,10,.27,steel)
   for dz in (-.145,.145):box(0,0,z+dz,.34,10,.035,light)
  for y in (-4.9,0,4.9):box(0,y,1.48,.17,.135,2.38,steel)
 for j in range(4):
  y=-5+2.5*j
  z,t=(.36,2.62) if not j%2 else (2.62,.36)
  for x in (-.084,.084):
   if not fine:
    a=[(x,y,z-.12),(x,y+2.5,t-.12),(x,y+2.5,t+.12),(x,y,z+.12)]
    face(a if x>0 else a[::-1],steel)
    for h in (-.115,.115):
     a=[(x,y,z+h),(0,y,z+h),(0,y+2.5,t+h),(x,y+2.5,t+h)]
     face(a if x*h<0 else a[::-1],light if h>0 else dark)
   else:
    for k in range(1,5):
     box(x,y+.5*k,z+(t-z)*k/5,.04,.057,.057,dark)
  if not fine:box(0,y+.15 if not j else y,z,.217,.43,.49,steel)
  else:
   for dy in (-.12,0,.12):
    for dz in (-.14,.14):box(0,y+(.15 if not j else 0)+dy,z+dz,.26,.052,.052,light)
def levee():
 # Local y increasing toward the river. Concrete facing, cap and toe.
 for i in range(8):
  if not fine:
   box(0,i*.56,-.31-i*.5,7.994,.63,.71,0x898680 if i%2 else 0x939289,3,True)
  else:
   for j in range(5):
    box(-3.2+1.6*j,i*.56+.317,-.22-i*.5,1.565,.044,.42,0x959185,3)
 if not fine:
  box(0,-.1,.011,8,.89,.084,0xb8b4aa)
  box(0,4.17,-3.81,8,.72,.58,0x595e54,9)
def walk():
 if not fine:
  box(0,0,-.477,5.95,10,1.11,0x8a8982,3)
  for sd in (-1,1):
   box(sd*2.73,0,.18,.44,10,.26,0xbfb9ab)
   for z in (.53,1.1):box(sd*2.74,0,z,.079,10,.085,0x557876)
   for j in range(5):box(sd*2.74,-4+j*2,.69,.11,.11,.93,0x677e77)
   box(sd*2.25,0,.083,.1,10,.01,0xdddaca)
   box(sd*.81,0,-1.5,.28,10,1.12,0x44665e)
   box(sd*.81,0,-2.05,.56,10,.096,0x59786e)
 else:
  for sd in (-1,1):
   for j in range(40):box(sd*2.74,-4.9+j*.25,.8,.032,.032,.6,0x718782)
for fine in (False,True):
 for i,(name,draw) in enumerate([('Sakura',blossom),('Warren',truss),('Levee',levee),('LocalBridge',walk)]):
  begin(name);local(i*20);draw()
bake=src[src.index('# Ray-baked'):src.index('if not seats and',src.index('# Ray-baked'))]
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-20*round(ob.data.vertices[0].co.x/20),0,0)))
# Secondary export""")
# Apply the existing rounded-seat corner normals to flowering clusters only.
bake=bake.replace(" if seats and k=='Shell_Seats':\n  # Smooth"," if k.endswith('Sakura'):\n  # Smooth")
asset='sakura'
exec(bake)
