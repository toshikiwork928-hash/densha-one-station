"""Open the actual Hamadera and Namba masters and compare transported geometry.

blender -b --factory-startup -t 2 --python-exit-code 1 -P tools/namba/reopen.py
The only exports are temporary. Neither editable scene is saved.
"""
import gzip, hashlib, json, struct, tempfile
from pathlib import Path
import bpy

root=Path(__file__).resolve().parent
assets=root.parents[1]/'src/world/field'
if not __debug__:raise RuntimeError('Run with Python assertions enabled')

def scene(path):
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    assert not bpy.data.libraries,path
    meshes=[ob for ob in bpy.context.scene.objects if ob.type=='MESH']
    assert meshes and len(set(ob.name for ob in meshes))==len(meshes)
    for ob in meshes:
        assert 'Occluded' in ob.data.color_attributes and ob.data.uv_layers.active.name=='Atlas',ob.name
        for mat in ob.data.materials:
            for node in mat.node_tree.nodes:
                if node.type=='TEX_IMAGE':assert node.image and node.image.packed_file,ob.name
    images={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
    count=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes)
    print('source',path.stem,len(meshes),'meshes',count,'triangles',len(images),'packed',flush=True)
    return meshes,images

def streams(raw):
    # Compare per-mesh accessors. Export order and presentation material
    # names can differ after reopening, so a whole-file hash is insufficient.
    magic,v,n,length=struct.unpack_from('<4sIII',raw)
    assert (magic,v,n)==(b'glTF',2,len(raw))
    model=json.loads(raw[20:20+length])
    assert all('matrix' not in node and 'translation' not in node for node in model['nodes'])
    data=memoryview(raw)[28+length:]
    result={}
    for m in model['meshes']:
        primitive,=m['primitives']
        attrs=primitive['attributes']
        assert set(attrs)=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
        for name,index in dict(attrs,index=primitive['indices']).items():
            a=model['accessors'][index]
            view=model['bufferViews'][a['bufferView']]
            start=view.get('byteOffset',0)+a.get('byteOffset',0)
            w={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
            size=w*{5121:1,5123:2,5125:4,5126:4}[a['componentType']]
            assert view.get('byteStride',size)==size
            end=start+a['count']*size
            assert 0<=start<end<=len(data)
            key=(m['name'],name)
            assert key not in result
            result[key]=(a['count'],a['componentType'],a.get('normalized',False),
                         hashlib.sha256(data[start:end]).digest())
    return result

_,source=scene(root.parent/'hamadera/hamadera.blend')
objects,packed=scene(root/'namba-city.blend')
for image in ('Relief','Surface'):assert packed[image]==source[image],image
assert packed['koya-oak.webp']==hashlib.sha256((assets/'koya-oak.webp').read_bytes()).hexdigest()
# Undo only the editing layout and Blender display materials. The shader
# loads its own atlas and oak mask; all geometry and vertex layers stay intact.
material=bpy.data.materials['Harbour_Atlas']
for ob in objects:
    ob.location=(0,0,0)
    ob.data.materials[0]=material
    ob.select_set(ob.name.startswith('Shell_'))
bpy.context.view_layer.update()
with tempfile.TemporaryDirectory() as tmp:
    for low in [True,False]:
        stem='namba-city-lite' if low else 'namba-city'
        file=Path(tmp)/(stem+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',export_image_format='NONE',
            use_selection=low,export_vertex_color='ACTIVE',export_yup=True,export_animations=False,
            export_lights=False,export_cameras=False)
        shipped=streams(gzip.decompress((assets/(file.name+'.gz')).read_bytes()))
        reopened=streams(file.read_bytes())
        assert shipped.keys()==reopened.keys(),shipped.keys()^reopened.keys()
        diff=[k for k in shipped if shipped[k]!=reopened[k]]
        assert not diff,(len(diff),diff[:8])
        print('matched',stem,len(shipped)//5,'meshes',len(shipped),'accessors',flush=True)
