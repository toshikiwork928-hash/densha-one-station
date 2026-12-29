"""Check measured edge pairs for any train. Templates live in .agents/skills/densha-vehicle/templates.

Use two anchors on the same plane of a scaled orthogonal reference and the game shot.
Axes may be reversed. One point is represented by an equal start and end.
"""
import argparse
import csv
import math
import sys
from pathlib import Path


def compare(row):
    keys = ('photo0','photo1','refL','refR','game0','game1','drawL','drawR','maxCentre','maxWidth')
    values = [float(row[k]) for k in keys]
    if not all(map(math.isfinite, values)):
        raise ValueError('non-finite measurement')
    a,b,c,d,p,q,x,y,tc,tw = values
    if a == b or p == q or tc < 0 or tw < 0 or c > d or x > y:
        raise ValueError('invalid anchors, bounds or tolerances')
    if not all(min(a,b) <= v <= max(a,b) for v in (c,d)):
        raise ValueError('out of bounds on photo')
    if not all(min(p,q) <= v <= max(p,q) for v in (x,y)):
        raise ValueError('out of bounds on game shot')
    target = lambda v: p + (v-a)*(q-p)/(b-a)
    centre_error = abs(target((c+d)/2) - (x+y)/2)
    width_error = abs(abs(target(d)-target(c)) - (y-x))
    return centre_error, width_error, centre_error <= tc and width_error <= tw


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('measurements', type=Path)
    opts = cli.parse_args()
    seen = set()
    passed = True
    out = csv.writer(sys.stdout,lineterminator='\n')
    out.writerow(['car','view','axis','feature','centreError','widthError','pass'])
    with opts.measurements.open(encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            key = tuple(row[k].strip() for k in ('car','view','axis','feature'))
            if key in seen or not all(key) or key[2] not in ('x','y') or not row['source'].strip():
                raise ValueError('duplicate, bad axis or missing subject/source ' + str(key))
            seen.add(key)
            centre, width, ok = compare(row)
            out.writerow([*key,round(centre,3),round(width,3),int(ok)])
            passed &= ok
    if not seen or not passed:
        raise SystemExit('check measurements and model before proceeding')


if __name__ == '__main__':
    main()
