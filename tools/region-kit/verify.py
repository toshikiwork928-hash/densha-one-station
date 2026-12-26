"""Inspect the material slots and verify both graphics tiers use identical color."""
from pathlib import Path
from struct import unpack_from
import json,sys

root=Path(__file__).resolve().parent
names={'Paving','Courtyard','GrassSoil','Riprap','MarineConcrete','Woodland'}


def inspect(tier):
    raw=(root/(tier+'.glb')).read_bytes()
    assert raw[:4]==b'glTF'
    length=unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+length])
    assert {x['name'] for x in doc['nodes']}==names
    assert {x['name'] for x in doc['materials']}==names
    assert len(doc['images'])==(12 if tier=='full' else 6)
    def image(slot):
        entry=doc['images'][doc['textures'][slot['index']]['source']]
        v=doc['bufferViews'][entry['bufferView']]
        start=28+length+v.get('byteOffset',0)
        bitmap=raw[start:start+v['byteLength']]
        assert bitmap[:8]==b'\x89PNG\r\n\x1a\n' and unpack_from('>II',bitmap,16)==(256,256)
        return bitmap
    results={}
    for m in doc['materials']:
        assert ('normalTexture' in m)==(tier=='full')
        results[m['name']]=image(m['pbrMetallicRoughness']['baseColorTexture'])
        if tier=='full':assert image(m['normalTexture'])!=results[m['name']]
    for item in doc['meshes']:
        assert 'TEXCOORD_0' in item['primitives'][0]['attributes']
    assert len(set(results.values()))==6
    print(tier,len(raw),len(doc['images']),'images')
    return results


pixels=inspect('full')
assert pixels==inspect('lite')
if len(sys.argv)>1:
    dest=Path(sys.argv[1])
    dest.mkdir(exist_ok=True,parents=True)
    for name,bitmap in pixels.items():
        (dest/(name+'.png')).write_bytes(bitmap)
print('Six unique base colors, full and lite match exactly')
