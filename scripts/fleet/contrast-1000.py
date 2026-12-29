"""Secondary check of the vertical contrast of 240 panes. Offline, no model parameters.

python3 scripts/fleet/contrast-1000.py PHOTO_DIR MID_DIR > contrast.csv
Both methods intentionally include blinds and specular reflections as possible confounders.
"""
import argparse
import csv
import json
import runpy
import sys
from pathlib import Path

import numpy as np
from PIL import Image

game = runpy.run_path(str(Path(__file__).with_name('compare-1000.py')))
folder = game['folder']


def profile(rgb, left, right, skirt, scale):
    """Resample the vertical axis only, relative to the observed skirt of this car."""
    x1, x2 = left + 5, right - 5
    assert x2 - x1 >= 36
    lum = game['luminance'](rgb[:, x1:x2])
    at = skirt + np.arange(-124, -40) / scale
    line = np.floor(at).astype(int)
    assert line.min() >= 0 and line.max()+1 < len(rgb)
    sample = lum[line] + (at-line)[:, None] * (lum[line+1] - lum[line])
    # 9000-style strongest transition and the first visible change from the bodywork.
    strength = abs(np.gradient(sample, axis=0)).mean(axis=1)
    step = abs(np.diff(np.median(sample, axis=1), prepend=0))
    result = []
    for start, end, direction in [(-111, -97, 1), (-47, -67, -1)]:
        rows = np.arange(start, end, direction)
        peak = rows[strength[rows+124].argmax()]
        hits = rows[step[rows+124] > 18]
        result.extend([-int(peak), -int(hits[0]) if len(hits) else None])
    return result


def strip(lum, pane, mullion, skirt, scale):
    """Visual reference only. Use median Y across the first pane of each two-pane opening."""
    x = round(pane)
    post = round(mullion)
    def row(height):
        return skirt - round(height/scale)

    def sample(low, high):
        return np.median(lum[row(high):row(low), x-16:x+16])

    bars = lum[row(95):row(62), post-2:post+2]
    values = [sample(108, 112), sample(65, 95), np.median(bars),
              np.max(np.median(bars, axis=0)), sample(57, 68)]
    return [round(float(v), 2) for v in values]


def read_photo(root, obs, panorama):
    view = obs['view']
    if panorama:
        name = 'ka-1001r' if view == 'sea' else 'ka-1001'
    else:
        name = obs['car'] + '-' + view
    with Image.open(root / (name+'.jpg')) as img:
        if panorama:
            assert img.width == 7800
            img = img.crop((int(obs['left']), 0, int(obs['right']), img.height))
        else:
            assert img.width == 1200
        return np.asarray(img.convert('RGB'), dtype=float)


def run(photos, root):
    report = json.loads((root/'report.json').read_text())
    assert not report['errors']
    cars = {c['number']: c for c in report['cars'] if c['key'].startswith(('same-N-', 'other-N-'))}
    assert len(cars) == 16
    writer = csv.writer(sys.stdout, lineterminator='\n')
    columns = ['upper_peak', 'upper_first', 'lower_peak', 'lower_first']
    samples = ['body', 'glass', 'post', 'shine', 'seat']
    writer.writerow(['car', 'view', 'pane', 'photo_kind', 'png',
                     *(tag+'_'+field for fields in (columns, samples)
                       for tag in ('photo', 'png') for field in fields)])
    for source, count in [('observed', 148), ('panorama', 92)]:
        panorama = source == 'panorama'
        pairs, strips = [], []
        with (folder / (source+'.csv')).open() as f:
            for obs in csv.DictReader(f):
                no, view = obs['car'], obs['view']
                car = cars[no]
                tag = car['key'] + ('-a' if view == 'sea' else '-b')
                photo = read_photo(photos, obs, panorama)
                scale = 1120/photo.shape[1] if panorama else 1
                png = game['read_png'](root, tag)
                if int(obs['flip']):
                    photo, png = photo[:, ::-1], png[:, ::-1]
                centres, _, _, _, _, skirt = game['measure'](png, car)
                photo_lum, png_lum = map(game['luminance'], (photo, png))
                assert len(centres) == sum(bool(obs[f'w{i}L']) for i in range(1, 9))
                for i, x in enumerate(centres, 1):
                    a, b = int(obs[f'w{i}L']), int(obs[f'w{i}R'])
                    p = profile(photo, a, b, int(obs['skirt']), scale)
                    q = profile(png, round(x)-27, round(x)+27, skirt, 1)
                    bands = [None] * 10
                    if i < len(centres) and int(obs[f'w{i+1}L']) - b < 10:
                        left = strip(photo_lum, (a+b)/2, (b+int(obs[f'w{i+1}L']))/2,
                                     int(obs['skirt']), scale)
                        right = strip(png_lum, x, (x+centres[i])/2, skirt, 1)
                        bands = left + right
                        strips.append(bands)
                    writer.writerow([no, view, i, source, tag+'.png', *p, *q, *bands])
                    pairs.append([p, q])
        assert len(pairs) == count and len(strips) == (36 if panorama else 60)
        print(source, 'median body/glass/post/shine/seat (photo then png)', len(strips),
              np.median(strips, axis=0).round(1), file=sys.stderr)
        for column, values in zip(columns, np.asarray(pairs, dtype=float).T):
            left, right = values
            delta = abs(left-right)
            good = np.isfinite(delta)
            assert np.all(np.isfinite(right)) and good.sum() > count * .8
            print(source, column, good.sum(), '/', count,
                  'photo/png median', np.nanmedian(left), np.median(right),
                  'absolute difference median/p95/max', np.percentile(delta[good], [50, 95, 100]),
                  file=sys.stderr)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('photos', type=Path)
    parser.add_argument('render', type=Path)
    args = parser.parse_args()
    run(args.photos, args.render)
