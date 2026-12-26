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
 tube((0,0,0),(.025,0,1.36),.058,0x634e3d,6)
 for j in range(7):
  a=j*2.4+kind;z=.98+j*.143
  d=(.42-.032*j)*(.75 if kind else 1)
  x,y=d*cos(a),d*sin(a)
  tube((0,0,z-.42),(x,y,z),.022,0x64543e,4)
  shrub(x,y,z,(.355-.014*j)*(.81 if kind else 1),rng)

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
 for j,(key,fn,args) in enumerate([('Quay',quayColumn,[]),('Node',node,[]),('Rib',rib,[]),('Walk',walk,[]),('Low',lowtree,[]),('Tree',grove,[0]),('Spire',grove,[1]),('Bush',grove,[2]),('Office',background,[]),('Pier',pier,[]),('Joint',joint,[]),('Red',vendor,[0xb9302e]),('Blue',vendor,[0x28518a])]):
  if fine and fn in (grove,background,lowtree):continue
  begin(key);local((j-8)*10)
  fn(*args)
bake=source[source.index('# Ray-baked'):source.index("if not seats:",source.index("# Ray-baked"))]
# Recenter the separated prototypes after baking to prevent mutual occlusion.
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-10*round(ob.data.vertices[0].co.x/10),0,0)))
# Secondary export""")
asset='south'
exec(bake)
