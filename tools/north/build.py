"""Editable north line details, metres. Z up, -Y forward in Three local frame."""
import bpy, json
from pathlib import Path
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
def box(group,name,x,y,z,w,d,h,colour,fine=False,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    ob=bpy.context.object
    ob.name=group+'_'+name
    ob['near']=fine
    ob.scale=(w,d,h)
    ob.rotation_euler.y=-angle
    key=f'{colour:06x}'
    mat=bpy.data.materials.get(key) or bpy.data.materials.new(key)
    mat.diffuse_color=[((colour>>i&255)/255)**2.2 for i in (16,8,0)]+[1]
    ob.data.materials.append(mat)
# Shichido: a V-shaped pair of flanged rafters over the centre post.
for side in (-1,1):
    for dz,h,d in [(-.15,.032,.18),(-.05,.17,.066),(.04,.03,.18)]:
        box('rib','steel',1.28*side,0,.08+dz,2.62,d,h,0xafa994,False,side*.2085)
    box('rib','plate',side*.19,0,-.21,.16,.24,.32,0x827c6c,True)
    for y in (-.13,.13):
        box('rib','bolt',side*.19,y,-.22,.065,.045,.065,0x635e56,True)
# Rooftop service units on larger blocks. Dark pad and louvres remain in low quality.
box('plant','pad',0,0,.055,3,1.85,.11,0x666562)
box('plant','plinth',0,0,.21,2.7,1.55,.2,0x99958a)
for x in (-.68,.68):
    box('plant','casing',x,0,.87,1.29,1.32,1.12,0xd5d2c7)
    box('plant','extract',x,0,1.45,1.05,1.05,.04,0x535956)
    for y in (-.67,.67):
        box('plant','intake',x,y,.88,1.09,.025,.83,0x747d7b)
        for z in (.66,.9,1.14):
            box('plant','slat',x,y*1.035,z,1.1,.028,.054,0xb5b7b0,True)
    for dx in (-.28,0,.28):
        box('plant','grille',x+dx,0,1.48,.039,1.05,.02,0x9c9e9a,True)
bpy.ops.wm.save_as_mainfile(filepath=str(here/'north.blend'),compress=True)
groups={}
for ob in bpy.context.scene.objects:
    x,y,z=ob.location
    w,d,h=ob.scale
    groups.setdefault(ob.name.split('_')[0],[]).append([round(v,5) for v in (x,z,-y,w,h,d,-ob.rotation_euler.y,int(ob.active_material.name,16),int(ob['near']))])
(here/'../../src/world/north/parts.json').write_text(json.dumps(groups,separators=(',',':'))+'\n')
