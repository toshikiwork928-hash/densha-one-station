"""Geometric support audit of the exported triangles, using Blender's own BVH.

blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/ground/connectivity.py

A connected component must touch grade or an existing slab. The moving roof strips
are authored in a separate slot and have their own runtime coverage test.
"""
import gzip
import json
import struct
from pathlib import Path
from mathutils.bvhtree import BVHTree

base=Path(__file__).resolve().parents[3]/'src/world/field'
plans=json.loads((base/'ground-stations.json').read_text())

def audit(station,low):
    stem='station-kyoshi' if station=='孝子' else 'station-senshu'
    data=gzip.decompress((base/(stem+('-lite' if low else '')+'.glb.gz')).read_bytes())
    end=20+int.from_bytes(data[12:16],'little')
    doc=json.loads(data[20:end])
    plan=plans[station]
    half=72.5 if station=='孝子' else 110
    def unpack(i,n):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        pos=end+8+v.get('byteOffset',0)+a.get('byteOffset',0)
        code={5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
        fmt='<'+n*code
        assert 'byteStride' not in v or v['byteStride']==struct.calcsize(fmt)
        return struct.iter_unpack(fmt,data[pos:pos+struct.calcsize(fmt)*a['count']//(n if n==3 and a['type']=='SCALAR' else 1)])
    vertices,faces,parts=[],[],[]
    for obj in doc['meshes']:
        name=obj['name']
        if name.split('_',1)[-1] not in plan['pieces']:continue
        p=obj['primitives'][0]
        num=len(vertices)
        vertices.extend((x-plan['originX'],y,z) for x,y,z in unpack(p['attributes']['POSITION'],3))
        for a,b,c in unpack(p['indices'],3):
            faces.append((a+num,b+num,c+num))
            parts.append(name)
    assert len(faces)>10000
    parent=list(range(len(faces)))
    def root(k):
        while parent[k]!=k:
            parent[k]=parent[parent[k]]
            k=parent[k]
        return k
    def connect(i,j):
        a,b=root(i),root(j)
        if a!=b:parent[max(a,b)]=min(a,b)
    shared={}
    for i,face in enumerate(faces):
        for k in face:
            v=vertices[k]
            connect(i,shared.setdefault(v,i))
    # Intersections include the inset ends of brackets and posts. Avoid relying
    # on object bounds, names, colours or the intended support-point manifest.
    tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True,epsilon=.0001)
    for i,j in tree.overlap(tree):
        if i<j:connect(i,j)
    groups={}
    for i,f in enumerate(faces):
        groups.setdefault(root(i),[]).append(i)
    islands=[]
    for ids in groups.values():
        if any(y<-.0199 or (3.539<=abs(x)<=8.601 and abs(z)<=half+.001 and abs(y-1.51)<.0005)
               for i in ids for x,y,z in (vertices[k] for k in faces[i])):continue
        coords=list(zip(*(vertices[k] for i in ids for k in faces[i])))
        bounds=[(round(min(v),4),round(max(v),4)) for v in coords]
        islands.append([len(ids),parts[ids[0]],bounds])
    return dict(station=station,low=low,triangles=len(faces),components=len(groups),loose=len(islands),items=islands)
problems=0
for key in plans:
    for quality in (False,True):
        result=audit(key,quality)
        problems+=result['loose']
        print(json.dumps(result,ensure_ascii=False),flush=True)
assert problems==0, str(problems)+' unattached components'
