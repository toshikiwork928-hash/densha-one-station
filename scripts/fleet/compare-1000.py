"""Compare the calibrated screenshots and mask runs against independent photo observations.

Usage: python3 scripts/fleet/compare-1000.py MID_DIR LOW_DIR --before PRE_WINDOW_DIR > table.csv
Each directory contains the PNGs and report.json from capture.cjs. No network access.
"""
import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

folder = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'
cfg = json.loads((folder / 'profile.json').read_text())
with (folder / 'observed.csv').open() as f:
    observations = {(r['car'], r['view']): r for r in csv.DictReader(f)}
assert len(observations) == 20
own = ['1002', '1802', '1302', '1602', '1102', '1502', '1032', '1702']
other = ['1001', '1801', '1301', '1601', '1101', '1501', '1031', '1701']
south = {'1501', '1502', '1701', '1702'}
report_to = sys.stderr


def scale(px):
    a, b = cfg['photoEnds']
    l, r = cfg['renderEnds']
    return l + (px - a) * (r - l) / (b - a)


def centres(pairs):
    return np.mean(pairs, axis=1)


def points(obs):
    edges = [[float(obs[f'w{i}L']), float(obs[f'w{i}R'])]
             for i in range(1, 9) if obs[f'w{i}L']]
    doors = np.array([float(obs[f'd{i}']) + .5 for i in range(1, 5)])
    return scale(centres(edges)), scale(doors)


def read_png(root, tag):
    with Image.open(root / (tag + '.png')) as im:
        return np.array(im.convert('RGB'), dtype=float)


def luminance(rgb):
    return rgb @ np.array([.299, .587, .114])


def before(pre):
    # The old material had one continuous luminous opening over each pair.
    # Split into two equal halves only for a baseline estimate.
    report = json.loads((pre / 'report.json').read_text())
    assert len(report['cars']) == 6 and not report['errors']
    errors, seams = [], []
    for n, car in zip(own, report['cars']):
        windows = []
        for a, b in car['lights']:
            if b - a > 80:
                windows.extend([(a, (a + b) / 2), ((a + b) / 2, b)])
            elif b - a > 40:
                windows.append((a, b))
        for view in ('sea', 'hill'):
            win, ds = points(observations[n, view])
            errors.extend(abs(centres(windows) - win))
            seams.extend(abs(np.array(car['doorCenters']) - ds))
    print('before: six-car unit only, estimated per pane from combined mask', file=report_to)
    for label, values in [('mask', errors), ('door', seams)]:
        print(label, len(values), round(np.mean(values), 3), round(max(values), 3), file=report_to)


def pane_edges(lum, lights):
    # The search uses the rendered material as a coarse guide. None of these
    # bounds use the measured positions from the source photographs.
    gradient = np.abs(np.diff(lum[151:203], axis=1)).mean(axis=0)
    spans = [[a, b] for a, b in lights if b - a > 40]
    assert all(49 < b - a < 56 for a, b in spans), spans

    def outer(x):
        x = round(x)
        sample = gradient[x-10:x+9]
        assert sample.max() > 8, 'weak sill or missing opening'
        return x - 9 + sample.argmax()

    edges = [list(w) for w in spans]
    for i, (a, b) in enumerate(spans):
        if i == 0 or a - spans[i-1][1] > 10:
            edges[i][0] = outer(a)
        if i == len(spans)-1 or spans[i+1][0]-b > 10:
            edges[i][1] = outer(b)
        else:
            x = round((b + spans[i+1][0]) / 2)
            candidates = ((p, q) for p in range(x-6, x+1) for q in range(x, x+7) if 2 <= q-p <= 5)
            edges[i][1], edges[i+1][0] = max(candidates, key=lambda pq: sum(gradient[z-1] for z in pq))
    return edges


def measure(rgb, car):
    assert rgb.shape == (342, 1200, 3)
    lum = luminance(rgb)
    lights = car['lights']
    edges = pane_edges(lum, lights)
    mask = centres([(a, b) for a, b in lights if b - a > 40])
    leaves = [(a, b) for a, b in lights if 18 < b-a < 27]
    assert len(leaves) == 8, (car['key'], leaves)
    door_lights = centres(leaves)
    for x, d in zip(door_lights.reshape(4, 2).mean(axis=1), car['doorCenters']):
        assert abs(x-d) < 1
    seam = lum[148:244].mean(axis=0)
    doors = np.array([x-9 + seam[x-9:x+10].argmin() + .5 for x in map(round, car['doorCenters'])])
    # Search over a larger range than the digits; the box records ink, not transparent padding.
    r, _, b = rgb[237:254, 555:645].transpose(2, 0, 1)
    y, x = np.where((r < 125) & (b-r > 9))
    assert len(x) >= 24 and x.min() > 1 and x.max() < 88 and y.min() > 0 and y.max() < 16
    num = np.array([555+x.min(), 237+y.min(), 556+x.max(), 238+y.max()])
    r, _, b = rgb[:, 362:399].mean(axis=1).T
    blue = np.where((b-r > 53) & (r < 110))[0]
    orange = np.where((r-b > 45) & (r > 145))[0]
    bands = []
    for h in [blue[(blue>110) & (blue<140)], orange[(orange>129) & (orange<149)],
              blue[(blue>217) & (blue<232)], orange[(orange>224) & (orange<238)]]:
        assert len(h) >= 2
        bands.extend([h.min(), h.max()+1])
    skirt = 249 + np.abs(np.diff(lum[249:265, 344:1044], axis=0)).mean(axis=1).argmax() + 1
    return centres(edges), mask, doors, num, np.array(bands), skirt


def check_front(root, frame, ppm=150, zero=2.25):
    rgb = read_png(root, frame)
    h, w = rgb.shape[:2]
    x, y = round(w / 2 + .979 * ppm), round(h / 2 + (zero - 1.813)*ppm)
    dx, dy = round(.21 * ppm), round(.063 * ppm)
    red, green, blue = rgb[y-dy:y+dy, x-dx:x+dx].transpose(2, 0, 1)
    i, j = np.where((red > 95) & (green > 100) & (blue > 135) & (blue-red < 92))
    assert len(i) > 54 and j.min() > 0 and j.max() < 2*dx-1, frame
    width, height = (np.ptp(j)+1)/ppm, (np.ptp(i)+1)/ppm
    centre = ((j.min()+j.max()+1)/2-dx)/ppm
    assert .268 <= width <= .36 and .07 <= height <= .11 and abs(centre)<.023, (frame,width,height,centre)
    return width, height


def check_notices(car):
    # Scan above and through the blue notices. Each should mask only part of the lit pane.
    for c in car['doorCenters']:
        for side in (-1, 1):
            for offset, lit in ((11, True), (20, False)):
                x = c + side*offset
                assert any(a <= x < b for a, b in car['lights']), (car['key'], x, 'above')
                assert any(a <= x < b for a, b in car['noticeLights']) == lit, (car['key'], x)


def notice_position(rgb, c, side):
    # Phase 0 = both notices, phase .5 = only a strip by each jamb, phase 1 = neither.
    red, green, blue = rgb[173:185, c-38:c+38].transpose(2, 0, 1)
    dx = np.where((blue-red > 43) & (green-red > 30) & (blue > 67) & (red < 118))[1] - 37.5
    return abs(dx[dx*side > 0])


def check_motion(root, prefix, car):
    # Check the visible moving leaves, not just uniforms. At 50% the middle is
    # already open; compare both edges of the aperture as well as the centre.
    rgb = [read_png(root, prefix + '-' + suffix) for suffix in
            ('1-a', 'day-0.5', 'day-1', 'night-0', 'night-0.5', 'night-1')]
    if prefix.endswith('-W'):
        rgb = [im[:, ::-1] for im in rgb]
    imgs = [luminance(im) for im in rgb]
    for c in map(round, car['doorCenters']):
        for base in (0, 3):
            for side in (-1, 1):
                ink, slim, none = [notice_position(im, c, side) for im in rgb[base:base+3]]
                assert len(ink) > len(slim) > 0 and not len(none), (prefix, c, base, side)
                assert 18 < ink.mean() < 23 and 31 < slim.mean() < 37, (prefix, c, base, side)
            closed, half, opened = [im[152:249, c-34:c+34] for im in imgs[base:base+3]]
            assert min(np.mean(abs(closed-half)), np.mean(abs(half-opened)))>5, (prefix,c,base)
    for a,b in [(79, 102), (563, 586)]:
        for i in [0, 3]:
            roi = np.s_[151:239, a:b]
            assert np.mean(abs(imgs[i][roi] - imgs[i+2][roi])) < 1, (prefix,a,i)
    # At night the cab door must stay dark while passenger lights are on.
    assert imgs[3][169:196, 86:99].mean() < imgs[3][166:193, 282:319].mean() - 30, prefix


def compare(root):
    raw = json.loads((root / 'report.json').read_text())
    assert not raw['errors']
    cars = {car['key']: car for car in raw['cars']}
    frames = {f['name'] for f in raw['frames']}
    assert len(cars) == 88 and len(frames) == len(raw['frames']) == 432
    for frame in raw['frames']:
        assert (root / (frame['name'] + '.png')).is_file(), frame['name']
    measurements = {}
    stats = defaultdict(list)
    dimensions = []
    checks = 0
    for form in raw['forms']:
        player = not form['id'].startswith('other')
        roster = own if player else other
        order = roster[:6] + ([] if len(form['units']) == 1 else
                              (roster[6:] if form['kinds'][1] == 'commuter-1000' else [None, None]))
        for direction in ['N', 'W']:
            north = direction == 'N'
            prefix = form['id'] + '-' + direction
            numbers = order if north else order[::-1]
            for j, no in enumerate(numbers):
                key = prefix + '-' + str(j+1)
                car = cars[key]
                assert car.get('number') == no, (car['key'], car.get('number'), no)
                if no is None:
                    assert car['kind'] == 'commuter-new' and not car['lettering']
                    continue
                assert car['kind'] == 'commuter-1000'
                assert car['flip'] == (north == (no in south))
                assert car['lettering'].count('1000-number-side-' + no) == 2
                assert len(car['displays']) == 4
                check_notices(car)
                if j == 0:
                    dimensions.append(check_front(root, prefix + '-front'))
                    check_motion(root, prefix, car)
                if j == len(numbers)-1:
                    dimensions.append(check_front(root, prefix + '-rear'))
                if key + '-front-detail' in frames:
                    dimensions.append(check_front(root, key + '-front-detail', 280, 1.96))
                for side, view in [('a', 'sea'), ('b', 'hill')]:
                    tag = key + '-' + side
                    flip = (no in south) != (view == 'hill')
                    rgb = read_png(root, tag)
                    if flip:
                        rgb = rgb[:, ::-1]
                    win, mask, doors, num, bands, skirt = measure(rgb, car)
                    assert len(win) == (7 if no.startswith(('10', '15', '17')) else 8), tag
                    # 1101 has three vertical strokes. Its own two source widths are
                    # 20.4 and 21.4 px after panorama scaling, shorter than 1102.
                    low, high = (20,23) if no=='1101' else (23,29)
                    assert low <= num[2]-num[0] <= high and 6 <= num[3]-num[1] <= 9, (tag, num)
                    checks += 1
                    if (no, view) not in observations:
                        assert no in other[:6]
                        continue  # 1001F uses separate 2010 panorama measurements (panorama-1001.py)
                    obs = observations[no, view]
                    assert int(obs['flip']) == flip
                    wx, dx = points(obs)
                    observed = np.array([int(obs['num'+s]) for s in 'LTRB'])
                    yref = int(obs['skirt'])
                    yband = [int(obs[k]) for k in ['blue1','blue2','orange1','orange2','belt1','belt2','line1','line2']]
                    nx, ny = (num[2]+num[0])*.5, (num[3]+num[1])*.5
                    sample = {
                        'window': abs(win-wx), 'mask': abs(mask-wx), 'seam': abs(doors-dx),
                        'number_x': [abs(nx-scale((observed[0]+observed[2])*.5))],
                        'number_y': [abs(skirt-ny-yref+(observed[1]+observed[3])*.5)],
                        'width': [abs(num[2]-num[0]-observed[2]+observed[0])],
                        'height': [abs(num[3]-num[1]-observed[3]+observed[1])],
                        'bands': abs(bands-skirt-yband+yref)
                    }
                    for metric, values in sample.items():
                        limit = 3 if metric in ('window','bands') else 2
                        assert max(values) <= limit, (tag,metric,values)
                        stats[metric].extend(values)
                    if form['id'] in ('same', 'other') and north:
                        assert (no,view) not in measurements
                        measurements[no,view] = (tag, sample, nx, skirt-ny, num[2]-num[0], num[3]-num[1])
            for joint in form['joints']:
                for curve in ('r0','r-90','r90','r-230','r230','reverse'):
                    assert prefix + '-joint' + str(joint) + '-' + curve in frames
    assert measurements.keys() == observations.keys()
    assert checks == 160
    print(raw['quality'], len(frames), 'frames,', checks, 'sides including repeated orientations', file=report_to)
    for name, values in stats.items():
        by_car = [v for record in measurements.values() for v in record[1][name]]
        print(name, 'unique n/mean/max', len(by_car), round(np.mean(by_car),3), round(max(by_car),3),
              'across all runs max', round(max(values),3), file=report_to)
    for name in ['mask', 'window', 'seam']:
        basic = [x for (no, _), rec in measurements.items() if no in own[:6] for x in rec[1][name]]
        print('six-car unit', name, len(basic), round(np.mean(basic),3), round(max(basic),3), file=report_to)
    assert len(dimensions) == 32
    print('front inks', len(dimensions), 'min/max mm', np.round(np.min(dimensions, axis=0)*1000),
          np.round(np.max(dimensions, axis=0)*1000), file=report_to)
    return raw['quality'], measurements


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mid', type=Path)
    parser.add_argument('low', type=Path)
    parser.add_argument('--before', type=Path)
    args = parser.parse_args()
    if args.before:
        before(args.before)
    writer = csv.writer(sys.stdout,lineterminator='\n')
    writer.writerow(['quality','car','view','image','windows','maxWindowDx','maxMaskDx','maxSeamDx',
                     'numX','numAboveSkirt','inkW','inkH','absNumDx','absNumDy','maxStripeDy'])
    for mode, path in [('mid',args.mid),('low',args.low)]:
        quality, results = compare(path)
        assert quality == mode
        for no,view in observations:
            tag, sample, x, y, w, h = results[no,view]
            peaks = [round(max(sample[s]),3) for s in ['window','mask','seam','number_x','number_y','bands']]
            writer.writerow([mode,no,view,tag,len(sample['window']),*peaks[:3],x,y,w,h,*peaks[3:]])


if __name__ == '__main__':
    main()
