"""Use Blender 4.3.2. Run 'blender -b -t 3 -P tools/namba/build.py' at repository root.

Reuse the Hamadera atlas, independent diffuse BVH bake, exact vertex packing
and two glTF passes. Blender X is right, Y follows increasing chainage.
"""
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'hamadera/build.py').read_text()
exec(source[:source.index('def road(')])
from mathutils.geometry import tessellate_polygon
asset='namba-city'
stages={}
roots={}
def part(name):
    global stage,randomizer
    name='NM_'+name
    # Isolate parts for the AO pass, but keep each close LOD with its parent.
    stage=stages.setdefault(name,len(stages))
    local((stage%6)*480,6118+(stage//6)*480)
    begin(name)
    randomizer=random.Random(7829+stage)

def beam(a,b,w,d,c,i=10):
    global P
    p,q=Vector(a),Vector(b)
    prev=P
    ctr=(p+q)/2
    rot=(q-p).to_track_quat('Z','Y').to_matrix()
    P=lambda x,y,z:prev(*(ctr+rot@Vector((x,y,z))))
    box(0,0,0,w,d,(q-p).length,c,i)
    P=prev

def outline(ring):
    return sum(a*d-b*c for (a,b),(c,d) in zip(ring,ring[1:]+ring[:1]))
def cap(ring,z,c,i=15,flip=False):
    if (outline(ring)<0)!=flip:ring=ring[::-1]
    poly=[Vector((x,y,z)) for x,y in ring]
    if len(ring)==4:face(poly,c,i)
    else:
        for tri in tessellate_polygon([poly]):face([poly[j] for j in tri],c,i)
def solid(ring,a,b,c,i=15,top=None,base=False):
    pts=ring if outline(ring)>0 else ring[::-1]
    if not base:cap(pts,a,c,15,True)
    if top is not False:cap(pts,b,top or c,15)
    for p,q in zip(pts,pts[1:]+pts[:1]):
        face([(*p,a),(*q,a),(*q,b),(*p,b)],c,i)
def ellipse(x,y,a,b,n=24):
    return [(x+cos(pi*2*j/n)*a,y+sin(pi*2*j/n)*b) for j in range(n)]
def turned(x,y,rings,n=12):
    a=None
    for z,rx,ry,c,i in rings:
        b=[(*q,z) for q in ellipse(x,y,rx,ry,n)]
        if a is not None:
            for j in range(n):face([a[j-1],a[j],b[j],b[j-1]],c,i)
        a=b
def ribbon(a,b,z,c,i=15):
    for k in range(1,len(a)):cap([a[k-1],b[k-1],b[k],a[k]],z,c,i)
def wall(pts,z,h,c,i=15,rev=False):
    if rev:pts=pts[::-1]
    for p,q in zip(pts,pts[1:]):face([(*p,z),(*q,z),(*q,h),(*p,h)],c,i)
def lerp(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def foliage(name,x,y,z,h,r,kind='Tree'):
    if not fine:roots.setdefault(name,[]).append([*(round(t,2) for t in (x,y,z,h,r)),kind])
for script in ['places','terminal','parks','shin','interchange','civil','arrival','motor','grounds','emi',
               'promenade','south','shikitsu','streets','lantern','hall','hotel','blocks',
               'skyline','ebisu','arena','roofplant','garden','hiroba','approach','hanazono',
               'inns','southwest','sankaku','east','ebisunishi','honmachi','shinsteel',
               'nipponbashi','cinema','plaza','wings','city']:
    exec(compile((root/(script+'.py')).read_text(),script+'.py','exec'))
for fine in [False,True]:
    terminal()
    parks()
    shin()
    interchange()
    spans()
    accessDeck();gardenCrown();greens()
    yardEquipment();mallExterior()
    southBlocks()
    shikitsu()
    ringSteel()
    ebisuShelter()
    display();arcade()
    hotel();forecourt()
    hall()
    junction()
    blockKit()
    skyline()
    ebisuExterior()
    arena()
    plantRoof()
    hiroba()
    approach()
    standardCorner()
    avenue()
    eastInns()
    airinApron()
    southCourt()
    westSquare()
    sankaku()
    colourWall()
    hanazonoWest()
    eastRow()
    ebisunishi()
    lineSideRow()
    redApartment()
    avenueGirder()
    trackRetainer()
    nipponbashi()
    # Stage numbers also seed material and plant variations. Append new
    # parts to leave previously surveyed buildings and trees unchanged.
    part('Brace');brace()
    hood()
    pipeway()
    southCinema()
    seikaCorner()
    kabukiHotel()
    nansanWalk()
    westAddition()
    nansanShops()
    arcadeWalk()
    rakuzaLots()
    cityPassage()
    cityFront()
    nambanakaEast()

matchPlanters()
data={k:v for k,v in data.items() if v[0]}
tail=source[source.index('# Ray-baked'):source.index('if not seats',source.index('# Commit only'))]
# north-city uses this same full atlas. Bind the existing texture at runtime;
# skip the duplicate PNGs in transport, retaining UVs and the editable master.
tail=tail.replace('print(k,len(f),flush=True)',"""n=stages[k.split('_',1)[1]]
 if k.endswith('_NM_Crown'):
  # Match the UV convention in tools/koya/build.py. The mask, not
  # other branches, determines the opacity of a leaf spray.
  for poly in me.polygons:
   for loop,(u,v) in zip(poly.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
    me.uv_layers.active.data[loop].uv=(.002+.996*u,.002+.996*v)
    tint=.58+.32*v+.05*(poly.index%3)
    me.color_attributes['Occluded'].data[loop].color=(tint*.697,tint,tint*.876,1)
 me.transform(Matrix.Translation((-(n%6)*480,-(n//6)*480,0)))
 print(k,len(f),flush=True)""").replace("export_format='GLB',","export_format='GLB',export_image_format='NONE',")
tail=tail.replace("bpy.ops.wm.save_as_mainfile(filepath=str(root/(asset+'.blend')),compress=True)","")
from mathutils import Matrix
exec(tail)
if roots:(out/'namba-garden.json').write_text(json.dumps(roots,separators=(',',':'))+'\n')
(out/'namba-shops.json').write_text(json.dumps(shopBounds,separators=(',',':'))+'\n')
# Spread out the modules for editing in Blender. The scene previews the
# atlas multiplied by the same Occluded vertex colours used by Three.
for ob in bpy.context.scene.objects:
    n=stages[ob.name.split('_',1)[1]]
    ob.location=((n%6)*480,(n//6)*480,0)
    if ob.name.endswith('_NM_Crown'):
        foliageMaterial=bpy.data.materials.get('Rooftop oak')
        if not foliageMaterial:
            foliageMaterial=bpy.data.materials.new('Rooftop oak')
            foliageMaterial.use_nodes=True
            nt=foliageMaterial.node_tree
            leaf=nt.nodes.new('ShaderNodeTexImage')
            leaf.image=bpy.data.images.load(str(out/'koya-oak.webp'))
            leaf.image.pack()
            node=nt.nodes.get('Principled BSDF')
            nt.links.new(leaf.outputs['Color'],node.inputs['Base Color'])
            nt.links.new(leaf.outputs['Alpha'],node.inputs['Alpha'])
        ob.data.materials[0]=foliageMaterial
vc=tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Occluded'
mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
tree.links.new(bs.inputs['Base Color'].links[0].from_socket,mix.inputs[1])
tree.links.new(vc.outputs[0],mix.inputs[2]);tree.links.new(mix.outputs[0],bs.inputs['Base Color'])
bpy.ops.wm.save_as_mainfile(filepath=str(root/(asset+'.blend')),compress=True)
