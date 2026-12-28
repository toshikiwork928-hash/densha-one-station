"""Check distributed GLBs and their authoring manifest. No optional Python packages."""
import gzip
import json
import math
import struct
from pathlib import Path

base=Path('src/world/field')
def verify(asset,metadata,extras):
    common={'Shell_'+k for plan in metadata.values() for k in plan['pieces']}
    expected=common|{'Shell_'+k for k in extras}
    detail={key.replace('Shell_','Detail_') for key in common}
    shell={}
    for low in (False,True):
        path=base/(asset+('-lite' if low else '')+'.glb.gz')
        data=gzip.decompress(path.read_bytes())
        assert data[:4]==b'glTF' and int.from_bytes(data[8:12],'little')==len(data)
        end=20+int.from_bytes(data[12:16],'little')
        doc=json.loads(data[20:end])
        assert doc['asset']['version']=='2.0' and len(doc['materials'])==1
        material=doc['materials'][0]
        assert ('normalTexture' in material) != low and material['name']=='Harbour_Atlas'
        assert len(doc['images'])==(1 if low else 2)
        assert all('bufferView' in image and 'uri' not in image for image in doc['images'])
        assert {node['name'] for node in doc['nodes']}==(expected if low else expected | detail)
        assert not doc.get('animations') and not doc.get('cameras')
        def binary(i):
            a=doc['accessors'][i]
            view=doc['bufferViews'][a['bufferView']]
            start=end+8+view.get('byteOffset',0)+a.get('byteOffset',0)
            size={5121:1,5123:2,5125:4,5126:4}[a['componentType']]
            cols={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
            assert view.get('byteStride',cols*size)==cols*size
            return data[start:start+size*cols*a['count']]
        tri=vertices=0
        seen=set()
        for mesh in doc['meshes']:
            name=mesh['name']
            assert len(mesh['primitives'])==1 and mesh['primitives'][0].get('mode',4)==4
            p=mesh['primitives'][0]
            attr=p['attributes']
            assert {'POSITION','NORMAL','COLOR_0','TEXCOORD_0'}<=attr.keys()
            values={k:binary(i) for k,i in attr.items()}
            values['indices']=binary(p['indices'])
            vertices_xyz=list(struct.iter_unpack('<fff',values['POSITION']))
            assert all(math.isfinite(x) for v in vertices_xyz for x in v)
            code={5121:'B',5123:'H',5125:'I'}[doc['accessors'][p['indices']]['componentType']]
            for ids in struct.iter_unpack('<'+3*code,values['indices']):
                pts=tuple(sorted(vertices_xyz[i] for i in ids))
                assert len(set(pts))==3 and pts not in seen,(name,pts)
                seen.add(pts)
            assert all(0<=x<=1 for x, in struct.iter_unpack('<f',values['TEXCOORD_0']))
            assert all(.996<x*x+y*y+z*z<1.004 for x,y,z in struct.iter_unpack('<fff',values['NORMAL']))
            assert len(set(values['COLOR_0']))>1
            if name in expected:
                if low:
                    assert values==shell[name],name+' mismatched shell or baked lighting'
                else:
                    shell[name]=values
            vertices+=doc['accessors'][attr['POSITION']]['count']
            tri+=doc['accessors'][p['indices']]['count']//3
        print(dict(file=path.name,compressed=path.stat().st_size,glb=len(data),meshes=len(doc['meshes']),
                   vertices=vertices,triangles=tri,images=len(doc['images'])))
    print('Same shell positions, indices, normals, UVs and baked colours in both variants.')

if __name__=='__main__':
    verify('station-pilot',json.loads((base/'station-pilot.json').read_text()),['TakoFlashing'])
