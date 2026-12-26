"""blender -b -t 2 -P tools/south/kit.py (4.3.2). Same atelier as Hamadera."""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
# Execute the actual atlas, primitive and bake/export stages, replacing only
# Hamadera's site layout. __file__ stays here so the reference is untouched.
exec(source[:source.index('def road(')])

def tube(a,b,r,c,n=8):
 a,b=Vector(a),Vector(b)
 axis=(b-a).normalized();u=axis.orthogonal().normalized()*r;v=axis.cross(u)
 ring=[u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for i in range(n)]
 for i,h in enumerate(ring):
  j=ring[i-1]
  face([a+j,a+h,b+h,b+j],c)
  face([a,a+h,a+j],c);face([b,b+j,b+h],c)

# Use identical shrub faces, atlas and occlusion rays to the reference verge.
exec(source[source.index('def shrub('):source.index('def dwelling(')])
def grove(kind):
 if fine:return
 rng=random.Random(913+kind)
 if kind==2:
  for x,y,z,r in [(-.22,0,.24,.29),(.19,.06,.28,.33),(.02,-.21,.21,.23)]:shrub(x,y,z,r,rng)
  return
# Adapted from tools/hamadera/shore.py, fad65e9. Two 4 m panels,
# dry datum at the back of the waterline and 3.6 m to the water.
def kinoBank():
        side=1
        rng=random.Random(7216)
        line=[(-4,0),(0,0),(4,0)]
        for j,((x,y),(u,v)) in enumerate(zip(line,line[1:])):
            # Keep the stone apron buried at both ends, including the opposite route grid.
            def point(t,b,h):
                return (x+(u-x)*t,y+(v-y)*t+b-3.4,h*1.24)
            def strip(a,b,c,d,tone,i=15,l=0,r=1):
                q=[point(l,a,b),point(r,a,b),point(r,c,d),point(l,c,d)]
                face(q if side>0 else [q[1],q[0],q[3],q[2]],tone,i)
            if not fine:
                strip(-1.6,-4.55,-.62,-3.25,0x38453a,9)
                strip(-.62,-3.25,.18,-2.67,0x636a58,3)
                strip(.18,-2.67,3.60,-.215,rng.choice((0xaca899,0xa19e92,0xa29d90,0xb4ad9d)),3)
                strip(3.6,-.215,3.79,-.215,0x7c7668)
                strip(3.79,-.215,3.79,-.072,0x77776f)
                strip(3.79,-.072,3.69,-.072,0x686c61)
                strip(3.69,-.072,3.69,.036,0xa5a195)
                strip(3.69,.036,3.77,.076,0xc3beae)
                strip(3.77,.076,4.5,.076,0xbcb8aa)
                strip(4.5,.076,4.5,-.13,0x888577)
                strip(4.5,-.13,5.12,-.20,0x858066,9)
                strip(5.12,-.20,6.65,-.63,0x736c51,9)
                if j in (0,len(line)-2):
                    k=0 if not j else 1
                    q=[point(k,b,h) for b,h in ((-1.6,-4.55),(3.69,.036),(4.5,.076),(6.65,-.63),(6.65,-4.55))]
                    for a in range(1,4):
                        f=[q[0],q[a],q[a+1]]
                        face(f if side*(k-.5)<0 else f[::-1],0x767365,3)
            else:
                # Expansion joints. Tide stains are part of the masonry atlas.
                if j%3==1:
                    strip(.175,-2.654,3.595,-.199,0x6a675e,15,.48,.51)
                    strip(3.8,.082,4.48,.082,0x777367,15,.48,.51)
            # Small tufts only on the embankment seam. No new freestanding trees.
            if j%5 in (1,2,3) :
                if not fine:
                    shrub(*point(.45,3.67,-.137),.16+rng.random()*.122,rng)
                else:
                    for k in range(24):
                        t=rng.uniform(.07,.91);h=rng.uniform(.14,.40)
                        w=rng.uniform(.008,.021);a=rng.uniform(3.61,3.73)
                        p=point(t-w,a,-.238);q=point(t+w,a,-.238)
                        r=point(t+rng.uniform(-.06,.06),a+rng.uniform(-.21,.15),h-.23)
                        # Each blade has a folded profile rather than coplanar mirrored faces.
                        mid=point(t,a-.052,-.18)
                        col=rng.choice((0x78833e,0x91944a,0x767e37,0xafa267))
                        face([p,mid,r],col,13);face([mid,q,r],col,13);face([q,p,r],0x67703a,13)

def kinoShaft(brick):
 # Rounded upstream cutwater with a slight batter. Original cap envelope.
 ring=[(1.25+cos(k*pi/8)*.85,sin(k*pi/8)*.85) for k in range(-4,5)]
 ring+=[(-x,-y) for x,y in ring]
 if fine:
  for z in ([.25,.50,.75,.90] if brick else [.52,.84]):
   for i,(x,y) in enumerate(ring):
    X,Y=ring[(i+1)%len(ring)]
    def pt(a,b,h):
     k=1.004-.072*h
     return (a*k,b*k,h)
    face([pt(x,y,z),pt(X,Y,z),pt(X,Y,z+.005),pt(x,y,z+.005)],0x635b50,15)
  return
 for i,(x,y) in enumerate(ring):
  X,Y=ring[(i+1)%len(ring)]
  for j in range(6):
   a=j/6;b=(j+1)/6
   def pt(a,b,h):return (a*(1-.072*h),b*(1-.072*h),h)
   color=[0x55463f,0x685048,0x71473b,0x875449,0x925d4a,0x825041] if brick else [0x59594e,0x65675c,0x818179,0x999689,0xa3a093,0x99958b]
   face([pt(x,y,a),pt(X,Y,a),pt(X,Y,b),pt(x,y,b)],color[j],2 if brick else 3)

def kinoSeat():
 # Pair of bearing shoes, cap ledge and drip rebate. Datum is the girder soffit.
 if not fine:
  for z,w,d,h,c in [(-.58,4.17,1.65,.16,0x716c62),(-.417,4.53,1.95,.17,0xb2a99a),(-.316,4.8,2.2,.061,0xd2cbb9)]:
   box(0,0,z,w,d,h,c,3)
 for x in (-.81,.81):
  if not fine:
   for z,w,h,c in [(-.248,.53,.077,0x514b43),(-.118,.34,.184,0x3b4344),(-.026,.51,.052,0x484a49)]:
    box(x,0,z,w,.85,h,c,10)
  else:
   for side in (-1,1):
    tube((x,side*.42,-.124),(x,side*.469,-.124),.083,0x727779,10)
    for edge in (-1,1):tube((x+edge*.21,side*.3,-.256),(x+edge*.21,side*.3,-.166),.026,0x676a65,6)

def background():
 if fine:return
 box(0,0,.91,1,1,1.82,0xbdbbbc,1,True)
 box(0,0,1.85,1.04,1.04,.06,0x9c9d93,10)
 box(-.16,.09,1.96,.37,.41,.16,0xaaa9a5,3)
 for j in range(5):
  for side in (-1,1):
   box(.504*side,0,.24+j*.33,.014,.87,.18,0xb6d5da,6)
   box(0,.504*side,.24+j*.33,.87,.014,.18,0xb6d5da,6)

def pier():
 # Steel web, flanges, base plate, bolted foot and splayed cap under the existing roof.
 if fine:
  for i in (-1,1):
   for j in (-1,1):tube((i*.127,j*.112,.045),(i*.127,j*.112,.071),.016,0x6c6457,6)
  for z in (.35,1.85):box(0,0,z,.224,.213,.035,0x7c8483,10)
  return
 box(0,0,.024,.336,.296,.048,0x767875,10)
 box(0,0,1.26,.045,.168,2.432,0x858e91,10)
 for j in (-1,1):
  box(0,j*.09,1.26,.212,.028,2.432,0xd2d4cb,10)
  tube((j*.03,0,2.08),(j*.48,0,2.47),.049,0xb3bbba,6)
 box(0,0,2.49,.99,.23,.04,0x838987,10)

def quayColumn():
 # KIX concrete pier. Match original shaft limits ±.58 x ±.75.
 if fine:
  for sign in (-1,1):
   for z in (1.48,3.15,4.82):
    box(.581*sign,0,z,.012,1.374,.02,0x9a9d9c,10)
    for y in (-.55,.55):tube((.58*sign,y,z-.095),(.587*sign,y,z-.095),.031,0x929797,8)
  return
 for bottom,top,w,d,r,c in [(0,.54,.58,.75,.056,0x85847d),(.54,6.48,.57,.74,.072,0xd0d0c7),(6.48,7.06,.58,.75,.056,0xa29e98)]:
  rim=[(-w+r,-d),(w-r,-d),(w,-d+r),(w,d-r),(w-r,d),(-w+r,d),(-w,d-r),(-w,-d+r)]
  for i,(x,y) in enumerate(rim):
   X,Y=rim[(i+1)%8]
   for n in range(3):
    a=bottom+(top-bottom)*n/3;b=a+(top-bottom)/3
    face([(x,y,a),(X,Y,a),(X,Y,b),(x,y,b)],c,0)
   face([(x,y,top),(X,Y,top),(0,0,top)],c,0)
 for side in (-1,1):
  box(side*.572,0,2.47,.016,1.337,.126,0x83979c,10)
  box(side*.572,0,2.34,.016,1.337,.037,0x416373,10)
  for j in (-1,1):box(side*.574,j*.656,3.5,.012,.036,5.94,0xb8b9b3,10)

def rinku():
 # Raised platform 1.51m, transom invert 6.245m. Tapered socket, two
 # flanged haunches and a folded sheet wrap around the lower column.
 if fine:
  for x in (-.194,.194):
   for y in (-.233,.233):tube((x,y,.075),(x,y,.117),.026,0x706d62,6)
  for side in (-1,1):
   for z in (1.11,1.25,3.81,4.52):
    for x in (-.12,.12):tube((x,side*.224,z),(x,side*.247,z),.024,0x777c79,6)
  return
 box(0,0,.043,.48,.56,.086,0x666864,10)
 for za,zb,w,d,c in [(.086,1.04,.225,.252,0x656e70),(1.04,1.14,.23,.26,0x8e9997),(1.14,4.646,.196,.224,0xd0d7d3)]:
  rim=[(-w+.045,-d),(w-.045,-d),(w,-d+.045),(w,d-.045),(w-.045,d),(-w+.045,d),(-w,d-.045),(-w,-d+.045)]
  for i,(x,y) in enumerate(rim):
   a,b=rim[(i+1)%8]
   face([(x,y,za),(a,b,za),(a,b,zb),(x,y,zb)],c,10)
   face([(x,y,zb),(a,b,zb),(0,0,zb)],c,10)
 box(0,0,4.683,3.77,.31,.104,0x849397,10)
 for side in (-1,1):
  for y in (-.105,.105):
   pts=[(.18,3.61),(.18,4.635),(1.85,4.635),(.64,3.94)]
   q=[(side*x,y,z) for x,z in pts]
   face(q if side*y>0 else q[::-1],0xb1bfbd,10)
  for (u,a),(v,b) in [((.17,3.61),(.64,3.94)),((.64,3.94),(1.85,4.635))]:
   face([(side*u,-.105,a),(side*v,-.105,b),(side*v,.105,b),(side*u,.105,a)][:: -side],0x8a9797,10)
  box(.2*side,0,2.37,.016,.31,.13,0x53938c,10)

def node():
 # Twin rounded shoulders outside the bottom chord. Inner clear half width 2.38 m.
 for side in [-1,1]:
  if fine:
   for j in range(-2,3):
    for z in [-.14,.14]:tube((side*.3,j*.178,z),(side*.317,j*.178,z),.031,0x692d26,6)
   continue
  for a,b,c,d in [(-.5,-.29,.5,.29),(-.31,.29,.31,.40),(-.19,.4,.19,.52)]:
   box(.28*side,(a+c)/2,(b+d)/2,.04,c-a,d-b,0xa43d32,10)
  for z in [-.272,.272]:box(.275*side,0,z,.079,1.055,.056,0x772a24,10)

def rib():
 # Same parabola and invert as the KIX station soffit, metre datum at its edge.
 for k in range(12):
  def at(j,y,d):return ((j-6)*2.9/6,y,.72*(1-((j-6)/6)**2)+d)
  if fine:
   tube(at(k,.053,-.05),at(k+1,.053,-.05),.013,0xd1d0c5,5)
   continue
  for y in (-.048,.048):
   q=[at(k,y,-.075),at(k+1,y,-.075),at(k+1,y,.005),at(k,y,.005)]
   face(q if y<0 else q[::-1],0x999f9d,10)
  face([at(k,-.048,-.075),at(k,.048,-.075),at(k+1,.048,-.075),at(k+1,-.048,-.075)],0xcacbc3,10)

 # Hangers tie the arch to the 6.80m underside, without crossing a stair opening.
 for x in (-2.73,2.73):
  if not fine:
   box(x,0,.87,.072,.086,1.56,0x8f9996,10)
   box(x,0,1.617,.33,.19,.066,0x676f70,10)
   box(x,0,.114,.29,.183,.099,0x747e81,10)
  else:
   tube((x,0,.39),(.65*x,0,1.625),.026,0xaaaeb0,6)

def lowtree():
 if fine:return
 tube((0,0,0),(.016,0,.97),.065,0x5c4933,4)
 shrub(0,0,1.27,.75,random.Random(826))

def walk():
 # Folded sheet roof, tubular eaves and paired mullions. One 3 m bay.
 for j in (-1,1):
  if fine:
   tube((-1.5,j*2.423,6.82),(1.5,j*2.423,6.82),.065,0x8d948f,8)
   continue
  box(0,j*2.198,5.91,.08,.115,1.82,0xd8d7cb,10)
  box(0,j*2.203,5.13,3,.158,.13,0x717b7c,10)
  box(0,j*2.22,6.80,3,.16,.116,0x7f8885,10)
  for k in range(6):
   box((k-2.5)*.5,j*1.19,7.201,.056,2.36,.07,0x959e9d,10)

def joint():
 # Scalloped twin gusset plates, splice angles and rows of hex fasteners.
 for side in (-1,1):
  if fine:
   for h in (-.31,-.16,-.01,.14):
    for y in (-.31,-.15,.15,.31):
     tube((side*.30,y,h),(side*.347,y,h),.039,0x516e73,6)
   continue
  profile=[(-.52,.26),(-.45,.215),(-.34,.102),(-.29,-.1),(-.264,-.58),(-.24,-.69)]
  for y in (-1,1):
   for (a,b),(p,q) in zip(profile,profile[1:]):
    A=(side*.31,y*a,b);B=(side*.31,y*p,q)
    quad=[A,B,(side*.31,0,q),(side*.31,0,b)]
    for poly in (quad,[(side*.25,y*a,b),(side*.25,y*p,q),B,A]):
     face(poly,0x77989a);face(poly[::-1],0x77989a)
  box(side*.28,0,.21,.14,1.28,.081,0x56797f)
  box(side*.28,0,-.69,.093,.51,.063,0x57747b)
 if not fine:box(0,0,-.18,.56,.51,.99,0x789698)

 # Continuous return at the top diaphragm joins the two splice angles.
 if not fine:
  for side in (-1,1):
   box(side*.314,0,-.32,.041,.51,.68,0x6a898c,10)
   box(0,side*.32,.213,.606,.086,.103,0x8ba7a5,10)

def vendor(c):
 if not fine:
  box(0,0,.94,.666,.934,1.78,c)
  for y in (-.36,.36):box(0,y,.034,.68,.09,.068,0x464953)
  box(.338,0,1.399,.022,.847,.745,0xc8d3cb)
  box(.336,.215,.78,.024,.24,.37,0x393b3e)
  box(.336,-.045,.344,.024,.69,.256,0x292d31)
  box(.353,-.045,.305,.025,.642,.146,0x545658)
  for i in range(3):
   z=1.071+.237*i
   box(.358,0,z,.057,.85,.041,0xf3f1e5)
   for j in range(9):
    y=(j-4)*.089
    box(.367,y,z+.104,.057,.059,.147,[0xcb512e,0x4275aa,0xcebe78,0x6f9964,0xe6dfd2][(j+2*i)%5])
 else:
  tube((.34,.218,.855),(.38,.218,.855),.06,0xc4c7c7,12)
  box(.38,.218,.855,.009,.063,.012,0x141417)
  for i in range(3):
   for j in range(9):
    y=(j-4)*.089;z=1.071+.237*i
    box(.398,y,z+.106,.009,.06,.06,0xebe7da)
    box(.391,y,z,.013,.054,.02,0x516883)
    box(.369,y,z+.185,.036,.039,.019,0xede0c2)
  for j in range(6):box(.339,0,.10+j*.017,.015,.78,.008,0x592e35)

# Supply a local parcel origin to the existing Hamadera dwelling modeller.
# Suppress the site apron/hedges outside the old footprint. The OSM verge,
# roads and contact shadow are already present in the receiving scene.
exec(source[source.index('def taper('):source.index('# Measurements')])
plots=[];north=[];shells=[]
house=source[source.index('def dwelling('):source.index('tram=[]')]
house=house.replace('local(x,s,a);begin(', 'local(10*(index-94));begin(')
house=house.replace("begin(int((s-6010)//70) if not outside else 'Blocks'+str(int((s-5700)//120)))","begin('Home'+str(index-100))")
house=house.replace('if station_end:', 'if False:').replace('if side==2 and not apt:continue','')
exec(house)
for fine in (False,True):
 for i,kind in enumerate(['house','villa','flat']):
  dwelling(100+i,(6118,-5,8,8,2,kind))
 for j,(key,fn,args) in enumerate([('Quay',quayColumn,[]),('Node',node,[]),('Rib',rib,[]),('Walk',walk,[]),('Low',lowtree,[]),('Tree',None,[]),('Spire',None,[]),('Bush',grove,[2]),('Office',background,[]),('Pier',pier,[]),('Joint',joint,[]),('Red',vendor,[0xb9302e]),('Blue',vendor,[0x28518a]),('Bank',kinoBank,[]),('Brick',kinoShaft,[True]),('Ashlar',kinoShaft,[False]),('Shoe',kinoSeat,[]),('Rinku',rinku,[])]):
  if fn is None:continue
  if fine and fn in (grove,background,lowtree):continue
  begin(key);local((j-8 if j<13 else j-3)*10)
  fn(*args)
 # Exact central Hamadera grove from fad65e9. Preserve the grove origin
 # spacing during AO. Near leaves are loaded only for instanced tall trees.
 plants=runpy.run_path(str(root.parent/'hamadera/grove.py'))['grove']
 plants(lambda k:begin('Tree' if k=='Tree0' else 'Spire'),lambda x:local(-30+x*10/6),face,shrub,fine)
 quay=runpy.run_path(str(root/'quay.py'))
 for k,x in [('ticket',180),('industrial',210)]:
  begin(k.title());local(x)
  quay[k](face,box,fine)
bake=source[source.index('# Ray-baked'):source.index("if not seats and",source.index("# Ray-baked"))]
# Recenter the separated prototypes after baking to prevent mutual occlusion.
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-180 if ob.name.endswith("_Ticket") else -10*round(ob.data.vertices[0].co.x/10),0,0)))
# Secondary export""")
asset='south'
exec(bake)
