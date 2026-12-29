"""Measure the separate 2010 panorama pair for 1001F. No network access.

python3 scripts/fleet/panorama-1001.py trace PATH_WITH_JPEGS > panorama.csv
python3 scripts/fleet/panorama-1001.py compare MID_DIR LOW_DIR > panorama-comparison.csv
"""
import argparse
import csv
import json
import runpy
import sys
from pathlib import Path

import numpy as np
from PIL import Image

folder = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'
numbers = ('1001', '1801', '1301', '1601', '1101', '1501')
samples = {
    # Original panorama bounds (left included, right excluded), in image order.
    # The rounded cab end is read at the lower apron, excluding the coupler.
    'sea': ('1001r', [(194, 1400), (1437, 2639), (2677, 3879),
                      (3916, 5119), (5156, 6359), (6397, 7607)]),
    'hill': ('1001', [(185, 1397), (1435, 2642), (2680, 3886),
                      (3924, 5129), (5167, 6372), (6410, 7620)])
}
bands = ['blue1','blue2','orange1','orange2','belt1','belt2','line1','line2']
number_box = ['numL','numT','numR','numB']


def read_body(rgb, cab):
    """Local X follows the canonical car, with a cab looking left. Y stays in photo pixels."""
    width = rgb.shape[1]
    lum = rgb @ np.array([.299, .587, .114])
    x_edges = np.abs(np.diff(lum[143:195], axis=1)).mean(axis=0)
    seam = lum[141:247].mean(axis=0)
    # Coarse guides read in the 1202 px photo crop. No reference to a game render.
    if cab:
        doors = [171,461,751,1041]
        windows = [[257,316,375], [547,606,665], [837,896,955], [1127,1184]]
    else:
        doors = [167,457,747,1037]
        windows = [[24,81], [253,312,371], [543,602,661], [833,892,951], [1123,1180]]

    def probe(x):
        return round(x*width/1202)

    def edge(x):
        p = probe(x)
        return int(p-6 + x_edges[p-7:p+6].argmax())

    panes = []
    for light in windows:
        left, right = edge(light[0]), edge(light[-1])
        if len(light) == 2:
            panes.extend([left,right])
        else:
            mid = probe(light[1])
            a, b = max(((i,j) for i in range(mid-6,mid+4) for j in range(mid-3,mid+7)
                        if 2 <= j-i <= 5), key=lambda ij: x_edges[ij[0]-1]+x_edges[ij[1]-1])
            panes.extend([left,a,b,right])
    seams = [int(p-8+seam[p-8:p+9].argmin()) for p in map(probe,doors)]
    skirt = 248+int(np.abs(np.diff(lum[247:263,200:1000], axis=0)).mean(axis=1).argmax())
    r, _, b = rgb[:, 340:377].mean(axis=1).T
    upper = np.flatnonzero((b-r > 38) & (r < 145))
    lower = np.flatnonzero((r-b > 50) & (r > 165))
    stripes = []
    for rows,a,b in [(upper,105,129), (lower,123,138), (upper,214,226), (lower,222,233)]:
        valid = rows[(a<=rows) & (rows<b)]
        assert len(valid)>=2
        stripes.extend([valid.min(),valid.max()+1])
    rr = rgb[232:250,567:640,0]
    y,x = np.where(rr<135)
    assert len(x)>=12 and x.min()>0 and x.max()<72 and y.min()>0 and y.max()<17
    ink = [x.min()+567,y.min()+232,x.max()+568,y.max()+233]
    return [skirt,*stripes,*ink,*seams,*panes]


def trace(root):
    writer = csv.writer(sys.stdout,lineterminator='\n')
    writer.writerow(['car','view','left','right','flip','skirt',*bands,*number_box,
                     *[f'd{i}' for i in range(1,5)],
                     *[f'w{i}{end}' for i in range(1,9) for end in 'LR'],'source'])
    for view,(stem,bounds) in samples.items():
        path = root / ('ka-'+stem+'.jpg')
        with Image.open(path) as im:
            assert im.size == (7800,320 if view=='sea' else 340), path
            strip = np.asarray(im.convert('RGB'))
        for no,(left,right) in zip(numbers if view=='sea' else numbers[::-1],bounds):
            flip = (view=='hill') != (no=='1501')
            cab = no in ('1001','1501')
            body = strip[:,left:right].astype(float)
            result = read_body(body[:,::-1] if flip else body, cab)
            writer.writerow([no,view,left,right,int(flip),*result,*(['',''] if cab else []),
                             'https://kakeyama.fan.coocan.jp/nankai/'+stem+'.htm'])


def compare(paths):
    # Reuse the game-image measurement only. This source has its own calibration.
    game = runpy.run_path(str(Path(__file__).with_name('compare-1000.py')))
    with (folder/'panorama.csv').open() as f:
        photos = {(row['car'],row['view']):row for row in csv.DictReader(f)}
    assert set(photos) == {(n,v) for n in numbers for v in samples}
    writer = csv.writer(sys.stdout,lineterminator='\n')
    metrics = ['window','mask','seam','numberX','numberY','inkWidth','inkHeight','stripe']
    writer.writerow(['quality','car','view','image','windows',*['max_'+m for m in metrics]])
    for quality,path in zip(('mid','low'),paths):
        report = json.loads((path/'report.json').read_text())
        assert not report['errors'] and report['quality'] == quality
        tally = {m:[] for m in metrics}
        seen = set()
        count = 0
        for car in report['cars']:
            number,key = car.get('number'),car['key']
            if number not in numbers:
                continue
            for suffix,view in [('a','sea'),('b','hill')]:
                obs = photos[number,view]
                tag = key+'-'+suffix
                rgb = game['read_png'](path,tag)
                if int(obs['flip']):
                    rgb = rgb[:,::-1]
                win,mask,doors,num,stripes,skirt = game['measure'](rgb,car)
                factor = 1120/(int(obs['right'])-int(obs['left']))
                wp = [(int(obs[f'w{i}L'])+int(obs[f'w{i}R']))*.5 for i in range(1,9) if obs[f'w{i}L']]
                windows = 40+np.array(wp)*factor
                ds = 40+np.array([int(obs[f'd{i}'])+.5 for i in range(1,5)])*factor
                a,b,c,d = (int(obs[k]) for k in number_box)
                origin = int(obs['skirt'])
                sample = [
                    abs(win-windows), abs(mask-windows), abs(doors-ds),
                    [abs((num[0]+num[2])/2-40-(a+c)*.5*factor)],
                    [abs(skirt-(num[1]+num[3])/2-(origin-(b+d)*.5)*factor)],
                    [abs(num[2]-num[0]-(c-a)*factor)], [abs(num[3]-num[1]-(d-b)*factor)],
                    abs(skirt-stripes-np.array([origin-int(obs[k]) for k in bands])*factor)
                ]
                count += 1
                for m, values in zip(metrics,sample):
                    limit = 3 if m in ('window','stripe') else 2
                    assert max(values) <= limit, (tag,m,values)
                if key.startswith('other-N-'):
                    assert (number,view) not in seen
                    seen.add((number,view))
                    for m,values in zip(metrics,sample):
                        tally[m].extend(values)
                    writer.writerow([quality,number,view,tag,len(win),*[round(max(vals),3) for vals in sample]])
        assert count == 72 and seen == set(photos)
        print(quality,count,'sides',file=sys.stderr)
        for m,vals in tally.items():
            print(m,len(vals),round(np.mean(vals),3),round(max(vals),3),file=sys.stderr)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='mode',required=True)
    sub.add_parser('trace').add_argument('photos',type=Path)
    test = sub.add_parser('compare')
    test.add_argument('mid',type=Path)
    test.add_argument('low',type=Path)
    args = parser.parse_args()
    if args.mode=='trace':
        trace(args.photos)
    else:
        compare((args.mid,args.low))
