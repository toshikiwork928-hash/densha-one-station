"""Read 1000-series numbers from PNG pixels independently of the mesh labels.
python3 scripts/fleet/digits-1000.py QA_ROOT > digits.csv
"""
import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw

docs = Path(__file__).resolve().parents[2] / 'docs/fleet'


def rows(path):
    with (docs / path).open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


def digits(mask):
    """Use the gaps between glyphs and the strokes of these eight digits only."""
    edges = np.diff(np.pad(mask.any(axis=0).astype(int), (1, 1)))
    spans = list(zip(np.flatnonzero(edges > 0), np.flatnonzero(edges < 0)))
    assert len(spans) == 4, spans
    output = ''
    for l, r in spans:
        ink = mask[:, l:r]
        ink = ink[ink.any(axis=1)]
        h, w = ink.shape
        assert h >= 20
        if w < .35*h:
            assert ink.mean() > .66
            output += '1'
            continue
        # Discard the exterior. Count enclosed spaces and locate the lower one in 6.
        # fromarray can use a read-only buffer. Flood fill must change the image.
        spaces = Image.fromarray(np.pad(ink.astype('uint8'), 1)).copy()
        ImageDraw.floodfill(spaces, (0, 0), 1)
        centres = []
        while (ys := np.where(np.asarray(spaces) == 0))[0].size:
            before = np.asarray(spaces)
            ImageDraw.floodfill(spaces, (int(ys[1][0]), int(ys[0][0])), 1)
            region = np.where(before != np.asarray(spaces))[0]
            assert len(region), 'flood fill did not advance'
            if len(region) > .03*w*h:
                centres.append((region.mean()-.5)/h)
        assert len(centres) <= 2
        if len(centres) == 2:
            output += '8'
        elif centres:
            output += '6' if centres[0] > .6 else '0'
        # 2 has a full baseline. 5 extends down the left. 7 has the long top
        # stroke. 3 curves to the right and leaves a gap in the middle left.
        elif ink[-round(h*.12):].mean() > .8:
            output += '2'
        elif ink[round(.34*h):round(.51*h), :round(.25*w)].mean() > .45:
            output += '5'
        elif ink[:round(h*.12)].mean() > .8:
            output += '7'
        else:
            assert ink[round(.25*h):round(.76*h), -round(.35*w):].mean() > .22
            output += '3'
    return output, [int(b[0] - a[1]) for a, b in zip(spans, spans[1:])]


def read(path, front):
    with Image.open(path) as image:
        rgb = np.asarray(image.convert('RGB'), dtype=float)
    if front:
        assert rgb.shape == (870, 940, 3)
        left, top, ppm = 685, 459, 280
        r, g, b = rgb[top:493, left:803].transpose(2, 0, 1)
        mask = (r > 95) & (g > 100) & (b > 135) & (b-r < 92)
    else:
        assert rgb.shape == (480, 1040, 3)
        left, top, ppm = 350, 330, 395
        r, _, b = rgb[top:438, left:690].transpose(2, 0, 1)
        mask = (r < 125) & (b-r > 9)
    j, i = np.where(mask)
    assert i.size and i.min() and j.min() and i.max() < mask.shape[1]-1 and j.max() < mask.shape[0]-1
    x = (left + (i.min()+i.max()+1)/2 - rgb.shape[1]/2) / ppm
    y = (1.96 if front else 1.66) + (rgb.shape[0]/2 - top - (j.min()+j.max()+1)/2)/ppm
    width, height = (np.ptp(i)+1)/ppm, (np.ptp(j)+1)/ppm
    actual, gaps = digits(mask)
    if front:
        assert abs(x-.979) < .023 and abs(y-1.813) < .009
        assert .268 <= width <= .36 and .07 <= height <= .11
    else:
        assert abs(x) < .07 and abs(y-1.285) < .006
        assert .34 <= width <= .51 and .11 <= height <= .14
    return actual, (x, y, width, height), gaps


def residual(photo, metres):
    """Photo and close-up at the same 1120 px body length. Positive x is screen right."""
    x, y, w, h = metres
    a, b, c, d = [int(photo['num'+k]) for k in 'LTRB']
    if 'left' in photo:  # Panorama crop. Each car has a different scale.
        f = 1120 / (int(photo['right'])-int(photo['left']))
        px = 40 + (a+c)*.5*f
    else:  # Individual images have only a 0.53% horizontal correction.
        f = 1.
        px = 600 + ((a+c)*.5-600)*1120/1126
    if int(photo['flip']):
        x = -x
    # The 395 px/m camera cuts off the very bottom of the body. Use the model
    # lower edge (Y0 in common.ts), not the highlight on the side above it.
    scale = 1120 / 19.5
    errors = [abs(600+x*scale - px), abs((y-1.05)*scale - (int(photo['skirt'])-(b+d)*.5)*f),
              abs(w*scale-(c-a)*f), abs(h*scale-(d-b)*f)]
    assert max(errors) <= 2, (photo['car'], photo['view'], errors)
    return [round(v, 3) for v in errors]
def check(root):
    photos = {(r['car'], r['view']): r for source in ['observed', 'panorama']
              for r in rows('1000/'+source+'.csv')}
    assert len(photos) == 32
    reference = {}
    for row in rows('units.csv'):
        if row['operator'] == '南海' and row['slot'] == '1000':
            prefix = {'own':'same-N', 'counter':'other-N'}[row['reference']]
            reference.setdefault(prefix, []).extend(row['order'].split())
    assert set(reference) == {'same-N', 'other-N'}
    assert len(set(sum(reference.values(), []))) == 16
    out = csv.writer(sys.stdout, lineterminator='\n')
    out.writerow(['car', 'face', 'read', 'image', 'ppm', 'rightMm', 'railMm', 'widthMm',
                  'heightMm', 'gap1px', 'gap2px', 'gap3px', 'absXpx', 'absYpx', 'absWpx', 'absHpx'])
    for tag, count in [('ink', 32), ('faces', 8)]:
        directory = root / tag
        report = json.loads((directory/'report.json').read_text())
        frames = {f['name']: f for f in report['frames']}
        assert not report['errors'] and report['quality'] == 'mid'
        assert len(frames) == len(report['frames']) == count
        for prefix, cars in reference.items():
            for index, car in enumerate(cars, 1):
                front = tag == 'faces'
                if front and index not in (1, 6, 7, 8):
                    continue
                views = {'front': 'front-detail'} if front else {'sea':'a-number', 'hill':'b-number'}
                for face, suffix in views.items():
                    name = f'{prefix}-{index}-{suffix}'
                    ppm = frames.pop(name)['ppm']
                    assert ppm == (280 if front else 395)
                    actual, metres, gaps = read(directory/(name+'.png'), front)
                    assert actual == car, (name, actual, car)
                    mm = [round(n*1000, 1) for n in metres]
                    delta = ['']*4 if front else residual(photos.pop((car, face)), metres)
                    out.writerow([car, face, actual, name, ppm, *mm, *gaps, *delta])
        assert not frames
        print(tag, count, 'images,', count*4, 'digits', file=sys.stderr)
    assert not photos


if __name__ == '__main__':
    check(Path(sys.argv[1]))
