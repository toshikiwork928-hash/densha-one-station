"""車輪の見える両端、パンタグラフの両肘と屋上付属機器を真横で検査する。

trace PHOTOS で個車写真20面の測点、compare MID LOW で描画の比較を出力。
draft BEFORE は軸間と台枠の修正前の同じカメラで測る。窓の誤差とは別の集計。
delta BEFORE MID は最後の修正で変化した画素の範囲を32面で調べる。
"""
import argparse
import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


base = Path(__file__).resolve().parents[2] / 'docs/fleet/1000'
wheels = ['rim1','rim2','rim3','rim4']
elbows = ['elbow1','elbow2','elbow3','elbow4']
collectors = {'1001','1002','1031','1032','1301','1302'}


def records(name):
    with (base/name).open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


def read(path, flip):
    with Image.open(path) as im:
        assert im.width == 1200, path
        rgb = np.asarray(im.convert('RGB'))
    return rgb[:,::-1] if flip else rgb


def rims(rgb, skirt):
    # 各台車を2輪まとめて外から読む。軸箱の蓋、車輪の中心の影やレールを通さない。
    # 4px離した明るさの差を3列で平滑化し、左右それぞれの外側が明るい境界を探す。
    values, contrasts = [], []
    for x, sign in ((136,-1),(300,1),(900,-1),(1066,1)):
        y = skirt+29
        strip = rgb[y:y+14,x-12:x+12].mean(axis=(0,2))
        edge = np.convolve(strip[4:]-strip[:-4], np.ones(3)/3, mode='valid') * sign
        col = int(edge.argmax())
        values.append(x+col-8.5)
        contrasts.append(edge[col])
    return values, min(contrasts)


def joints(rgb, skirt):
    # 白い空・空色・均一な撮影背景の中にある肘。架線などの長い連続線は除外。
    result = []
    for x, sign in ((174,-1),(265,1),(938,-1),(1028,1)):
        local = rgb[skirt-204:skirt-187,x-16:x+16].astype(float).mean(axis=2)
        threshold = min(local.mean()*.78,138)
        hits = []
        for row in local:
            dark = np.flatnonzero(row < threshold)
            if 1 <= len(dark) <= 12:
                tip = int(dark[0 if sign < 0 else -1])+x-16
                if abs(tip-x) <= 13:
                    hits.append(tip)
        assert len(hits) >= 8, (x,hits)
        result.append(min(hits) if sign < 0 else max(hits)+1)
    return result


def trace(photos):
    out = csv.writer(sys.stdout,lineterminator='\n')
    out.writerow(['car','view','flip','role','skirt',*wheels,'minContrast',*elbows,'elbowMethod','source'])
    rows = records('observed.csv')
    assert len(rows) == 20
    for row in rows:
        n, view = row['car'],row['view']
        rgb = read(photos/(n+'-'+view+'.jpg'),row['flip']=='1')
        t = int(row['skirt'])
        edges, contrast = rims(rgb,t)
        tips, method = ['']*4, ''
        if n in collectors:
            if n == '1031' and view == 'hill':
                # 木の葉と鉄骨の色が近い。この面だけ原図を拡大し、左右を反転した座標で手読。
                tips, method = [177,266,938,1030],'manual'
            else:
                tips, method = joints(rgb,t),'photo'
        out.writerow([n,view,row['flip'],row['role'],t,*edges,round(float(contrast),2),
                      *tips,method,row['source']])


def comparison(a, b):
    # a は写真の両端37,1163を保持した測点。b は外板が40,1160のゲーム。
    photo = 40 + (np.array(a,float)-37)*(1120/1126)
    diff = (np.array(b)-photo).reshape(2,2)
    return [*diff.mean(axis=1),*np.diff(diff,axis=1).ravel()]


def side_names():
    # 1車号1面を一度だけ数える。併結、逆方向、他のカメラで同じ写真を重複させない。
    units = records('../units.csv')
    names = {}
    for role, tag in [('own','same'),('counter','other')]:
        ids = [n for r in units if r['slot']=='1000' and r['reference']==role for n in r['order'].split()]
        assert len(ids) == 8
        names.update({n:f'{tag}-N-{i}' for i,n in enumerate(ids,1)})
    assert len(names) == 16
    return names


def delta(before, after):
    """台車と屋上だけを直した試作からの差。外板と車番は1画素でも変われば失敗。"""
    outside, roof, gear = [], 0, 0
    for n,key in side_names().items():
        for suffix in ('a','b'):
            name = f'{key}-{suffix}.png'
            previous, current = (read(folder/name,False) for folder in (before,after))
            assert previous.shape == current.shape == (342,1200,3), name
            y = np.flatnonzero((previous!=current).any(axis=(1,2)))
            body = y[(y>=112)&(y<=263)]
            if len(body):
                outside.append((name, int(body[0]), int(body[-1])))
            has_roof = bool(np.any(y<112))
            assert has_roof == (n in collectors), (name,'roof')
            assert np.any((y>=264)&(y<=318)) and not np.any(y>318), (name,'gear')
            gear += 1
            roof += has_roof
    assert not outside, outside
    assert (roof,gear) == (12,32)
    print('changed sides (32): roof',roof,'body',len(outside),'gear',gear)


def compare(path, out, draft):
    names = side_names()
    if not draft:
        report = json.loads((path/'report.json').read_text(encoding='utf-8'))
        assert not report['errors'] and len(report['frames']) == 432
        cars = {c['key']:c.get('number') for c in report['cars']}
        assert all(cars[key] == n for n,key in names.items())
    mode = 'draft' if draft else report['quality']
    photos = {(r['car'], r['view']):r for r in records('gear-photos.csv')}
    assert len(photos)==20
    trucks, pans, boundaries, faint, hardware = [],[],[],[],0
    for n,key in names.items():
        for suffix,view in [('a','sea'),('b','hill')]:
            flip = (n[:2] in ('15','17')) != (view=='hill')
            rgb = read(path/(key+'-'+suffix+'.png'),flip)
            edges, contrast = rims(rgb,258)
            assert contrast > 110
            tips = joints(rgb,258) if n in collectors else ['']*4
            extras = []
            bg = rgb[0,0].astype(float)
            for l,r in [(106,134),(1067,1128)]:
                ink = np.abs(rgb[93:104,l:r].astype(float)-bg).max(axis=2)>12
                extras.append(int(np.count_nonzero(ink.any(axis=0))))
            if n in collectors and not draft:
                assert 11<=extras[0]<=17 and 32<=extras[1]<=48, (n,view,extras)
                hardware += 2
            else:
                assert extras == [0,0],(n,view,extras)
            row = photos.get((n,view))
            dx, px = ['']*4,['']*4
            if row:
                assert bool(int(row['flip'])) == flip
                dx = comparison([row[k] for k in wheels],edges)
                trucks.extend(dx[:2])
                boundaries.extend(dx[2:])
                if float(row['minContrast'])<20:
                    faint.append(n+'-'+view)
                if n in collectors:
                    px = comparison([row[k] for k in elbows],tips)
                    pans.extend(px[:2])
            out.writerow([mode,n,view,*edges,*tips,*extras,*[round(v,3) if v!='' else '' for v in dx+px]])
    assert len(trucks)==40 and len(pans)==16
    for label,arr in [('wheel-pair center',trucks), ('wheel-pair span',boundaries), ('elbow center',pans)]:
        values=np.abs(arr)
        print(mode,label,len(arr),'mean/max',round(float(values.mean()),3),
              round(float(values.max()),3),file=sys.stderr)
    print(mode,'faint',faint,'roof units present',hardware,file=sys.stderr)
    if not draft:
        assert hardware==24 and max(np.abs(trucks))<=3 and max(np.abs(pans))<=3


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(required=True,dest='action')
    sub.add_parser('trace').add_argument('photos',type=Path)
    sub.add_parser('delta').add_argument('folders',nargs=2,type=Path,metavar=('BEFORE','MID'))
    for cmd in ('compare','draft'):
        sub.add_parser(cmd).add_argument('folders',nargs='+',type=Path)
    args=parser.parse_args()
    if args.action=='trace':
        trace(args.photos)
    elif args.action=='delta':
        delta(*args.folders)
    else:
        writer=csv.writer(sys.stdout,lineterminator='\n')
        writer.writerow(['quality','car','view',*wheels,*elbows,'smallWidth','largeWidth',
                         'truck1Dx','truck2Dx','truck1Dw','truck2Dw','pan1Dx','pan2Dx','pan1Dw','pan2Dw'])
        for folder in args.folders:
            compare(folder,writer,args.action=='draft')
