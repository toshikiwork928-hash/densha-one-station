"""床下を実写と照合する。向きを難波方が左にそろえ、外板を40～1160に合わせる。

python3 scripts/fleet/underframe-1000.py trace PHOTOS > motor-photos.csv
python3 scripts/fleet/underframe-1000.py compare MID LOW > underframe.csv
python3 scripts/fleet/underframe-1000.py draft PATH_TO_DRAFT
"""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

data = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'
# 難波方から見て1番目の台車の先・補機・中央・圧縮機の横。裏側の箱が残っても拾う。
probes = ((340, 360), (421, 426), (620, 630), (727, 731))
silhouettes = {
    '10': '1011', '11': '0011', '13': '0011', '16': '1111',
    '15': '0101', '17': '1110', '18': '1110',
}
# 原図幅1200pxで読んだ3つの張り出しの左右端を探す範囲。蓋の内部の色の差を除外。
guides = ((519, 529), (562, 574), (586, 597), (631, 643), (655, 667), (698, 710))
motors = ('1002', '1302', '1102', '1032', '1001', '1301', '1101', '1031')
labels = ['edge' + str(n+1) for n in range(6)]


def records(name):
    with (data / (name + '.csv')).open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


def doors(rgb, skirt, left, width):
    # 左右隣接画素の差を、裾の下の帯で平均する。配線や横桟による影響を抑える。
    d = np.abs(np.diff(rgb[skirt+12:skirt+28].astype(float), axis=1)).mean(axis=(0,2))
    u = (np.arange(1, len(d)+1)-left)/width
    guide = 37 + u * 1126
    result = []
    for a,b in guides:
        indices = np.flatnonzero((a <= guide) & (guide <= b))
        col = indices[int(d[indices].argmax())]
        assert d[col] > 7, (a, b, d[col])
        result.append(round(40+1120*u[col],3))
    return np.array(result)


def trace(photos):
    images = {}
    for name in ('observed','panorama'):
        for row in records(name):
            num = row['car']
            if row['view'] != 'hill' or num not in motors:
                continue
            assert num not in images
            file = photos/('ka-1001.jpg' if name == 'panorama' else num+'-hill.jpg')
            with Image.open(file) as im:
                l, r = int(row.get('left',37)), int(row.get('right',1163))
                if name == 'observed':
                    assert im.width == 1200
                else:
                    assert im.width > 7600
                rgb = np.asarray(im.crop((l,0,r,im.height)).convert('RGB'))[:,::-1]
            skirt = int(row['skirt'])
            images[num] = [num,name,l,r,skirt,*doors(rgb,skirt,0,r-l),row['source']]
    assert set(images) == set(motors)
    out = csv.writer(sys.stdout,lineterminator='\n')
    out.writerow(['car','photo','left','right','skirt',*labels,'source'])
    out.writerows(images[n] for n in motors)


def measure(path, view):
    with Image.open(path) as im:
        assert im.size == (1200,342),path
        rgb = np.asarray(im.convert('RGB'))
    if view == 'hill':
        rgb = rgb[:,::-1]
    mask = np.abs(rgb[273:286].astype(int)-rgb[0,0]).max(axis=2)>8
    cover = np.array([mask[:,a:b].mean()*100 for a,b in probes])
    return rgb,cover


def draft(directory):
    # 試作には蓋がなく、ほぼ黒い格子が3つあった。20px以上続く暗い帯を探す。
    rgb,_ = measure(directory/'same-N-1-b.png','hill')
    dark = rgb[272:286,503:705].mean(axis=(0,2)) < 50
    spans = np.flatnonzero(np.diff(np.r_[False,dark,False].astype(int))).reshape(-1,2)+503
    wide = spans[spans[:,1]-spans[:,0]>20]
    assert len(wide)==3
    print('1002 hill grille centers',wide.mean(axis=1))
    for side,view in [('a','sea'),('b','hill')]:
        _,cover = measure(directory/('same-N-3-'+side+'.png'),view)
        print('1302',view,'first patch covered (%)',cover[0])


def compare(directory):
    report = json.loads((directory/'report.json').read_text(encoding='utf-8'))
    assert not report['errors'] and len(report['frames']) == 432
    images = {f['name'] for f in report['frames']}
    photo = {r['car']:np.array([float(r[k]) for k in labels]) for r in records('motor-photos')}
    assert set(photo) == set(motors)
    by_car = defaultdict(list)
    for car in report['cars']:
        if car['kind'] != 'commuter-1000':
            continue
        num = car['number']
        for side,view in (('a','sea'),('b','hill')):
            key = car['key']+'-'+side
            assert key in images
            rgb,cover = measure(directory/(key+'.png'),view)
            drawn = ''.join('1' if v>=95 else '0' if v<=5 else '?' for v in cover)
            assert drawn == silhouettes[num[:2]], (key,num,cover,drawn)
            panels = doors(rgb,258,40,1120) if num in motors and view == 'hill' else []
            by_car[num,view].append((cover,panels))
    assert len(by_car) == 32 and sum(map(len,by_car.values())) == 160
    centers,edges = [],[]
    out = csv.writer(sys.stdout,lineterminator='\n')
    for (num,view),group in sorted(by_car.items()):
        cover = np.array([c for c,p in group])
        assert np.allclose(cover,cover[0])
        samples = [report['quality'],num,view,len(group),*np.round(cover[0],1)]
        if num in motors and view == 'hill':
            values = np.array([p for c,p in group])
            delta = (values-photo[num]).reshape(len(group),3,2)
            offsets = np.abs(delta.mean(axis=2))
            assert np.max(offsets) <= 3, (num,offsets)
            centers.extend(offsets[0]); edges.extend(np.abs(delta[0]).ravel())
            assert np.allclose(values,values[0])
            samples.extend([*values[0],round(float(offsets.max()),3),round(float(np.abs(delta).max()),3)])
        else:
            samples.extend(['']*8)
        out.writerow(samples)
    print(report['quality'],'160 sides, 640 patches, 24 panel centers, 48 edges',
          'mean/max center',round(float(np.mean(centers)),3),round(float(max(centers)),3),
          'max edge',round(float(max(edges)),3),file=sys.stderr)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(required=True,dest='action')
    sub.add_parser('trace').add_argument('photos',type=Path)
    sub.add_parser('draft').add_argument('path',type=Path)
    sub.add_parser('compare').add_argument('captures',nargs='+',type=Path)
    args=parser.parse_args()
    if args.action=='trace':
        trace(args.photos)
    elif args.action=='draft':
        draft(args.path)
    else:
        csv.writer(sys.stdout,lineterminator='\n').writerow(
            ['quality','car','view','renders','Apercent','Bpercent','Cpercent','Dpercent',
             *labels,'maxCenterError','maxEdgeError'])
        for folder in args.captures:
            compare(folder)
