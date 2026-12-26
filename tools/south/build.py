"""Blender metres, X = out from web, Y = along girder, Z = up."""
import bpy, json
from pathlib import Path
root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
def plate(name, x, z, width, height, depth, rgb, fine=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, z))
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = width, depth, height
    ob['sRGB'] = rgb
    ob['fine'] = fine
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [((rgb >> bit & 255)/255)**2.2 for bit in (16,8,0)] + [1]
    ob.data.materials.append(mat)
plate('stiffener', .094, 0, .2, 2.68, .085, 0x829597)
plate('return', .196, 0, .042, 2.66, .18, 0x98aaaa)
for side in (-1, 1):
    plate('gusset', .068, side*1.17, .14, .34, .36, 0x677d82)
    plate('foot', .113, side*1.36, .25, .075, .42, 0x506369)
    for k in range(3):
        plate('rivet', .23, side*(.86+k*.16), .046,.06,.058,0x475a5f,True)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/south/web.blend'),compress=True)
parts = [[round(o.location.x,4),round(o.location.z,4),*[round(v,4) for v in o.dimensions],o['sRGB'],int(o['fine'])] for o in bpy.context.scene.objects]
(root/'src/world/south-web.json').write_text(json.dumps(parts, separators=(',',':'))+'\n')
