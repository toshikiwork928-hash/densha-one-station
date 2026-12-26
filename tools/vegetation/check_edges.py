"""Compare the visible Blender exterior triangles against the reviewed kit."""
import gzip
import json
import struct
import subprocess
from collections import Counter
from pathlib import Path

BASE = 'f215cb9e9706658d1fa3c76b10cf838e96cb6a64'
removed = {'Shell_Border': 5 * 42, 'Shell_Garden': 10 * 42 + 6 * 12,
           'Shell_Yard': 9 * 42, 'Shell_Hedge': 14 * 42}

def shell(data):
    raw = gzip.decompress(data)
    size, = struct.unpack_from('<I', raw, 12)
    doc = json.loads(raw[20:20+size])

    def rows(index):
        item = doc['accessors'][index]
        view = doc['bufferViews'][item['bufferView']]
        start = 28 + size + view.get('byteOffset', 0) + item.get('byteOffset', 0)
        packing = struct.Struct('<' + {'SCALAR':'', 'VEC2':'2', 'VEC3':'3'}[item['type']] +
                                {5121:'B', 5123:'H', 5125:'I', 5126:'f'}[item['componentType']])
        return [packing.unpack_from(raw, start + i*view.get('byteStride', packing.size))
                for i in range(item['count'])]

    out = {}
    for mesh in doc['meshes']:
        prim, = mesh['primitives']
        vertices = list(zip(*(rows(prim['attributes'][k]) for k in ['POSITION','NORMAL','TEXCOORD_0']), strict=True))
        corners = iter(vertices[i] for (i,) in rows(prim['indices']))
        out[mesh['name']] = Counter(zip(corners, corners, corners, strict=True))
    return out

for variant in ['senshu-mid', 'senshu-mid-lite', 'south-edge', 'south-edge-lite']:
    file = 'src/world/field/'+variant+'.glb.gz'
    old = shell(subprocess.check_output(['git','show',BASE+':'+file]))
    new = shell(Path(file).read_bytes())
    assert old.keys() == new.keys()
    for part, triangles in new.items():
        missing = old[part] - triangles
        added = triangles - old[part]
        assert not added and missing.total() == removed.get(part,0), (part,missing.total(),added.total())
        if part in removed:
            print(variant,part,'unchanged triangles',triangles.total(),'removed',missing.total())
    print(variant,len(new),'mesh names, remaining positions/normals/UVs identical')
