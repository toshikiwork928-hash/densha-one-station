"""Measure white paint against the surrounding blue from the fixed lighting views.
python3 scripts/fleet/reflect-1000.py QA_ROOT/reflection > reflection.csv
"""
import csv
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter


def read(folder, frame):
    with Image.open(folder/(frame['name']+'.png')) as im:
        assert im.size == (720, 540)
        # Offset camera: the number is 229 mm right of and 167 mm below the centre.
        return np.asarray(im.convert('RGB'), dtype=float)[317:362, 373:539]


def sample(folder):
    report = json.loads((folder/'report.json').read_text())
    assert not report['errors'] and len(report['frames']) == 66
    output = csv.writer(sys.stdout, lineterminator='\n')
    output.writerow(['quality','car','time','factor','reflection','ink','blue','difference','pixels','ring','image'])
    cabs = ('1002','1502','1032','1702','1001','1501','1031','1701')
    frames = {(r['number'], r['time'], r['factor']):r for r in report['frames']}
    assert len(frames) == 66
    minima = {}
    for car in cabs:
        # Clear preview, reflection off. Trim the antialiased edge by a pixel,
        # then sample the blue in the ring three to four pixels outside.
        rgb = read(folder, frames[car,'preview',0])
        glyph = Image.fromarray((rgb.min(axis=2)>145).astype('uint8')*255)
        core = np.asarray(glyph.filter(ImageFilter.MinFilter(3)))>0
        rim = (np.asarray(glyph.filter(ImageFilter.MaxFilter(9)))>0) & (
               np.asarray(glyph.filter(ImageFilter.MaxFilter(5)))==0)
        assert core.sum() > 260 and rim.sum() > 640, (car, core.sum(), rim.sum())
        for preset in ('preview','noon','evening','night'):
            factors = (0,.5,1,1.5) if car=='1002' and preset=='night' else (0,1)
            signal = {}
            for factor in factors:
                frame = frames.pop((car,preset,factor))
                assert frame['ppm'] == 420
                luma = read(folder, frame)@np.array([.299,.587,.114])
                ink, blue = luma[core].mean(), luma[rim].mean()
                signal[factor] = ink-blue
                output.writerow([report['quality'],car,preset,factor,round(frame['amount'],4),
                                 round(ink,2),round(blue,2),round(ink-blue,2),
                                 core.sum(),rim.sum(),frame['name']])
            # Require positive contrast in each lighting preset. The dark-rain
            # control may be darker than its background; the real paint must not be.
            assert signal[1] > 25 and signal[1] > signal[0], (car,preset,signal)
            minima[preset] = min(minima.get(preset,255),signal[1])
    assert not frames
    print('8 cabs: min ink minus blue', {k:round(v,2) for k,v in minima.items()}, file=sys.stderr)


if __name__=='__main__':
    sample(Path(sys.argv[1]))
