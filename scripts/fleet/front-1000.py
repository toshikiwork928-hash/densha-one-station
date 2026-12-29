"""Oblique nose number check. Read local photos and/or the 1502 view from capture.cjs.
This is a check in projected coordinates, not an estimate of certified physical dimensions.
"""
import argparse
import csv
from pathlib import Path

import numpy as np
from PIL import Image

folder = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'
with (folder / 'front.csv').open(encoding='utf-8') as f:
    reference = {r['car']: r for r in csv.DictReader(f)}
assert set(reference) == {'1502', '1032'}


def bounds(file, row, game=False):
    with Image.open(file) as image:
        expected = (int(row['frameW']), int(row['frameH']))
        assert image.size == ((1200, 800) if game else expected), file
        factor = image.width / expected[0]
        rgb = np.asarray(image.convert('RGB'))
    l, t, r, b = [round(int(row['box'+c])*factor) for c in 'LTRB']
    y, x = np.where(rgb[t:b, l:r, :2].min(axis=2) > int(row['threshold']))
    assert len(x) >= 25 and 0 < x.min() and x.max()+1 < r-l and 0 < y.min() and y.max()+1 < b-t
    return np.array([x.min()+l, y.min()+t, x.max()+l+1, y.max()+t+1]) / factor


def ink(row):
    return np.array([int(row['ink'+c]) for c in 'LTRB'])


def compare_1502(path):
    row = reference['1502']
    b = bounds(path / 'six-W-1-telephoto.png', row, True)
    ref = ink(row)
    error = abs(b[:2]+b[2:]-ref[:2]-ref[2:])*.5
    extent = b[2:]-b[:2]
    print(path.name, '1502 projected x/y error, width/height', error.round(3), extent.round(3))
    assert max(error) <= 1
    assert all(abs(extent-(ref[2:]-ref[:2])) <= [2, 1])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('shots', type=Path, nargs='*')
    cli.add_argument('--photos', type=Path)
    args = cli.parse_args()
    if not (args.photos or args.shots):
        cli.error('pass a capture directory or --photos DIR')
    if args.photos:
        for no, row in reference.items():
            measured = bounds(args.photos / row['photoFile'], row)
            assert np.array_equal(measured, ink(row)), (no, measured)
            print(no, 'photo', measured)
    for path in args.shots:
        compare_1502(path)


if __name__ == '__main__':
    main()
