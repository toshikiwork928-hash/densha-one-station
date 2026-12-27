"""Compare through trains and the local route at the same mainland anchors."""
import json
import sys
from pathlib import Path
from statistics import median
from PIL import Image, ImageDraw, ImageFont

source = Path(sys.argv[1])
out = Path('docs/vegetation')
records = {}
poses = {
    '42-1': '泉佐野〜りんくうタウン　道路沿い',
    '43-rail': 'りんくうタウン〜関西空港　本土の線路脇',
    '43-1': '本土側の公園　従来の比較地点',
    '43-park': '本土側の公園　根元と樹冠',
}
font = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'

for grade, line, local, names in [
    ('phone', 'airport-namba-up', 'airport-up', ['関空 → なんば', '関空 → 泉佐野']),
    ('pc', 'airport-namba', 'airport', ['なんば → 関空', '泉佐野 → 関空']),
]:
    root = source / grade
    series = [(line,'base'), (line,'fixed'), (local,'fixed')]
    shots = []
    via='airport-through-up' if grade=='phone' else 'airport-through'
    for route, tag in [*series,(via,'fixed')]:
        row = json.loads((root/f'{route}.{tag}.json').read_text())
        assert row['route'] == route
        index = {str(v['id'])+'-'+str(v['key']): v for v in row['views']}
        assert index.keys() == poses.keys()
        if tag=='fixed':
            assert len(row['mainland'])==4 and all(len(p['heights'])==1 for p in row['mainland']), route
        shots.append(index)
        records[grade+'/'+route+'.'+tag] = row

    for key in poses:
        a,b,c,d = [batch[key] for batch in shots]
        assert all(a[k]==b[k] for k in ['id','key','s','at','to','fov'])
        assert b['fov']==c['fov']==d['fov']
        if key!='43-1':  # Keep the old view, even when the park's sampled root moves.
            for view in (b,c,d):
                assert 'Canopy_Leaves' in view['draws'] and view['stats']['nearest'] is not None
                assert view['stats']['nearest']<.02, (grade,key,view)
        if grade=='phone':
            for v in [a,b]:
                t = v['stats']['times']
                assert len(t)==20
                print(key, median(t), sorted(t)[18], v['stats']['calls'],v['stats']['triangles'])
        print(grade, key, [v['stats']['nearest'] for v in (a,b,c)])

    mobile=grade=='phone'
    size=(294,568) if mobile else (896,504)
    w,h=(294,568) if mobile else (512,288)
    chosen=list(poses)[:2] if mobile else list(poses)
    sheet=Image.new('RGB',(w*3+52,102+len(chosen)*(h+52)), '#0c1c2e')
    draw=ImageDraw.Draw(sheet)
    def label(x,y,title,pt=20,tint='#eff6fe'):
        draw.text((x,y),title,anchor='lt',font=ImageFont.truetype(font,pt,index=0),fill=tint)
    label(16,15,'空港線　本土側の植生',28)
    label(389,22,'晴天・昼　同じ比較点　'+('393 × 758 CSS px　75% 描画' if mobile else '896 × 504 px　100% 描画'),17)
    for j,caption in enumerate([names[0]+'　変更前 58e28ee',names[0]+'　変更後',names[1]+'　短区間・変更後']):
        label(16+j*(w+10),63,caption,17 if mobile else 21,'#89e7c8' if j==1 else '#eff6fe')
    for i,key in enumerate(chosen):
        y=95+i*(h+52)
        label(16,y+3,poses[key],19)
        for j,(route,tag) in enumerate(series):
            img=Image.open(root/f'{route}.{key}.{tag}.webp')
            assert img.size==size
            sheet.paste(img.resize((w,h),Image.Resampling.LANCZOS),(16+j*(w+10),y+38))
    sheet.save(out/('mainland.jpg' if mobile else 'mainland-pc.jpg'), quality=93,subsampling=0)
# Compare actual rendered instance transforms across both directions and service lengths.
matched=[r['mainland'] for key,r in records.items() if key.endswith('.fixed')]
for roots in zip(*matched,strict=True):
    heights=[r['heights'][0] for r in roots]
    assert max(heights)-min(heights)<.001, (roots[0]['q'],heights)
    if roots[0]['q'] in (2382.13,2623.34):
        assert all(len(r['rootsY'])==1 and abs(r['rootsY'][0]-.22)<.001 for r in roots),roots
    print('Root',roots[0]['q'],'height',round(heights[0],3),'ground',[round(r['rootsY'][0],3) for r in roots])
(out/'mainland-views.json').write_text(json.dumps(records,ensure_ascii=False,separators=(',',':'))+'\n')
