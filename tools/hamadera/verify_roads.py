"""Probe GLB faces above game-generated streets, not unadjusted source roads.

Run npm run verify:road-scene -- --field-probes shiokaze shiokaze-up first.
This is a sampled test, not a continuous solid intersection test. It does
not infer paths through missing pavement or catch walls between probes.
"""
from collections import defaultdict
from pathlib import Path
from struct import unpack_from, iter_unpack, calcsize
from math import floor
import json
import gzip
import sys


def primitives(path):
    blob = gzip.decompress(path.read_bytes())
    length = unpack_from('<I', blob, 12)[0]
    doc = json.loads(blob[20:20 + length])

    def read(key, fmt=None):
        a = doc['accessors'][key]
        v = doc['bufferViews'][a['bufferView']]
        offset = 28 + length + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        fmt = '<' + (fmt or {5123: 'H', 5125: 'I'}[a['componentType']])
        size = calcsize(fmt)
        assert v.get('byteStride', size) == size and 'sparse' not in a
        return list(iter_unpack(fmt, blob[offset:offset + a['count'] * size]))

    # These two particular exports are untransformed triangle meshes.
    for node in doc['nodes']:
        assert not any(k in node for k in ('matrix', 'rotation', 'scale', 'translation'))
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            assert p.get('mode', 4) == 4
            pts = read(p['attributes']['POSITION'], 'fff')
            ids = [k[0] for k in read(p['indices'])]
            for i in range(0, len(ids), 3):
                yield mesh['name'], pts[ids[i]], pts[ids[i+1]], pts[ids[i+2]]


def cells(a, b, c):
    return range(floor(min(a, b, c)/2), floor(max(a, b, c)/2) + 1)


def check(path, grid):
    hits = defaultdict(set)
    for label, a, b, c in primitives(path):
        ax, ay, az = a
        bx, by, bz = b
        cx, cy, cz = c
        determinant = (bz-cz)*(ax-cx) + (cx-bx)*(az-cz)
        if abs(determinant) < 1e-8:
            continue
        for ix in cells(ax, bx, cx):
            for iz in cells(az, bz, cz):
                for route, x, y, z in grid.get((ix, iz), ()):
                    u = ((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/determinant
                    if not 0 <= u <= 1:
                        continue
                    v = ((cz-az)*(x-cx)+(ax-cx)*(z-cz))/determinant
                    if v >= 0 and u+v <= 1 and .23 <= u*ay+v*by+(1-u-v)*cy-y <= 3:
                        hits[(route, label)].add((round(6118-z, 2), round(x, 2)))
    for key, points in hits.items():
        print(key, len(points), 'first s, offset (m)', min(points))
    assert not hits, path
    print(path.name, 'no sampled intersections')


grid = defaultdict(list)
for route in sys.argv[1:] or ['shiokaze', 'shiokaze-up']:
    report = json.loads(Path('node_modules/.cache', route + '-field.json').read_text())
    samples = report['samples']
    assert samples
    print(route, len(samples), 'probes. Separate procedural street diagnostics:',
          len(report['holes']), 'holes,', len(report['blocks']), 'blocks')
    for x, y, z in samples:
        grid[floor(x/2), floor(z/2)].append((route, x, y, z))
for suffix in ['', '-lite']:
    check(Path('src/world/field', 'hamadera' + suffix + '.glb.gz'), grid)
