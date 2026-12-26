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

def seats(c):
 # Moulded lip, waterfall nose, shallow pan and lumbar curve.
 for y in (-.81,-.27,.27,.81):
  if fine:
   for side in (-1,1):
    tube((-.14,y+side*.17,.365),(.17,y+side*.17,.405),.018,0x606974)
   continue
  profile=[(.201,.385,.20),(.228,.412,.225),(.217,.452,.239),(.171,.462,.247),
    (.012,.437,.248),(-.104,.439,.248),(-.151,.462,.247),(-.175,.515,.246),
    (-.165,.607,.244),(-.195,.736,.239),(-.221,.825,.228),(-.222,.865,.209),(-.221,.883,.16)]
  for layer in (0,1):
   rows=[]
   for i,(x,z,w) in enumerate(profile):
    nx,_,nz=Vector((profile[min(i+1,12)][1]-profile[max(0,i-1)][1],0,
       profile[max(0,i-1)][0]-profile[min(i+1,12)][0])).normalized()
    rows.append([(x+nx*(t*t*.026-layer*.024),y+w*t,z+nz*(t*t*.026-layer*.024)) for t in (-1,-.68,0,.68,1)])
   for a,b in zip(rows,rows[1:]):
    for j in range(4):face([a[j],a[j+1],b[j+1],b[j]][::1-2*layer],c)
   if not layer:top=rows
  for i,d in [(0,1),(-1,-1)]:
   for j in range(len(rows)-1):face([top[j][i],top[j+1][i],rows[j+1][i],rows[j][i]][::d],c)
   for j in range(4):face([top[i][j+1],top[i][j],rows[i][j],rows[i][j+1]][::d],c)
  box(0,y,.397,.21,.29,.042,0x656e75)
 if not fine: tube((0,-1.01,.346),(0,1.01,.346),.058,0x48515b)
 for y in (-.79,.79):
  if not fine:
   box(0,y,.015,.4,.105,.03,0x49505a)
   for s in (-1,1):tube((s*.133,y,.029),(s*.015,y,.339),.036,0x81888c)
  else:
   for s in (-1,1):tube((s*.169,y,.03),(s*.169,y,.05),.014,0xb5bfc2,6)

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
 for j,(key,fn,args) in enumerate([('Seat',seats,[0x397fb3]),('Apricot',seats,[0xdf834f]),('Sand',seats,[0xc5bfad]),('Joint',joint,[]),('Red',vendor,[0xb9302e]),('Blue',vendor,[0x28518a])]):
  begin(key);local(j*10)
  fn(*args)
bake=source[source.index('# Ray-baked'):source.index("(out/'tram.json')")]
# Recenter the separated prototypes after baking to prevent mutual occlusion.
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-10*round(ob.data.vertices[0].co.x/10),0,0)))
# Secondary export""")
exec(bake.replace('hamadera','south'))
