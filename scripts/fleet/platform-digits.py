"""通常試走でホームから見えた車番を読む。1000系の岸和田と春木、夕方の下りに限る。

python3 scripts/fleet/platform-digits.py QA_ROOT [--rides RIDE_ROOT] > platform-digits.csv
撮影ごとに車体の位置がずれる。数字が小さすぎる場合は画面を確認して別に記録する。
"""
import argparse
import csv
import json
from pathlib import Path
import runpy
import sys

import numpy as np
from PIL import Image


def spans(mask):
    limits = np.diff(np.pad(mask.astype(int),1))
    return zip(np.flatnonzero(limits>0),np.flatnonzero(limits<0))


def resize(mask):
    image = Image.fromarray(np.asarray(mask,dtype=np.float32))
    return np.asarray(image.resize((16,24), Image.Resampling.BILINEAR))


def references(ink):
    # 真横で判読できた文字の線だけを使う。実走画面の番号や編成のデータを渡さない。
    digits = runpy.run_path(str(Path(__file__).with_name('digits-1000.py')))['digits']
    examples = {}
    files = sorted(ink.glob('*-a-number.png'))
    assert len(files)==16
    for path in files:
        with Image.open(path) as im:
            rgb = np.array(im.convert('RGB'),float)
        r,_,b = rgb[330:438,350:690].transpose(2,0,1)
        mask = (r<125)&(b-r>9)
        label,_ = digits(mask)
        for (l,u),n in zip(spans(mask.any(0)),label,strict=True):
            part = mask[:,l:u]
            examples.setdefault(n,[]).append(resize(part[part.any(1)]))
    assert sorted(examples)==list('01235678')
    return {n:np.mean(arr,axis=0) for n,arr in examples.items()}


def read(path, refs):
    with Image.open(path) as im:
        a = np.array(im.convert('RGB'),float)
    h,w,_ = a.shape
    assert (w,h) in [(1280,720),(844,390)]
    # 岸和田は屋根の影、春木は夕日が直接当たる。帯の明るさの下限だけを変える。
    day = w==844
    x = np.arange(round(.36*w),round(.59*w))
    start = round(.48*h)
    r,g,b = a[start:,x].transpose(2,0,1)
    orange = (r>1.55*g)&(r>b+30)&(r>(171 if day else 48))
    valid = orange.any(0)
    assert valid.mean()>.7, (path,'橙帯の見える範囲')
    top = np.argmax(orange,axis=0)+start
    end = h-np.argmax(orange[::-1],axis=0)
    # 列ごとに縦の座標を橙帯の下端からの距離に換算。横幅を広げる補正はしない。
    def fit(v):
        return np.polyval(np.polyfit(x[valid],v[valid],1),x)
    width = fit(end-top)
    origin = fit(end)
    good = (np.abs(end-origin)<2)&(np.abs(end-top-width)<2)
    rows = (origin[None,:]+np.arange(.5,5,.075)[:,None]*width[None,:]-.5).round().astype(int)
    good &= rows[-1]<h
    red = a[np.clip(rows,0,h-1),x,0]
    paint = red[:12].mean(axis=0)
    inner = red[14:55]
    dark = (inner<paint[None,:]*.67)&good[None,:]&(paint>(100 if day else 28))[None,:]
    found, pixels = [], []
    for l,u in spans(dark.sum(axis=0)>=3):
        ink = dark[:,l:u]
        active = np.flatnonzero(ink.any(1))
        if len(active)<20:
            continue
        assert u-l<=10 and len(active)<=34, (path,'細い線、戸袋との重なりを確認')
        if u-l<=2:
            # 1 は幅1〜2画素。細い連続線を拡幅して他の数字と比較しない。
            assert len(active)==active[-1]-active[0]+1
            label = '1'
        else:
            tone = np.clip((1-inner[:,l:u]/paint[None,l:u])*1.2,0,1)
            shape = resize(tone[active[0]:active[-1]+1])
            scores = sorted((float(np.mean((shape-ref)**2)),n) for n,ref in refs.items() if n!='1')
            loss,label = scores[0]
            assert loss<.15 and scores[1][0]-loss>.02, (path,'判読保留',scores[:2])
        found.append(label)
        iy,ix = np.where(ink)
        pixels.extend(zip(x[l+ix],rows[14+iy,l+ix]))
    assert len(found)==4,(path,found)
    points = np.unique(pixels,axis=0)
    left,top = points.min(0)
    right,bottom = points.max(0)+1
    assert 18<=right-left<=40
    return ''.join(found),w,h,left,top,right,bottom,len(points)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('captures',type=Path)
    cli.add_argument('--rides',type=Path)
    args = cli.parse_args()
    refs = references(args.captures/'ink')
    out = csv.writer(sys.stdout,lineterminator='\n')
    out.writerow(['run','image','hudDistanceM','hudKmh','position','read','width','height',
                  'inkL','inkT','inkR','inkB','pixels'])
    for case in ('ride-pc','final-same'):
        folder = (args.rides or args.captures)/case
        data = [json.loads(line) for line in (folder/'ride.jsonl').read_text(encoding='utf-8').splitlines()]
        assert data[0]['fast'] is False and not any(e['event']=='FAIL' for e in data)
        frames = {e['name']:e for e in data if e['event']=='frame'}
        for position,mark in [(2,31),(3,50)]:
            name = f'13-platform-{mark}'
            image = 'body-'+name
            assert any(e['event']=='saved' and e.get('auxiliary') and e['name']==image for e in data)
            text,*box = read(folder/(image+'.png'),refs)
            f = frames[name]
            assert f['camera']=='ホーム定点' and f['kmh']>0 and f['doors']=='closed'
            assert text==f['cars'][position-1]['n'], (case,name,text,f['cars'][position-1]['n'])
            out.writerow([case,image,round(f['s']-frames['09-clear']['s'],3),f['kmh'],position,text,*box])


if __name__=='__main__':
    main()
