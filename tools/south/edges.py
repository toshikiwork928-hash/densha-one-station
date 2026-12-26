"""blender -b -t 2 -P tools/south/edges.py (4.3.2). Same atelier as Hamadera."""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
# Execute the actual atlas, primitive and bake/export stages, replacing only
# Hamadera's site layout. __file__ stays here so the reference is untouched.
import sys
sys.argv.append("--grove")
source=source.replace("[3,9,13,15]","[3,9,11,13,15]")
exec(source[:source.index('def road(')])
exec(source[source.index('def shrub('):source.index('def dwelling(')])
for fine in (False,True):
 for n in range(2):
  begin(('Yard','Hedge')[n]);local(n*10)
  rng=random.Random(627+n)
  # Same recessed apron, masonry cells and pruning as Hamadera dwelling.
  if not fine:
   box(0,0,-.05,8,2.5,.19,0x777365,9,True)
   for i in range(4):
    for j in (-1,1):
     box(i*2-3,j*.62,.05,1.974,1.218,.044,0xbcb5a6 if not n else 0xabaa97,11,True)
   box(1.42,-.48,.12,4.96,1.06,.14,0x655e47,9)
   for x,w in [(-3.56,.82),(1.41,5.04)]:
    h=.52 if n else 1.04
    box(x,-1.1,h/2,w,.15,h,0x938d80,3,True)
    box(x,-1.1,h+.035,w+.04,.22,.07,0xb1a899)
   for x in (-3.16,-1.13):
    box(x,-1.1,.62,.26,.26,1.24,0x8a8175,3,True)
    box(x,-1.1,1.28,.30,.30,.08,0xbbb5a3)
   for i in range(7):
    shrub(-.64+i*.67,-.39,.72,.56,rng)
    if n or i in (1,5):shrub(-.64+i*.67,-.39,1.14,.48+rng.random()*.14,rng)
  else:
   box(-1.13,-1.21,1,.36,.08,.235,0x493e38)
   box(-1.13,-1.255,1.04,.29,.02,.045,0xb6b6af)
   for j in range(2 if n else 5):box(1.41,-1.181,.18+j*.195,5.03,.012,.016,0x696560)
   for i in range(12):box(-2.99+i*.148,-1.10,.57,.055,.07,.96,0x4b4c48)
   for h in (.16,.98):box(-2.15,-1.10,h,1.77,.09,.07,0x666559)
bake=source[source.index('# Ray-baked'):source.index("if not seats and",source.index("# Ray-baked"))]
# Recenter the separated prototypes after baking to prevent mutual occlusion.
bake=bake.replace('# Secondary export',"""for ob in bpy.context.scene.objects:
 ob.data.transform(__import__('mathutils').Matrix.Translation((-10*round(ob.data.vertices[0].co.x/10),0,0)))
# Secondary export""")
asset='south-edge'
exec(bake)
