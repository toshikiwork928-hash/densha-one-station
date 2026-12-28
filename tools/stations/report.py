"""Check paired observations and emit compact JSON. See the station-architecture skill."""
import argparse
import json
from hashlib import sha256
from pathlib import Path


def read(path):
    return json.loads(path.read_text())


def stat(path):
    content = Path(path).read_bytes()
    return dict(bytes=len(content), sha256=sha256(content).hexdigest())


def rows(path):
    return [json.loads(line) for line in path.read_text().splitlines() if line.startswith('{')]


def geometry(folder):
    log = rows(folder / 'check.log')
    assert log[-1] == dict(verified=14, qualities=2, failedAssetFallback=True)
    assert log[-2]['missing'] and not log[-2]['result']
    data = {}
    for entry in log[:-2]:
        assert not entry['missing']
        records = entry['result']
        result = data.setdefault(entry['id'], {})
        same = dict(stations=[r['name'] for r in records], directions=[r['sign'] for r in records],
                    walkLanes=[r['lanes'] for r in records], mastCount=[r['posts'] for r in records])
        if '蛸地蔵' in same['stations']:
            same['roofSheets'] = next(r['roofSheets'] for r in records if r['name'] == '蛸地蔵')
        if entry['boarding']:
            assert all(r['moving'] and r['doors'] == 16 for r in entry['boarding'])
            same.update(doorChecks=entry['boarding'], accessProbes={r['name']: r['access'] for r in records})
        counts = {r['name']: r['tris'] for r in records}
        if entry['low']:
            assert all(result[key] == value for key, value in same.items())
            assert all(result['triangles'][key] > n for key, n in counts.items())
            result['liteTriangles'] = counts
        else:
            assert not result
            result.update(same, triangles=counts)
    assert len(data) == 14 and all('liteTriangles' in g for g in data.values())
    return data


def sites(folder):
    data = []
    for quality, name in [('mid', 'sites'), ('low', 'sites-low')]:
        logs = rows(folder / (name + '.log'))
        assert sorted(r['id'] for r in logs) == ['izumisano', 'izumisano-up', 'namba', 'namba-up']
        for row in logs:
            assert row.pop('sample') == [] and not row['hits'] and row['checked'] > 0
            data.append(dict(quality=quality, **row))
    return data


def menu(folder, key):
    case = read(folder / 'menu' / key / 'checks.json')
    assert case['passed'] and not case['errors'] and case['case'] == key
    events = case['events']
    assert len(events) == 10 and all(v['overflow'] <= 0 for v in events.values())
    first = events['s-open']
    assert first['service'] == 'local' and first['kind'] == 'commuter-new' and first['cars'] == 4
    low = key.startswith(('lite-', 'small-')) or key == 'wide-up'
    assert case['requests'] and all(('-lite' in file) == low and status == 200
                                    for file, status in case['requests'])
    data = dict(route=first['route'], service=first['service'], kind=first['kind'], cars=first['cars'],
                viewport=[first['width'], first['height']], pixels=first['pixels'], env=first['env'],
                request=case['requests'], errors=case['errors'], phases={})
    if key.startswith('lite-'):
        assert data['pixels'] == [864, 513]
    for x, name, side in [('s', '七道', 'R'), ('t', '蛸地蔵', 'L')]:
        v = events[x+'-open']
        assert v['target'] == name and v['side'] == side and v['doors'] == 'open'
        assert v['v'] == 0 and abs(v['error']) < 2
        assert events[x+'-outside']['camera'] == 'outside'
        out = events[x+'-departure']
        assert out['doors'] == 'closed' and out['v'] > 0
        data['phases'][name] = dict(side=side, stopErrorM=v['error'], doors=v['doors'],
                                    simulatedSeconds=v['time'], cabCalls=v['calls'],
                                    cabTriangles=v['triangles'], movingAfter=True)
    if key.startswith('pc-'):
        orig = read(folder / 'baseline-menu' / key / 'checks.json')
        assert orig['passed'] and not orig['errors'] and not orig['requests']
        columns = ['route', 'service', 'target', 'phase', 's', 'time', 'v', 'error',
                   'side', 'doors', 'notch', 'camera', 'pixels', 'env']
        for phase, event in events.items():
            for column in columns:
                assert event[column] == orig['events'][phase][column], (key, phase, column)
        data['unchangedFromBase'] = dict(events=len(events), fields=columns)
        for x, name in [('s', '七道'), ('t', '蛸地蔵')]:
            prior = orig['events'][x+'-open']
            data['phases'][name].update(baseCabCalls=prior['calls'], baseCabTriangles=prior['triangles'])
    return data


def compare(folder, before, after, sampled=False):
    old = read(folder / before / 'views.json')
    new = read(folder / after / 'views.json')
    data = {}
    for key, ref in old.items():
        test = new[key]
        same = ['station', 'mid', 'lat', 'trackY', 'up', 'eye', 'aim', 'fov', 'pixels']
        assert all(ref[col] == test[col] for col in same), (key, before, after)
        assert 'Hamadera_2021' in ref['parts'] and 'Hamadera_2021' in test['parts']
        assert 'StationPilot_七道' not in ref['parts'] and 'StationPilot_蛸地蔵' not in ref['parts']
        assert 'StationPilot_七道' in test['parts'] and 'StationPilot_蛸地蔵' in test['parts']
        changed = ['calls', 'triangles']
        if sampled:
            assert len(ref['frameMs']) == len(test['frameMs']) == 20
            changed += ['median', 'p95', 'frameMs']
        data[key] = {k: ref[k] for k in same}
        for label, source in [('before', ref), ('after', test)]:
            data[key][label] = {k: source[k] for k in changed}
        if key == 'h-approach':
            # This negative control can differ between drivers. Record both
            # image hashes instead of requiring a device-independent match.
            for label, capture in [('before', before), ('after', after)]:
                data[key][label]['webp'] = stat(folder / capture / (key + '.webp'))
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('base', help='Reference revision used for baseline-menu and before-final')
    args = parser.parse_args()
    root = args.folder
    paths = ['tools/stations/station-pilot.blend'] + [
        'src/world/field/station-pilot' + suffix for suffix in ['.json', '.glb.gz', '-lite.glb.gz']]
    result = dict(base=args.base, assets={p: stat(p) for p in paths}, geometry=geometry(root),
                  fallback=True, siteVolumes=sites(root), menu={}, drawing={})
    for dev in ['pc', 'lite', 'phone', 'small', 'wide']:
        for direction in ['up', 'down']:
            name = dev + '-' + direction
            result['menu'][name] = menu(root, name)
    drawing = result['drawing']
    drawing['day'] = compare(root, 'before-final', 'after-final')
    drawing['low'] = compare(root, 'field-low-base', 'field-low')
    assert len(drawing['day']) == 18 and len(drawing['low']) == 3
    for quality in ['mid', 'low']:
        prefix = 'profile-' + quality
        drawing[prefix] = compare(root, prefix+'-4317', prefix+'-4318', sampled=True)
    print(json.dumps(result, ensure_ascii=False, indent=2))
