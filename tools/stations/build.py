"""From the repository root: blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/stations/build.py
The local Hamadera generator owns UVs, albedo / normal atlases, BVH AO and both exports.
Blender (X, Y, Z) = (east + originX, -towards Wakayama, height above street).
"""
from pathlib import Path
root = Path(__file__).resolve().parent
source = (root.parent / 'hamadera/build.py').read_text()
exec(source[:source.index('def road(')].replace("entries='--entries' in sys.argv", 'entries=True'))
asset = 'station-pilot'
catalog = {}
for module in ('parts', 'shichido', 'takojizo'):
    path = root / (module + '.py')
    exec(compile(path.read_text(), str(path), 'exec'))
for fine in (False, True):
    for station, origin, rise, generator in (
            ('七道', 0, 9, shichido), ('蛸地蔵', 48, 0, takojizo)):
        kit = catalog.setdefault(station, dict(originX=origin, ground=-rise, slab=1.51,
                                  pieces=[], obstacles=[], signs=[], floorCuts=[], deckCuts=[]))
        level = rise + kit['slab']
        local(origin)
        generator()
for k in list(data):
    if not data[k][1]:
        del data[k]
# The removable strip uses its own authoring slot, clear of both AO receivers.
fine=False
local(80)
begin('TakoFlashing')
box(0,0,0,.66,1,.104,tin,5)
exec(source[source.index('# Ray-baked'):source.index('if not seats and not ishizu and not shore')])
for suffix in ('.glb', '-lite.glb'):
    (root / (asset + suffix)).unlink()
(out / (asset + '.json')).write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
