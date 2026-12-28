"""Blender 4.3.2. From the repository root
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/ground/build.py
Two independent packed scenes, four transport files and one local-space manifest.
"""
from pathlib import Path
here = Path(__file__).resolve().parent
source = (here.parents[1] / 'hamadera/build.py').read_text()
catalog, contacts = {}, {}
for filename, stations in (
    ('station-senshu', [('忠岡', 0, 'tadaoka'), ('和泉大宮', 52, 'izumiomiya')]),
    ('station-kyoshi', [('孝子', 0, 'kyoshi')]),
):
    # Keep the packed atlas, bake and export options identical to the pilot.
    exec(source[:source.index('def road(')].replace("entries='--entries' in sys.argv", 'entries=True'))
    root = here.parent
    asset = filename
    level = 1.51
    for path in (root / 'parts.py', here / 'common.py', here / 'tadaoka.py',
                 here / 'izumiomiya.py', here / 'kyoshi.py'):
        exec(compile(path.read_text(), str(path), 'exec'))
    for fine in (False, True):
        for station, origin, generator in stations:
            kit = catalog.setdefault(station, dict(originX=origin, ground=0, slab=level,
                                      pieces=[], obstacles=[], signs=[], strips=[], furniture=[], courts=[], bays=[], boards=[]))
            points = contacts.setdefault(station, dict(earth=[], feet=[], hangers=[]))
            local(origin)
            globals()[generator]()
    for k in list(data):
        if not data[k][1]:
            del data[k]
    exec(source[source.index('# Ray-baked'):source.index('if not seats and not ishizu and not shore')])
    for suffix in ('.glb', '-lite.glb'):
        (root / (asset + suffix)).unlink()

def short(data):
    if isinstance(data, list):return [short(v) for v in data]
    if isinstance(data, dict):return {k:short(v) for k,v in data.items()}
    return round(data,6) if isinstance(data,float) else data

for path, collection in ((out / 'ground-stations.json', catalog), (here / 'contacts.json', contacts)):
    path.write_text(json.dumps(short(collection),ensure_ascii=False,separators=(',',':')).replace(
        '],[', '],\n[').replace('},"','},\n"')+'\n')
