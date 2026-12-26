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

# Import the actual builders (including their lot/apron and shrub calls). Override
# only the surveyed Hamadera block origin; parcels are fitted in osm-town.ts.
exec(source[source.index('def taper('):source.index('# Measurements')])
plots=[];north=[];parcels=[];shells=[]
exec(source[source.index('def shrub('):source.index('tram=[]')])
asset='north-city'
def site(name,slot,seed,w,d,f,style):
 global local,begin
 move,start=local,begin
 try:
  local=lambda *unused:move(slot*48)
  begin=lambda unused:start(name)
  dwelling(seed,[6118,-36,w,d,f,style])
  # A short side fence on the contact apron, clear of the front gate.
  X=(w-.87)/2;Y=d*.5-.18
  if not fine:
   box(.2,Y,.196,w-.92,.15,.31,0x958d7d,3)
   for k in range(5):box(.2+(k-2)*(w-.99)/4,Y,.732,.074,.075,.84,0x666861,10)
   for z in [.48,1.126]:box(.2,Y,z,w-.92,.079,.073,0x767775,10)
  else:
   for k in range(21):box(.2+(k-10)*(w-1)/21,Y,.78,.035,.04,.58,0x777673,10)
 finally:
  local,begin=move,start

def lining(dark):
 # Inside face +X. At 0.09 m it seats on the retained station wall.
 tone=0x7b878c if dark else 0xdbcfc0
 steel=0x485459 if dark else 0x8a8376
 if not fine:
  for bay in range(5):
   y=(bay-2)*2.
   box(.109,y,1.49,.038,1.981,1.72,tone,10)
   box(.109,y,4.82,.038,1.981,3.5,tone,10)
   box(.121,y,1.12,.038,1.97,.95,0x66716e if dark else 0xa0a79b,2)
   box(.11,y,7.87,.04,1.98,2.58,steel,10)
   box(.153,y,6.98,.05,1.86,.62,0x303c44,8)
   for j in range(4):
    box(.193,y,6.77+j*.14,.101,1.83,.036,tone,10)
  for h in [.69,1.61,3.41,6.57,7.39,9.16]:
   box(.182,0,h,.117,10,.064,steel,10)
  for y in [-4.9,4.9]:
   box(.212,y,4.9,.15,.142,8.55,steel,10)
   box(.294,y,4.9,.021,.205,8.55,0xb1b4ad,10)
  for y in [-3,-1,1,3]:
   box(.155,y,4.91,.055,.062,8.48,0xc3c6bd,10)
  # Deep return, an inspection cable tray and mounting brackets.
  box(.352,0,5.07,.43,10,.13,steel,10)
  box(.559,0,5.03,.053,10,.23,tone,10)
  for y in [-3,3]:
   beam((.218,y,4.61),(.51,y,5.),.055,.055,steel)
   box(.189,y,4.75,.097,.19,.51,steel,10)
  for y in [-2.4,2.4]:
   box(.41,y,4.914,.207,3.41,.088,0x929699,10)
   box(.41,y,4.856,.156,3.31,.029,0xffffff,7)
 else:
  for j in range(40):
   box(.139,(j-19.5)*.246,4.98,.022,.025,2.96,0x6b7375,10)
  for y in [-4.9,4.9]:
   for h in [1.73,3.58,5.23,7.51,8.77]:
    box(.317,y,h,.034,.075,.075,0x555f61)

def terrace():
 # Low stone planter, two steel rims, mixed hedge crowns.
 if not fine:
  box(0,0,.168,2.94,2.94,.336,0x999083,2)
  box(0,0,.35,2.8,2.8,.085,0x635641,9)
  rng=random.Random(410)
  for x,y,r in [(-.7,-.6,.68),(.6,-.5,.83),(-.6,.59,.76),(.69,.72,.62),(0,0,.99)]:
   shrub(x,y,.29+r*.77,r,rng)
 else:
  for s in [-1,1]:
   box(s*1.417,0,.38,.099,2.94,.094,0xc8bfad)
   box(0,s*1.417,.38,2.73,.099,.094,0xc8bfad)

def skylight():
 # Below the existing 14 m luminous sheet, clear of the transverse roof runners.
 if not fine:
  for x in [-3.23,3.23]:
   box(x,0,-.13,.12,14,.26,0x75838a,10)
   box(x,0,-.27,.21,14,.035,0xb3b4ad,10)
  for y in [-6.94,-3.5,0,3.5,6.94]:
   box(0,y,-.089,6.34,.092,.177,0x899596,10)
   box(0,y,-.18,6.34,.158,.023,0xbdc1b9,10)
 else:
  for x in [-1.54,1.54]:box(x,0,-.036,.045,14,.069,0xa3a9a8)

def shopfront():
 # Eight metre retail bay. Existing day/night window glazing remains behind
 # the deep reveals. Interrupt vertical jambs at both existing canopies.
 if not fine:
  for level in range(4):
   z=level*5.5
   base=z+[.09,.04,.35,.05][level]
   top=z+[4.99,5.49,5.46,5.46][level]
   for y in [-3.86,0,3.86]:
    box(.205,y,(base+top)/2,.29,.245,top-base,0xb8a994,1)
    box(.372,y,(base+top)/2,.049,.116,top-base,0xdcd8cb,10)
   for y in [-2,2]:
    box(.116,y,z+2.87,.111,.089,3.29,0x566673,10)
    box(.19,y,z+1.16,.256,3.59,.16,0xaba9a1,10)
    box(.477,y,z+4.62,.835,3.59,.19,0x777873,10)
    box(.9,y,z+4.61,.048,3.59,.24,0xe4dace,10)
    box(.167,y,z+4.82,.213,3.59,.2,0x967b61,1)
  box(.198,0,.31,.271,7.98,.39,0x818075,11)
 else:
  for z in [0,5.5,11,16.5]:
   for y in [-2,2]:
    for j in [-1.13,1.13]:
     box(.138,y+j,z+2.91,.155,.046,3.23,0xb2b7b5,10)
     beam((.185,y+j,z+4.28),(.773,y+j,z+4.53),.043,.04,0x636758)
    box(.268,y,z+4.475,.087,2.93,.1,0xfff7db,7)

def shelter():
 if not fine:
  for y in [-2.12,2.12]:
   for x in [-.95,.95]:
    box(x,y,.083,.4,.37,.166,0x878577,11)
    box(x,y,1.73,.145,.152,3.13,0xacb4b4,10)
   box(0,y,3.25,3.79,.154,.184,0x696e6e,10)
   for x in [-1,1]:beam((x*.94,y,2.63),(x*1.68,y,3.19),.081,.084,0x767f83)
  for y in [-2.93,2.93]:box(0,y,3.45,3.92,.11,.287,0x6e7372,10)
  for x in [-1.9,1.9]:box(x,0,3.45,.119,5.75,.284,0x616e73,10)
  box(0,0,3.446,3.70,5.75,.256,0xa9b7b9,10)
  box(0,0,.026,4.16,6.76,.052,0xa5a4a0,11)
  box(-.95,0,1.54,.086,4.05,2.48,0x849fa5,8)
 else:
  for x in [-.52,.52]:box(x,0,3.219,.13,4.01,.171,0xfdf3de,7)
  for y in [-1.28,0,1.28]:box(-.94,y,1.66,.123,.078,2.81,0xa8adad)

def girder():
 # Under the four-track 44 m span. Upper flanges bear on the slab.
 for i in range(8):
  x=(i-3.5)*3.59
  if not fine:
   box(x,0,-.06,.78,4,.12,0x465751,10)
   box(x,0,-.82,.106,4,1.4,0x688478,10)
   box(x,0,-1.58,.69,4,.12,0x455d53,10)
   box(x,0,-.82,.66,.095,1.4,0x586f66,10)
  else:
   for u in [-1.35,1.35]:box(x,u,-.82,.49,.067,1.4,0x667f74,10)
  if i<7 and not fine:
   box(x+1.795,0,-.53,3.46,.09,.77,0x61776e,10)

def streetTree():
 # Forked crown and exposed root flare. Origin is the planting soil.
 rng=random.Random(219)
 if not fine:
  beam((0,0,0),(.1,0,3.5),.27,.29,0x645744,9)
  for k in range(6):
   a=2*pi*k/6+.15
   end=(1.09*cos(a),1.08*sin(a),3.67+.41*rng.random())
   beam((.06,0,1.79+.09*k),end,.122,.137,0x504831,9)
   shrub(*end,1.11+.27*rng.random(),rng)
  shrub(0,0,4.95,1.49,rng)
  shrub(-.45,.14,5.95,.81,rng)
 else:
  for k in [-1,1]:
   beam((.41*k,0,0),(.41*k,0,1.84),.09,.09,0x71674d,9)
   beam((.41*k,0,1.7),(.03,0,1.92),.065,.065,0x484338,10)

def plaza():
 # A transverse section of the east bus loop. x=0 corresponds to l=-30.
 if not fine:
  for x,w,z,c,i in [(-11,10,.12,0xb5aa97,11),(-3.35,5.3,.018,0x666561,12),(1,3.4,.122,0x978d7a,11),
                     (5,4.6,.018,0x585954,12),(10,5.4,.102,0xbeb6a2,11),(14.65,3.9,.021,0x73716f,12)]:
   for j in [-1,1]:box(x,j*2.78,z-.09,w,5.56,.18,c,i,True)
  for x in [-6,-.7,2.7,7.3,12.7]:box(x,0,.09,.21,11.12,.14,0xbcb9ae,11)
  for x in [-5.58,-1.14,3.15,6.82]:
   box(x,0,.027,.145,11.12,.016,0xf5ecce)
  for j in [-2.78,2.78]:
   box(-3.38,j,.029,.16,2.48,.018,0xf9ecbd)
  for j in [-3.72,0,3.72]:
   box(-8.75,j,.13,.38,3.71,.02,0xc7a051,10)
 else:
  for x in [-5.77,6.99]:
   box(x,0,.033,.18,1.28,.025,0x31373c,8)
   for j in range(11):box(x,(j-5)*.112,.051,.19,.022,.016,0x8e908a,10)
  for j in [-4,0,4]:
   box(-6.36,j,.49,.14,.14,.76,0x5c6164,10)
   box(-6.36,j,.79,.147,.147,.095,0xf5d486)

def endwall():
 # 19 m return elevation. Positive Z in the exported GLB faces Sakai.
 if not fine:
  for k in range(6):
   x=(k-2.5)*3.12
   box(x,-.085,1.75,3.105,.17,3.49,0xc8b79a,2)
   if k in [0,1,4,5]:
    box(x,-.186,1.83,2.76,.06,1.87,0x424f58,8)
    for s in [-1,1]:box(x+s*.68,-.223,1.83,1.28,.035,1.68,0x6e8891,7)
   else:
    for i in range(5):box(x,-.2,.82+i*.42,2.94,.096,.29,0xa59480,10)
  box(0,-.28,3.25,18.85,.64,.21,0xe1d2b8,11)
  box(0,-.191,.19,18.86,.39,.38,0x857d76,10)
 else:
  for k in range(7):box((k-3)*3.12,-.24,1.7,.083,.16,2.68,0xf1e7d8,10)
  for k in [-2.5,-1.5,1.5,2.5]:box(k*3.12,-.26,.842,2.85,.29,.09,0xa9aeb0,10)

def paving():
 # Nominal 20 x 5 m. Perimeter light, deep shade to the centre.
 if not fine:
  for sign in (-1,1):
   for a,b,c in [(0,5.5,0x60605e),(5.5,7.4,0x6b6c69),(7.4,8.7,0x7a7973),(8.7,9.35,0x87867e),(9.35,9.62,0x555956),(9.62,10,0xa5a199)]:
    x=sign*(a+b)/2
    face([(x+u*(b-a)/2,v*2.5,.039) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]],c,1)
   # Flush service verge beneath the rendered road, no raised edge
   # across side streets. Two changes of aggregate flank the drain.
   for a,b,c in [(10,11.1,0xa7a49c),(11.1,13.4,0x8f8d85)]:
    x=sign*(a+b)/2
    face([(x+u*(b-a)/2,v*2.5,.022) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]],c,3)
   box(sign*9.74,0,.049,.22,4.96,.021,0xaaa69f,3)
  box(0,2.47,.041,19.26,.054,.004,0x4a4b4b)
 else:
  for sign in (-1,1):
   for j in range(7):box(sign*9.49,1.88+j*.076,.045,.23,.023,.006,0x838581,10)
   box(sign*7.4,0,.042,.04,5,.004,0x4b4a47)
def plinth():
 if not fine:
  box(0,0,.1,1.37,1.37,.19,0x6d6a61,3)
  box(0,0,.32,1.105,1.105,.36,0x948e82,3)
  box(0,0,.51,1.08,1.08,.044,0x575954)
  for sign in [-1,1]:
   box(.545*sign,0,.79,.095,.082,1.35,0x414546,10)
   for i in range(4):box(.545*sign,0,.44+i*.286,.101,.088,.142,0xd9a744)
 else:
  for sign in [-1,1]:
   for j in [-1,1]:box(sign*.603,j*.603,.218,.058,.058,.046,0x464843,10)
def courtbase():
 # Permeable paving border and flush, jointed infill for the Sakai court.
 if not fine:
  for i in range(-3,3):
   x=i*5+2.5
   for j in range(-5,5):
    y=j*6+3
    color=[0x96928a,0x928f87,0x94928b][(i*i+j)%3] if abs(x)<10 else 0xb0a997
    face([(x+a*2.5,y+b*3,.011) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],color,1 if abs(x)<10 else 3)
  for x in [-10,10]:
   box(x,0,.012,.1,60,.004,0x64615e)
 else:
  for i in range(-4,5):box(0,i*6,.012,20,.034,.004,0x736f69)
def yard():
 # Open access apron, retaining the unbuilt sight line.
 if not fine:
  face([(-3.35,-3.45,.017),(3.35,-3.45,.017),(3.35,3.45,.017),(-3.35,3.45,.017)],0x9a978f,3)
  box(0,0,.016,4.9,5.9,.046,0x85837e,1)
  for i in [-1,0,1]:
   box(i*2.34,0,.043,.073,5.42,.007,0xdad8cb)
  for sign in [-1,1]:
   box(sign*1.18,1.97,.113,1.25,.19,.15,0xbab6aa,3)
  box(0,2.85,.122,4.9,.2,.22,0x9c9a90,3)
  for i in [-1,0,1]:box(i*2.32,2.85,.637,.084,.084,.85,0x575b57,10)
  for z in [.34,1.05]:box(0,2.85,z,4.74,.07,.064,0x737977,10)
 else:
  for i in range(-14,15):box(i*.154,2.85,.69,.026,.032,.68,0x777b76,10)
  for i in [-1,1]:box(i*1.18,1.86,.128,.34,.035,.047,0xe1c181)

for fine in [False,True]:
 for i,(name,func) in enumerate([('Bench',shell),('Bridge',warren),('Bay',beamBay),('Wall',parapet),('Balcony',facade),('Plate',plate),('Soffit',soffit),('Vending',vending),('Tenga',lambda:lining(False)),('Shin',lambda:lining(True))]):
  begin(name);local(i*48);func()
 for j,row in enumerate([('Tile',120,8,8,2,'house'),('Hip',124,10,8,2,'villa'),('Flat',138,9,10,3,'flat'),('Court',141,11,17,3,'apt'),('Estate',153,13,22,5,'apt'),('Tower',159,15,20,8,'apt'),('Arcade',172,18,38,4,'flat'),('Office',181,14,20,6,'flat'),('High',184,19,22,11,'flat')]):
  site(row[0],10+j,*row[1:])
 begin("Terrace");local(20*48);terrace()
 begin("Sky");local(21*48);skylight()
 begin("Store");local(22*48);shopfront()
 begin("Shelter");local(23*48);shelter()
 begin("Tree");local(24*48);streetTree()
 begin("Plaza");local(25*48);plaza()
 begin("End");local(26*48);endwall()
 begin("Girder");local(27*48);girder()
 begin("Paving");local(28*48);paving()
 begin("Plinth");local(29*48);plinth()
 begin("Yard");local(30*48);yard()
 begin("CourtBase");local(32*48);courtbase()
# Restore local coordinates after baking unobstructed neighbourhoods.
tail=source[source.index('# Ray-baked'):source.index('if not seats',source.index('# Commit only'))]
tail=tail.replace('print(k,len(f),flush=True)',"""offset=data[k][0][0][0]
 for vert in me.vertices:vert.co.x-=48*round(offset/48)
 print(k,len(f),flush=True)""")
exec(tail)
