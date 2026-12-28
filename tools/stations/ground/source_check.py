"""Open both editable Blender originals without running embedded scripts.
Compare packed textures and every exported corner with the editable source.
"""
import gzip
import json
import struct
from pathlib import Path
import bpy
from mathutils import Matrix

def verify_buffers(data,end,doc,source):
    def accessor(i,width,formats):
        attr=doc['accessors'][i]
        view=doc['bufferViews'][attr['bufferView']]
        fmt='<'+width*formats[attr['componentType']]
        step=struct.calcsize(fmt)
        assert view.get('byteStride',step)==step
        offset=end+8+view.get('byteOffset',0)+attr.get('byteOffset',0)
        return struct.iter_unpack(fmt,data[offset:offset+step*attr['count']])

    # Exported meshes are in world coordinates. The station loader uses
    # identity nodes with Blender Z-up converted to glTF Y-up. Comparing
    # counts alone would miss a moved post, reversed face or misplaced UV.
    corners=0
    max_uv=max_ink=max_normal=0.
    for node in doc['nodes']:
        mesh=doc['meshes'][node['mesh']]
        assert set(node)=={'name','mesh'} and mesh['name']==node['name']
        name=node['name']
        obj=source[name]
        assert obj.matrix_world==Matrix.Identity(4)
        m=obj.data
        ink=m.color_attributes.active_color
        assert ink.domain=='CORNER'
        uv=m.uv_layers.active.data
        prim,=mesh['primitives']
        attr=prim['attributes']
        pos=list(accessor(attr['POSITION'],3,{5126:'f'}))
        normal=list(accessor(attr['NORMAL'],3,{5126:'f'}))
        tx=list(accessor(attr['TEXCOORD_0'],2,{5126:'f'}))
        col=list(accessor(attr['COLOR_0'],4,{5123:'H'}))
        assert len(pos)==len(normal)==len(tx)==len(col)
        assert doc['accessors'][attr['COLOR_0']]['normalized']
        indices=accessor(prim['indices'],1,{5123:'H',5125:'I'})
        loops=(i for face in m.loop_triangles for i in face.loops)
        for i,(k,) in zip(loops,indices,strict=True):
            loop=m.loops[i]
            x,y,z=m.vertices[loop.vertex_index].co
            assert pos[k]==(x,z,-y),(name,i,k,pos[k],(x,z,-y))
            s,t=uv[i].uv
            a,b,c=loop.normal
            max_uv=max(max_uv,abs(tx[k][0]-s),abs(tx[k][1]+t-1))
            max_ink=max(max_ink,*(abs(v/65535-w) for v,w in zip(col[k],ink.data[i].color)))
            max_normal=max(max_normal,abs(normal[k][0]-a),abs(normal[k][1]-c),abs(normal[k][2]+b))
            corners+=1
    # Float UVs are flipped in V, colours quantised to unsigned shorts,
    # and split normals rounded when the packed file is reopened.
    assert max_uv<1e-7 and max_ink<=1/65535 and max_normal<1e-4, (max_uv,max_ink,max_normal)
    return dict(corners=corners,maxUV=max_uv,maxInk=max_ink,maxNormal=max_normal)

root=Path(__file__).resolve().parents[1]
field=root.parents[1]/'src/world/field'
for stem in ('station-senshu','station-kyoshi'):
    source=root/(stem+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
    parts={o.name:o for o in bpy.data.objects if o.type=='MESH'}
    pictures=[img for img in bpy.data.images if img.source=='FILE' and img.users]
    assert len(pictures)==2 and all(img.packed_file and img.packed_file.size for img in pictures)
    assert not bpy.data.libraries
    counts={}
    for name,o in parts.items():
        m=o.data
        assert name.startswith(('Shell_','Detail_')) and len(m.uv_layers) and len(m.color_attributes),name
        assert o.matrix_world.to_3x3().determinant()>0
        m.calc_loop_triangles()
        counts[name]=len(m.loop_triangles)
    for suffix in ('','-lite'):
        data=gzip.decompress((field/(stem+suffix+'.glb.gz')).read_bytes())
        end=20+int.from_bytes(data[12:16],'little')
        doc=json.loads(data[20:end])
        delivered={mesh['name']:sum(doc['accessors'][p['indices']]['count']//3 for p in mesh['primitives'])
                   for mesh in doc['meshes']}
        intended={k:v for k,v in counts.items() if not suffix or k.startswith('Shell_')}
        assert intended==delivered, (set(intended.items())^set(delivered.items()))
        values=verify_buffers(data,end,doc,parts)
        assert values['corners']==sum(intended.values())*3
        print(json.dumps(dict(source=source.name,fileVersion=bpy.data.version,blender=bpy.app.version,packed=[img.name for img in pictures],
                             output=stem+suffix,meshes=len(intended),triangles=sum(intended.values()),**values)),flush=True)
