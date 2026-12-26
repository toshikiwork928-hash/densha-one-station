"""Local X across track, Blender Y forward. Generate with Blender 4.3.2."""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
exec(source[:source.index('def road(')].replace("seats='--seating' in sys.argv",'seats=True'))
asset='koya'
iron,red,edge,oak,cream,glass,slate=0x56342b,0x9b4632,0xad7961,0x604537,0xe4d8be,0x435357,0x465059

def rafter(x1,z1,x2,z2,y,w,d,color):
 a=math.atan2(z2-z1,x2-x1)
 dx,dz=-sin(a)*w/2,cos(a)*w/2
 p=[(x1-dx,z1-dz),(x2-dx,z2-dz),(x2+dx,z2+dz),(x1+dx,z1+dz)]
 for sign in [-1,1]:
  face([(x,y+sign*d/2,z) for x,z in p[::-sign]],color,10)
 for j in range(4):
  x,z=p[j];u,t=p[(j+1)%4]
  face([(x,y-d/2,z),(x,y+d/2,z),(u,y+d/2,t),(u,y-d/2,t)],color,10)

def bridge():
 if not fine:
  box(0,0,.155,.295,4.995,.33,0x999183,10)
  box(0,0,.337,.30,4.996,.045,0xb5afa1)
  for z in [.74,1.15]:box(0,0,z,.052,5,.055,red)
  for x in [-.16,.16]:
   for z in [-.56,-.055]:box(x,0,z,.066,4.995,.063,red)
   box(x,0,-.31,.045,4.99,.47,iron)
 for y in [-1.25,1.25]:
  if not fine:
   box(0,y,.75,.07,.075,.8,red)
   box(0,y,.385,.21,.22,.05,iron)
   for x in [-.19,.19]:box(x,y,-.31,.08,.072,.55,red)
  else:
   for x in [-.08,.08]:
    for dy in [-.08,.08]:box(x,y+dy,.43,.034,.034,.04,edge)
   for x in [-.238,.238]:
    for i in range(4):box(x,y,-.104-i*.135,.023,.036,.036,edge)

def shelter(kudo):
 post=0x8c3023 if kudo else oak
 if not fine:
  box(.64,0,1.28,.108,6,2.56,0xa68a6b,10)
  for y in [-2.95,2.95]:
   box(.075,y,.515,1.15,.095,1.03,post,10)
   box(.075,y,1.75,1.13,.044,1.4,glass)
   for z in [1.03,2.42]:box(.075,y,z,1.20,.11,.077,post)
  rafter(-.89,2.91,.86,2.575,0,.125,6.59,slate)
  for x in [-.65,.45]:box(x,0,2.76-(x+.65)*.191,.103,6.36,.138,oak)
  for i in range(4):box(.13+.117*i,0,.45+.009*abs(i-1),.109,4.85,.064,0x996b46,10)
  for j in range(3):box(.527,0,.63+.118*j,.078,4.85,.113,0x926447,10)
  for y in [-2,0,2]:
   for x in [.12,.47]:box(x,y,.204,.064,.08,.408,iron)
   box(.31,y,.384,.51,.088,.078,iron)
  for y in [-2.95,0,2.95]:
   box(-.53,y,1.41,.118,.124,2.72,post,10)
   box(-.53,y,.089,.195,.19,.178,0xa19887)
   rafter(-.53,2.04,.14,2.59,y,.097,.115,post)
   rafter(-.53,2.14,-.81,2.795,y,.087,.11,post)
  for y in [-1.4,1.4]:
   box(.565,y,1.725,.048,2.13,1.12,post)
   box(.533,y,1.735,.025,1.97,.974,glass)
   for i in [-.5,0,.5]:box(.51,y+i,1.735,.036,.044,.975,cream)
 else:
  for i in range(13):rafter(-.89,2.99,.86,2.655,.514*(i-6),.034,.038,0x758087)
  for y in [-3.019,3.019]:
   for i in range(9):box(.078+.121*(i-4),y,.505,.071,.037,.94,edge if not kudo else [0x9c3a22,0xcf9e51,0x793428][i%3])
   for j in [-.29,0,.29]:box(.075+j,y,1.72,.04,.049,1.36,post)
  for i in range(10):box(.57,0,1.08+.13*i,.043,5.78,.025,oak)
  box(-.87,0,2.834,.085,6.59,.105,0x797868)

def hall():
 if not fine:
  box(0,0,.24,8.1,14.11,.58,0x888379,10)
  box(0,0,2.06,8,14,3.13,cream,10)
  box(0,0,3.58,9.31,15.22,.15,oak)
  for s in [-1,1]:
   rafter(0,5.24,s*4.78,3.706,0,.158,15.6,slate)
   face([(s*4.42,7*s,3.648),(-s*4.42,7*s,3.648),(0,7*s,5.155)],oak)
   box(s*4.01,0,.93,.075,14,.82,oak,10)
   box(0,s*7.018,.93,8,.072,.82,oak,10)
   for i in range(8):box(s*4.058,2*i-7,2.04,.127,.134,3.14,oak)
   for i in range(5):box(i*2-4,s*7.05,2.05,.14,.14,3.12,oak)
   for z in [1.36,2.91,3.42]:
    box(s*4.089,0,z,.085,14.27,.099,oak)
    box(0,s*7.079,z,8.21,.088,.102,oak)
   for i in [-2,0,2]:box(i,s*7.067,2.16,1.73,.062,1.29,glass)
   for i in [-6,-4,-2,2,4,6]:box(s*4.068,i,2.16,.062,1.74,1.29,glass)
  box(-4.156,0,1.667,.148,1.916,2.27,0x323739)
  rafter(-5.59,2.94,-4.071,3.24,0,.138,3.42,slate)
  for y in [-1.29,1.29]:rafter(-4.07,2.18,-5.23,2.92,y,.132,.12,oak)
 else:
  for s in [-1,1]:
   for j in range(-14,15):rafter(0,5.337,s*4.78,3.802,j*.534,.052,.046,0x626c70)
   for i in [-2,0,2]:
    for dx in [-.45,0,.45]:box(i+dx,7.12*s,2.16,.048,.05,1.33,cream)
   for i in [-6,-4,-2,2,4,6]:
    for dy in [-.45,0,.45]:box(4.12*s,i+dy,2.16,.05,.044,1.33,cream)
  for i in [-.83,-.42,0,.42,.83]:box(-4.251,i,1.664,.057,.04,2.24,oak)

def eave():
 for s in [-1,1]:
  if not fine:
   box(0,s*9.196,-.14,36.48,.103,.165,oak)
   box(0,s*8.54,-.249,34.6,.183,.19,0x863c2c)
   for l in [-13,-9,-5,0,5,9,13]:
    box(l,6.032*s,1.794,2.64,.066,1.61,glass)
    for x in [-1.34,0,1.34]:box(l+x,6.107*s,1.8,.084,.09,1.76,oak)
    for z in [.949,2.644]:box(l,6.105*s,z,2.77,.09,.089,oak)
  else:
   for i in range(-29,30):box(.6*i,s*8.67,-.25,.121,1.028,.13,0xb38657)
   for i in range(-21,22):box(.83*i,7.66*s,.186,.048,3.09,.058,0x596469)

# Reuse the six-course southern bridge kit's seat. Adjust the bearing gauge
# without widening the masonry to meet the two wider mountain decks.
south=(root.parent/'south/kit.py').read_text()
exec(south[south.index('def tube'):south.index('# Use identical shrub')])
exec(south[south.index('def kinoSeat'):south.index('def background')].replace('kinoSeat()', 'kinoSeat(gauge)').replace('(-.81,.81)','(-gauge,gauge)'))

def canopy(round_top):
 rng=random.Random(278+round_top)
 # Irregular layers with tinted tips and a buried stem. Mid-distance only.
 for i in range(4):
  k=i*pi/2
  face([(.035*cos(a),.035*sin(a),h) for a,h in [(k,-.18),(k+pi/2,-.18),(k+pi/2,.45),(k,.45)]],0x4c3f32)
 for j in range(3):
  dark,light=[(0x32452a,0x506631),(0x394f2e,0x58713a),(0x455931,0x657e46)][j] if round_top else [(0x1f3825,0x325336),(0x29462f,0x3a5a37),(0x314e35,0x47673d)][j]
  n=7
  outline=[]
  for i in range(n):
   a=i*2*pi/n+j*1.28
   r=([.31,.33,.235] if round_top else [.193,.159,.109])[j]*rng.uniform(.8,1.22)
   outline.append((r*cos(a),r*sin(a),.22+j*.186+rng.uniform(-.09,.06)))
  for i in range(n):
   face([outline[i-1],outline[i],(.05*sin(j*4),.04*cos(j),.62+j*.19)],light if i%3 else dark,10)
   face([outline[i],outline[i-1],(0,0,.184+j*.168)],dark,10)

def corbel():
 # Local x=-1 buried in the deck edge, x=0 directly below the mast.
 if not fine:
  box(-.21,0,-.062,1.48,.96,.124,red,10)
  box(-.207,0,-.144,1.49,.99,.042,iron)
  for y in [-.35,.35]:
   rafter(-.94,-.52,.38,-.167,y,.096,.095,red)
   box(-.92,y,-.347,.112,.138,.41,iron)
   box(-.66,y,-.267,.119,.066,.256,edge)
 else:
  for x in [-.47,.43]:
   for y in [-.395,.395]:tube((x,y,-.002),(x,y,.035),.034,iron,6)

def pad():
 if not fine:
  for j,(z,w,h) in enumerate([(-.931,1.22,.138),(-.49,.79,.76),(-.075,.97,.15)]):
   box(0,0,z,w,w,h,[0x625e56,0x807c6d,0xa5a298][j],10)
 else:
  for z in [-.28,-.58]:box(0,0,z,.804,.804,.012,0x635e58)

for fine in [False,True]:
 for n,(key,func) in enumerate([('Sill',bridge),('Hut',lambda:shelter(False)),('Kudo',lambda:shelter(True)),('Hall',hall),('Eave',eave),('Large',lambda:kinoSeat(2)),('Small',lambda:kinoSeat(1.05/.89)),('Corbel',corbel),('Pad',pad)]):
  local(n*40);begin(key);func()
 if not fine:
  for n,kind in enumerate(['Fir','Oak']):
   local(360+40*n);begin(kind);canopy(n)
bake=source[source.index('# Ray-baked'):source.index("if not seats and",source.index("# Ray-baked"))]
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-40*round(ob.data.vertices[0].co.x/40),0,0)))
# Secondary export""")
exec(bake)
