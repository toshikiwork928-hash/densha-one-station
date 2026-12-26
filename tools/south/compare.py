"""Assemble pairs of unretouched browser captures. Args = before day/night, after day/night, output."""
import sys, json, statistics, math
from pathlib import Path
from PIL import Image, ImageChops
old, dark, new, rain, dest = map(Path, sys.argv[1:])
dest.mkdir(exist_ok=True, parents=True)
lines = {
    'izumisano-misaki':'泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園',
    'misaki-wakayamako':'みさき公園 孝子 和歌山大学前 紀ノ川 和歌山市 和歌山港',
    'airport':'泉佐野 りんくうタウン 関西空港',
}
def records(folder):
    return {r['key']:r for r in map(json.loads,(folder/'stats.jsonl').read_text().splitlines())}
indices = {d:records(d) for d in [old,dark,new,rain]}
rows=[]
matrix=['# 旧版と地域版の運転台比較','',
    '各リンクは左が fae752a、右が ed400c8。昼晴れ800×450、昼晴れ320×568、夜雨393×852。全て低画質、強度0.6。上下は各コースの走行方向で対象位置の55m前。区間の代表点で、駅の外観すべてを写したものではない。','',
    '|駅間|方向|走行位置 m|昼800|昼320|夜雨393|',
    '|---|---|---:|---|---|---|']
for line, stations in lines.items():
    names=stations.split()
    for i,(a,b) in enumerate(zip(names,names[1:])):
        for rev in [False,True]:
            cells=[]
            for width in [800,320,393]:
                key=f"{line}{'-up' if rev else ''}-{i}-{width}"
                x,y=(dark,rain) if width==393 else (old,new)
                first,last=indices[x][key],indices[y][key]
                assert first['s']==last['s'] and first['cam']==last['cam'],key
                assert first['light']==last['light']==int(width==393),key
                left,right=[Image.open(d/(key+'.jpg')) for d in [x,y]]
                assert left.size==right.size and left.width==width,(key,left.size,right.size)
                img=Image.new('RGB',(width*2,left.height))
                img.paste(left,(0,0)); img.paste(right,(width,0))
                img.save(dest/(key+'.jpg'),quality=90,subsampling=0)
                diff=ImageChops.difference(left,right).convert('L')
                change=sum(diff.histogram()[12:])
                cells.append(f'[{width}]({key}.jpg)')
                rows.append({'key':key,'before':first,'after':last,'pixels_delta_ge12':change})
            matrix.append('|'+ '|'.join([a+'〜'+b, '上り' if rev else '下り', str(round(first['s'],2)),*cells])+'|')
(dest/'measurements.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1)+'\n')
matrix.extend(['','[計測値](measurements.json) の ms はソフトウェア描画1回と JPEG 読出しを含む待ち時間。各条件32地点の分布であり連続走行のフレーム時間・実機FPSではない。呼び出し・三角形は renderer.info.render。画素差には動く物体や天候も含む。','',
    '|幅|版|呼出し中央値|三角形中央値|待ち時間中央値 ms|同 p95 ms|','|---|---|---:|---:|---:|---:|'])
for w in [800,320,393]:
    for side in ['before','after']:
        scope=[r[side] for r in rows if r['key'].endswith('-'+str(w))]
        assert len(scope)==32
        vals=[statistics.median(r[k] for r in scope) for k in ['calls','triangles','ms']]
        matrix.append('|'+ '|'.join(map(str,[w,side,*vals,sorted(r['ms'] for r in scope)[math.ceil(.95*len(scope))-1]]))+'|')
(dest/'README.md').write_text('\n'.join(matrix)+'\n')

# Optional, independent check for canopy visibility on the reverse airport run.
key='airport-up-rinku-800'
if all(key in indices[d] for d in (old,new)):
    a,b=[indices[d][key] for d in (old,new)]
    assert a['s']==b['s'] and a['cam']==b['cam'] and a['light']==b['light']==0
    left,right=[Image.open(d/(key+'.jpg')) for d in (old,new)]
    assert left.size==right.size==(800,450)
    img=Image.new('RGB',(1600,450))
    img.paste(left,(0,0)); img.paste(right,(800,0))
    img.save(dest/(key+'.jpg'),quality=90,subsampling=0)
    change=sum(ImageChops.difference(left,right).convert('L').histogram()[12:])
    (dest/(key+'.json')).write_text(json.dumps(dict(before=a,after=b,pixels_delta_ge12=change),indent=1)+'\n')
