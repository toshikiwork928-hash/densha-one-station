"""From the repository root, Blender 4.3.2 -b -t 3 -P tools/osaka-south/build.py.

Re-use the actual Hamadera UVs, BVH occlusion and two transport passes, with
the Namba staging, beams and polygon work. Local X is frontage, +Y looks out.
"""
from pathlib import Path
here=Path(__file__).resolve().parent
hamadera=here.parent/'hamadera/build.py'
namba=here.parent/'namba/build.py'
source=hamadera.read_text()
terminal=namba.read_text()
exec(compile(source[:source.index('def road(')],str(hamadera),'exec'))
exec(compile(source[source.index('def taper('):source.index('# Measurements from FY')],str(hamadera),'exec'))
from mathutils.geometry import tessellate_polygon
from mathutils import Matrix

asset='osaka-south'
stages={}
shared=terminal[terminal.index('def part('):terminal.index('def foliage(')]
exec(compile(shared.replace("'NM_'","'OS_'").replace('*480','*80'),str(namba),'exec'))
for script in ['houses','flats','park']:
    path=here/(script+'.py')
    exec(compile(path.read_text(),str(path),'exec'))
for fine in [False,True]:
    neighbourhood()
    apartments()
    small_park()

data={k:v for k,v in data.items() if v[0]}
assert all(len(q) in (3,4) for v,f,d in data.values() for q in f)
tail=source[source.index('# Ray-baked'):source.index('if not seats',source.index('# Commit only'))]
tail=tail.replace('print(k,len(f),flush=True)',"""n=stages[k.split('_',1)[1]]
 me.transform(Matrix.Translation((-(n%6)*80,-(n//6)*80,0)))
 print(k,len(f),flush=True)""").replace("export_format='GLB',","export_format='GLB',export_image_format='NONE',")
tail=tail.replace("bpy.ops.wm.save_as_mainfile(filepath=str(root/(asset+'.blend')),compress=True)","")
exec(compile(tail,str(hamadera),'exec'))
for ob in bpy.context.scene.objects:
    n=stages[ob.name.split('_',1)[1]]
    ob.location=((n%6)*48,(n//6)*48,0)
    ob['layer']='close' if ob.name.startswith('Detail_') else 'both'
    ob['front']='+Y'
vc=tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Occluded'
mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
tree.links.new(bs.inputs['Base Color'].links[0].from_socket,mix.inputs[1])
tree.links.new(vc.outputs[0],mix.inputs[2]);tree.links.new(mix.outputs[0],bs.inputs['Base Color'])
bpy.ops.wm.save_as_mainfile(filepath=str(here/(asset+'.blend')),compress=True)
for name in (asset+'.glb',asset+'-lite.glb'):
    assert gzip.decompress((out/(name+'.gz')).read_bytes())==(here/name).read_bytes()
    (here/name).unlink()
