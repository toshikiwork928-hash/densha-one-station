"""blender -b -t 2 -P tools/sakura/build.py. Hamadera atlas, AO and export."""
from pathlib import Path
import sys
sys.argv.append('--grove')
src=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
# Three different flower sprays, in the otherwise unused siding cells.
def sprays(tex,N):
 y,x=np.mgrid[:N,:N]/N
 for k in range(3):
  r=random.Random(307+k)
  a=tex[:N,k*N:(k+1)*N]
  a[:]=0
  for j in range(27):
   angle=j*2.4
   radius=.322*(j/26)**.55
   cx=.5+radius*cos(angle)
   cy=.5+radius*sin(angle)
   if j>7 and r.random()<.22:continue
   for i in range(33):
    px,py=cx+r.gauss(0,.056),cy+r.gauss(0,.051)
    disk=(x-px)**2+(y-py)**2<r.uniform(.011,.036)**2
    disk&=(x-.5)**2+(y-.5)**2<.205
    br=r.uniform(.66,1)
    a[disk]=(br,br*r.uniform(.52,.87),br*r.uniform(.64,.9),1)
src=src.replace('mat=bpy.data.materials.new','sprays(tex,N)\nmat=bpy.data.materials.new').replace('alpha=False',"alpha=name=='Surface'")
exec(src[:src.index('def road(')])
tree.links.new(bs.inputs['Base Color'].links[0].from_node.outputs['Alpha'],bs.inputs['Alpha'])
mat.blend_method='CLIP'
mat.alpha_threshold=.33
def stem(a,b,r,t,col):
 from mathutils import Vector
 p,q=Vector(a),Vector(b)
 n=(q-p).normalized()
 u=n.orthogonal().normalized()
 v=n.cross(u)
 count=4 if r<.12 else 6
 def ring(c,w):
  return [tuple(c+w*(u*cos(j*2*pi/count)+v*sin(j*2*pi/count))) for j in range(count)]
 l,h=ring(p,r),ring(q,t)
 for j in range(count):face([l[j-1],l[j],h[j],h[j-1]],col,9)
def blossom(seed=2107):
 rng=random.Random(seed)
 R=rng.uniform
 lean=R(-.24,.22)
 if not fine:
  stem((0,0,-.16),(lean,.06,1.22),.234,.157,0x57443b)
  stem((lean,.06,1.18),(.12,.03,2.36),.164,.106,0x504239)
  for j in range(4):
   a=j*1.57
   stem((0,0,.25),(.55*cos(a),.55*sin(a),-.04),.126,.04,0x504439)
 def spray(x,y,z,a,w,tilt):
  u,v=w*cos(a),w*sin(a)
  p,q=v*sin(tilt),-u*sin(tilt)
  h=w*cos(tilt)
  face([(x+i*u+k*p,y+i*v+k*q,z+k*h) for i,k in ((-1,-1),(1,-1),(1,1),(-1,1))],
       rng.choice([0xffeeec,0xfffafa,0xecc0c2,0xffe4da]),rng.randrange(3))
 for j in range(9):
  rng=random.Random(seed*17+j)
  R=rng.uniform
  a=j*2.4+R(-.36,.36)
  u,v=cos(a),sin(a)
  d=R(1.06,1.56) if j<6 else R(.28,.9)
  h=4.95-d*1.02+R(-.34,.38)
  b=(u*d*.69,v*d*.69,h-.84)
  if not fine:
   stem((lean*(1-j/10)+.012*j,.05,1.3+.12*j),b,.106,.061,0x614940)
  for i in (-1,1):
   x,y=d*u-.39*i*v,d*v+.39*i*u
   z=h+R(-.29,.39)
   if not fine:
    stem(b,(x,y,z),.062,.018,0x71503e)
    for k in range(3):
     spray(x+R(-.25,.25),y+R(-.25,.25),z+R(-.26,.29),a+k*1.12,R(.66,.98),R(-1,1))
   else:
    t=(x+R(-.45,.45),y+R(-.45,.45),z+R(.17,.63))
    stem(b,t,.034,.009,0x634639)
    spray(*t,a+.6,R(.45,.76),R(-1,1))
    spray(*b,a,R(.38,.52),R(-1,1))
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
 for i,(name,draw) in enumerate([('Sakura',blossom),('SakuraB',lambda:blossom(121)),('Warren',truss),('Levee',levee),('LocalBridge',walk)]):
  begin(name);local(i*20);draw()
bake=src[src.index('# Ray-baked'):src.index('if not seats and',src.index('# Ray-baked'))]
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-20*round(ob.data.vertices[0].co.x/20),0,0)))
# Secondary export""")
# Open sprays receive much less occlusion than a solid panel.
bake=bake.replace('a*ao for a in cc','a*(.79+.21*ao if i<3 else ao) for a in cc')
asset='sakura'
exec(bake)
