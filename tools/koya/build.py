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

def cable():
 # Recessed bays on the two gable ends only. Keep the cable throat and
 # signed entrance on the sides unobstructed.
 for s in [-1,1]:
  if not fine:
   box(0,s*6.072,.355,14.08,.14,.71,0x746e65,10)
   for z in [.8,3.89,5.08,7.14,7.85]:
    box(0,s*6.103,z,14.15,.178,.146,oak)
   for j in range(-3,4):
    box(2.24*j,s*6.115,4.33,.175,.218,7.12,0x453328)
   for j in range(6):
    x=2.24*j-5.6
    for z,h in [(2.65,2.2),(6.09,1.87)]:
     box(x,s*6.038,z,2.045,.074,h,glass)
     box(x,s*6.109,z,.077,.126,h,oak)
     box(x,s*6.128,z-.51*h,2.075,.237,.114,oak)
   for j in [-1,1]:
    rafter(0,10.35,j*7.5,7.96,s*6.53,.22,.18,0x362a23)
   box(0,s*6.403,4.47,14.52,.784,.136,slate)
   box(0,s*6.755,4.37,14.54,.13,.136,0x382c22)
  else:
   for j in range(-25,26):
    x=j*.26
    box(x,s*6.037,1.16,.027,.059,.622,0x976f54)
    box(x,s*6.351,4.292,.088,.677,.14,oak)
   for j in range(6):
    x=2.24*j-5.6
    for z in [3.23,6.38]:
     box(x,s*6.115,z,2.01,.079,.062,0x342923)
     for dx in [-.54,.54]:box(x+dx,s*6.11,z+.245,.046,.07,.47,oak)
   for x in [-6.94,6.94]:
    tube((x,s*6.243,.176),(x,s*6.243,7.9),.062,0x555a5c,7)

def leaves(key,num,rad,z0,z1):
 # Angled crown planes rooted in the Hamadera stem. Short secondary
 # fans break up the outer silhouette. Only near views need the extra fans.
 rng=random.Random(392+num)
 for j in range(num):
  a=j*pi/num
  r=rad*rng.uniform(.89,1)
  dx,dy=cos(a)*r,sin(a)*r
  t=rng.uniform(-.123,.123)*rad
  z=z1 if j==0 else z1-rng.uniform(.05,.18)*(z1-z0)
  ox,oy=sin(a)*t,-cos(a)*t
  face([(-dx,-dy,z0),(dx,dy,z0),(dx+ox,dy+oy,z),(-dx+ox,-dy+oy,z)],0xffffff)
 if key in ('Needle','Leaves','Bush'):
  for i in range(5):
   a=i*2.4;dx=cos(a)*rad;dy=sin(a)*rad
   t=.25+i*.061 if key!='Bush' else .04
   z=z0+t*(z1-z0);top=z+rng.uniform(.29,.47)*(z1-z0)
   face([(dx*.11-dy*.4,dy*.11+dx*.4,z),(dx*.11+dy*.4,dy*.11-dx*.4,z),
         (dx*.77+dy*.43,dy*.77-dx*.43,top),(dx*.77-dy*.43,dy*.77+dx*.43,top)],0xe1e4d6)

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
 for n,(key,func) in enumerate([('Sill',bridge),('Hut',lambda:shelter(False)),('Kudo',lambda:shelter(True)),('Hall',hall),('Eave',eave),('Large',lambda:kinoSeat(2)),('Small',lambda:kinoSeat(1.05/.89)),('Corbel',corbel),('Pad',pad),('Cable',cable)]):
  local(n*40);begin(key);func()
 if not fine:
  from runpy import run_path
  grove=run_path(str(root.parent/'hamadera/grove.py'))['grove']
  grove(lambda k:begin(['Tree','Spire'][int(k[-1])]),lambda x:local(400+40*(x//6)),
        face,lambda *args:None,False)
  for n,spec in enumerate([('Fir',2,.225,-.11,1),('Oak',2,.39,-.09,1),
       ('Bush',3,.657,-.16,.93),('Needle',4,.665,.278,2.29),('Leaves',3,.812,.31,2.15)]):
   local(480+40*n);begin(spec[0]);leaves(*spec)
bake=source[source.index('# Ray-baked'):source.index("if not seats and",source.index("# Ray-baked"))]
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 if ob.name.split('_')[1] in ['Fir','Oak','Bush','Leaves','Needle']:
  for poly in ob.data.polygons:
   for loop,uv in zip(poly.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
    ob.data.uv_layers.active.data[loop].uv=uv
    # Opacity is determined by the leaf mask. Do not bake the card as a wall.
    shade=.76+.24*uv[1]
    ob.data.color_attributes['Occluded'].data[loop].color=(shade,shade,shade,1)
 ob.data.transform(__import__('mathutils').Matrix.Translation((-40*round(ob.data.vertices[0].co.x/40),0,0)))
# Secondary export""")
exec(bake)
