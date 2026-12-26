"""Blender 4.3.2. Reuse the Hamadera production atlas, mesh builder, BVH bake and both exports."""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
# Keep the original generator and its output paths unchanged.
exec(source[:source.index('def road(')])
from mathutils import Matrix
def beam(a,b,w,d,c,i=10):
 a,b=Vector(a),Vector(b);v=b-a
 up=v.to_track_quat('Z','Y').to_matrix();center=(a+b)/2
 global P
 prev=P
 P=lambda x,y,z:prev(*(center+up@Vector((x,y,z))))
 box(0,0,0,w,d,v.length,c,i)
 P=prev

def shell():
 # North-facing seats at Shichido. Continuous return lip, dished seat, rolled back.
 profile=[(.246,.397),(.243,.421),(.208,.451),(.11,.446),(-.084,.408),(-.144,.427),
          (-.184,.489),(-.195,.581),(-.233,.751),(-.247,.791),(-.266,.79)]
 for n in (-1,0,1):
  y=n*.535
  def pt(j,u,inside=True):
   x,z=profile[j];rim=u*u
   return (x+rim*.033*(j>=5)-(.019 if j>=6 and not inside else 0),
           y+u*(.244-.024*(j>7)-.021*(j<2)),z+rim*.038*(j<7)-(.022 if j<6 and not inside else 0))
  if not fine:
   for j in range(len(profile)-1):
    for k in range(-2,2):
     u=k/2;v=u+.5
     for front in [True,False]:
      quad=[pt(j,u,front),pt(j,v,front),pt(j+1,v,front),pt(j+1,u,front)]
      face(quad if front else quad[::-1],(0x245dc7 if j>4 else 0x346bcd) if front else 0x2356ac)
    for u in (-1,1):
     q=[pt(j,u),pt(j+1,u),pt(j+1,u,False),pt(j,u,False)]
     face(q if u<0 else q[::-1],0x396fd2)
   for j in (0,len(profile)-1):
    for k in range(-2,2):
     u=k/2;v=u+.5
     cap=[pt(j,u),pt(j,u,False),pt(j,v,False),pt(j,v)]
     face(cap if j==0 else cap[::-1],0x3e62b5)
   for u in (-.144,.144):
    beam((.176,y+u,.404),(-.172,y+u,.375),.037,.042,0x566068)
    beam((-.172,y+u,.375),(-.226,y+u,.571),.04,.039,0x687584)
  else:
   for u in [-.14,-.07,0,.07,.14]:
    box(-.009,y+u,.425+.038*(u/.244)**2,.024,.008,.004,0x102f65)
   for u in [-.142,.142]:
    box(-.239,y+u,.554,.025,.034,.028,0xbcc1c3)
 for s in (-1,1):
  if not fine:
   box(0,s*.52,.014,.39,.08,.028,0x555d63,10)
   beam((.145,s*.52,.025),(-.02,s*.52,.338),.054,.061,0xb4bec4)
   beam((-.142,s*.52,.025),(-.045,s*.52,.33),.045,.055,0x8d9a9d)
  else:
   for x in (-.164,.164):box(x,s*.52,.035,.025,.028,.014,0xb8c4c3)
 if not fine:box(.005,0,.338,.093,1.44,.076,0x687680,10)

def warren():
 for side in (-1,1):
  x=side*2.7
  if not fine:
   for z,d in ((.79,80),(9.2,70)):
    box(x,0,z,.26,d,.46,0x43765d,10)
    for e in [-1,1]:box(x,0,z+e*.239,.436,d,.045,0x67967a,10)
  for j in range(17):
   y=-40+5*j;z=9.2 if j%2 else .8
   if not fine:
    box(x,y,z,.474,.985,.735,0x38644e,10)
    if j<16:
     thick=.37 if j in (0,15) else .245
     beam((x,y,z),(x,y+5,10-z),thick,.23,0x659477)
   else:
    for e in (-1,1):
     box(x+.25*e,y,z,.029,1.08,.795,0x578667,10)
     for dy in (-.39,0,.39):
      for dz in (-.26,.26):box(x+.274*e,y+dy,z+dz,.032,.064,.064,0x273f30)
    if j<16:
     for e in [-1,1]:
      beam((x+.145*e,y,z),(x+.145*e,y+5,10-z),.042,.354,0x669473)
  if not fine:
   for z in [1.29,1.78]:box(x-.15*side,0,z,.048,80,.052,0x90a599,10)
   for j in range(-39,40,3):box(x-.15*side,j,1.21,.047,.041,1.19,0x628871,10)
 for y in range(-35,36,10):
  if not fine:
   box(0,y,9.17,5.4,.36,.391,0x3a6e54,10)
   for e in [-1,1]:
    beam((2.68*e,y-1.214,7.16),(1.02*e,y,9.19),.181,.19,0x578568)
    if y<35:beam((2.64*e,y,9.37),(-2.64*e,y+10,9.37),.121,.123,0x527859)
  else:
   for z in (8.96,9.38):box(0,y,z,5.36,.51,.04,0x709679,10)
   for x in (-2.21,-1.77,-.98,.98,1.77,2.21):box(x,y,9.17,.045,.46,.426,0x89a98a,10)

def beamBay():
 # Recessed purlins, rafter shoes and trunking under a butterfly canopy.
 for s in (-1,1):
  if not fine:
   for u in (.41,1.29,2.28):
    box(s*u,0,u*.55/2.6-.148,.099,10,.14,0xbab19e,10)
    box(s*u,0,u*.55/2.6-.22,.155,10,.022,0xbfb8a5,10)
   box(s*.96,0,-.111,.25,5.2,.113,0x606264,10)
   box(s*.96,0,-.173,.202,5.03,.042,0xfff8de)
  else:
   for y in (-2.28,2.28):
    box(s*.96,y,.021,.04,.04,.21,0xa6ac9e)
   for y in range(-4,5,2):beam((s*.16,y,-.095),(s*2.58,y,.425),.06,.065,0x837b65)
 if not fine:box(0,0,-.146,.24,10,.202,0x928671,10)

def parapet():
 if not fine:
  box(0,0,.723,.076,3.98,.749,0xa59e8d,0)
  box(0,0,1.12,.11,4,.063,0xd0c8b9,10)
  box(.004,0,.339,.084,3.985,.064,0x69645a,10)
  for y in [-1.952,1.952]:box(.019,y,.724,.087,.067,.8,0x777466,10)
 else:
  for y in (-1.7,1.7):
   for z in [.51,.94]:box(.045,y,z,.024,.054,.057,0x4e5049)

def facade():
 # Width 4 m, with a recessed opening and a projecting balcony.
 if not fine:
  box(0,0,1.51,4,.12,3.02,0xb4ab98,2)
  box(0,-.074,1.44,2.87,.064,2.36,0x85888b,6)
  box(0,-.441,.095,4,.86,.19,0xafa699,0)
  box(0,-.796,.576,3.97,.1,.795,0xa8b4ae,14)
  box(0,-.796,1.021,3.99,.12,.061,0x515255,10)
  for s in [-1,1]:box(1.933*s,-.4,1.53,.129,.826,3.05,0xcabfae,0)
 else:
  for x in (-1.46,0,1.46):box(x,-.139,1.44,.064,.067,2.41,0xd1c8b4,10)
  for x in [-1.8,-.6,.6,1.8]:box(x,-.858,.607,.047,.06,.902,0x636971)
  box(-1.344,-.378,.452,.85,.446,.572,0xafa69b,8)
def plate():
 if not fine:
  box(0,0,.405,.05,3,2.97,0x4a8066,10)
  for y in (-1.385,1.385):box(.049,y,.446,.079,.114,2.963,0x6b987d,10)
  for z in (-.908,1.831):box(.038,0,z,.084,3,.082,0x88aa91,10)
 else:
  for y in (-1.382,1.382):
   for j in range(11):box(.098,y,-.78+j*.243,.029,.046,.052,0x335b46)
def soffit():
 # Section underneath the 15 expressway. Longitudinal stiffeners.
 if not fine:
  for x in [-.393,-.197,0,.197,.393]:
   box(x,0,-.14,.009,1,.28,0x6a746f,10)
   box(x,0,-.284,.03,1,.058,0xa6aaa2,10)
  box(0,0,-.12,.922,.023,.228,0x89897f,10)
  for s in [-1,1]:
   box(s*.5,0,.798,.01,1,1.656,0xbeb7a7,0)
   box(s*.5,0,.027,.016,1,.188,0x8d9388,10)
 else:
  for s in [-1,1]:
   for z in [.22,1.43]:box(s*.506,0,z,.005,1,.102,0x6d7167)
   box(s*.463,0,-.079,.009,1,.114,0xd9cbbb,10)
def vending():
 if not fine:
  box(0,0,.943,.662,.924,1.77,0x204678,10)
  for s in (-1,1):
   box(.339*s,0,1.255,.04,.851,.962,0xd9e1de,0)
   for y in [-.36,.36]:box(.211*s,y,.036,.108,.135,.072,0x39393a)
   for j in range(3):
    z=.901+.282*j
    box(.363*s,0,z,.034,.803,.026,0x434954)
    for i in range(6):
     c=[0xdb3931,0x4789b4,0xf1ac4a,0x62985d,0xebede9,0x395373][(i+j)%6]
     box(.368*s,-.33+i*.132,z+.122,.036,.085,.16,c,15)
   box(.34*s,0,.295,.034,.63,.199,0x0f1b27)
   box(.35*s,.256,.622,.041,.218,.283,0x29323c)
   box(.375*s,.256,.671,.022,.121,.052,0xabc7ae)
   for y in [-.454,.454]:box(0,y,.411,.594,.038,.206,0x15273a,8)
 else:
  for s in (-1,1):
   for i in range(6):
    for j in range(3):box(.377*s,-.33+i*.132,.881+.282*j,.016,.054,.018,0x9db5c5)

for fine in [False,True]:
 for i,(name,func) in enumerate([('Bench',shell),('Bridge',warren),('Bay',beamBay),('Wall',parapet),('Balcony',facade),('Plate',plate),('Soffit',soffit),('Vending',vending)]):
  begin(name);local(i*20);func()
# Separate modules during the bake. Restore local coordinates at export.
tail=source[source.index('# Ray-baked'):source.index("(out/'tram.json')")]
tail=tail.replace('print(k,len(f),flush=True)',"""offset=data[k][0][0][0]
 for vert in me.vertices:vert.co.x-=20*round(offset/20)
 print(k,len(f),flush=True)""").replace('hamadera','north-city')
exec(tail)
