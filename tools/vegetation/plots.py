"""Compare the same real WebGL poses from survey.cjs, without changing the game."""
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

source=Path(sys.argv[1])
out=Path('docs/vegetation')
base='f215cb9'
down=['izumisano','namba-izumisano','airport-namba']
up=['izumisano-up','izumisano-namba','airport-namba-up']
south='izumisano-misaki'
records={}
for size,routes in [('phone',down+up+[south]),('pc',[south,*down[:2],up[2]]),('front',[south])]:
    for route in routes:
        root=source/size
        a,b=[json.loads((root/f'{route}.{tag}.json').read_text()) for tag in ['base','fixed']]
        assert a['route']==b['route']==route
        # The observed counters refer only to the route's OSM generation pass.
        totals=[]
        for record in [a,b]:
            hit=re.search(r'木 (\d+)/(\d+)',record['notes'][-1])
            n,cap=map(int,hit.groups())
            assert n<=cap<=2400
            totals.append([n,cap])
        assert totals[0][1]==totals[1][1]
        views=[]
        for before,after in zip(a['views'],b['views'],strict=True):
            pose={k:before[k] for k in ['id','key','s','at','to','fov']}
            assert all(v==after[k] for k,v in pose.items()), (route,pose)
            if after['id'] in (26,27) and after['key'] in ('0','1'):
                assert after['stats']['nearest'] is not None and after['stats']['nearest']<.02
                assert 'Canopy_Leaves' in after['draws'], (route,after['id'])
            views.append(dict(**pose,base=before['stats'],fixed=after['stats']))
        records[size+'/'+route]={'budget':totals,'views':views}

(out/'plots.json').write_text(json.dumps(records,ensure_ascii=False,separators=(',',':'))+'\n')

def label(draw,x,y,text,size,accent=False):
    font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size,index=0)
    draw.text((x,y),text,font=font,fill='#89e7c8' if accent else '#eff6fe',anchor='lt')

def pair(sheet,root,route,view,x,y,w,h):
    for i,tag in enumerate(('base','fixed')):
        img=Image.open(source/root/f'{route}.{view}.{tag}.webp')
        assert img.size==((294,568) if root=='phone' else (896,504))
        sheet.paste(img.resize((w,h),Image.Resampling.LANCZOS),(x+i*(w+6),y))

for key,heading,routes,names in [
 ('down','下り',down,['岸和田 → 泉佐野','なんば → 泉佐野','なんば → 関西空港']),
 ('up','上り',up,['泉佐野 → 岸和田','泉佐野 → なんば','関西空港 → なんば'])]:
    width,height=250,483
    sheet=Image.new('RGB',(1066,1710),'#0c1c2e')
    draw=ImageDraw.Draw(sheet)
    label(draw,18,14,'コース別の庭木　'+heading,27)
    label(draw,605,21,'393 × 758 CSS px　描画倍率 75%　晴・昼',18)
    for i,name in enumerate(['鶴原〜井原里','井原里〜泉佐野']):
        x=18+i*524
        label(draw,x,68,name,21)
        label(draw,x,105,'修正前　'+base,16)
        label(draw,x+256,105,'修正後',16,True)
    for i,(route,name) in enumerate(zip(routes,names)):
        y=143+524*i
        label(draw,18,y,name,19,True)
        for j,view in enumerate(['26-0','27-1']):
            pair(sheet,'phone',route,view,18+j*524,y+29,width,height)
    sheet.save(out/f'plots-{key}.jpg',quality=91,subsampling=0)

for file,title,items in [
  ('plots-beds','外構と植栽',[
    ('鶴原〜井原里　排水帯',down[1],'26-North_Shell_Border'),
    ('鶴原〜井原里　庭木と塀',down[1],'26-North_Shell_Garden'),
    ('岡田浦〜樽井　高い生け垣',south,'31-South_Shell_Hedge'),
    ('岡田浦〜樽井　門と前庭',south,'31-South_Shell_Yard'),
    ('羽倉崎〜吉見ノ里　住宅の道路側',south,'29-gate1')]),
  ('plots-sites','長距離の庭木と南部の住宅地',[
    ('なんば発 泉佐野行　鶴原〜井原里',down[1],'26-wide'),
    ('なんば発 泉佐野行　井原里〜泉佐野',down[1],'27-1'),
    ('泉佐野発 みさき公園行　羽倉崎〜吉見ノ里',south,'29-0'),
    ('泉佐野発 みさき公園行　岡田浦〜樽井',south,'31-0')])]:
    sheet=Image.new('RGB',(1322,107+397*len(items)),'#0c1c2e')
    draw=ImageDraw.Draw(sheet)
    label(draw,18,13,title,28)
    label(draw,930,17,'896 × 504　標準画質　晴・昼',20)
    label(draw,18,60,'修正前　'+base,17); label(draw,664,60,'修正後',17,True)
    for i,(name,route,view) in enumerate(items):
        y=97+i*397
        label(draw,18,y,name,18)
        pair(sheet,'front' if 'gate' in view else 'pc',route,view,18,y+30,640,360)
    sheet.save(out/(file+'.jpg'),quality=92,subsampling=0)
print('Matched poses',sum(len(v['views']) for v in records.values()))
