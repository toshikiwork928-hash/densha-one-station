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

# The normal service drive is separate from the inspection cameras above.
for device in ('phone','pc'):
    if not (source/f'fixed-{device}-plots/data.json').is_file():
        continue
    phone=device=='phone'
    a,b=[json.loads((source/f'{tag}-{device}-plots/data.json').read_text()) for tag in ('base','fixed')]
    for key in ('selected','ends','start','records','state','penalties','log'):
        assert a[key]==b[key],key
    assert b['ends']==['鶴原','泉佐野'] and b['state']=='result'
    assert len(b['frames'])==4 and not any(b['penalties'].values())
    width,height=(393,758) if phone else (960,564)
    sheet=Image.new('RGB',(1658,1744) if phone else (1970,2664),'#0c1c2e')
    draw=ImageDraw.Draw(sheet)
    label(draw,18,16,'鶴原発　泉佐野までの通常運転',26)
    label(draw,1180 if phone else 1460,20,'俯瞰追従　393 × 758 CSS px　75%' if phone else '俯瞰追従　960 × 564 CSS px　標準画質',19)
    for i,(x,y) in enumerate(zip(a['frames'],b['frames'],strict=True)):
        for key in ('s','v','mark','t','eye','offset','camera','hud','lost'):
            assert x[key]==y[key],(i,key)
        assert not y['lost'] and y['v']>0 and y['camera']=='outside'
        assert 0<=y['s']-b['start']-y['mark']<15
        dx=18+(i%2)*820 if phone else 18
        dy=68+((i//2)*844 if phone else i*647)
        leg='鶴原〜井原里' if i<2 else '井原里〜泉佐野'
        label(draw,dx,dy,leg+'　発車地点から '+str(round(y['s']-b['start']))+' m　'+str(round(y['v']*3.6))+' km/h',20)
        for j,tag in enumerate(('base','fixed')):
            label(draw,dx+j*(width+14),dy+33,'修正後' if j else '修正前　'+base,17,bool(j))
            im=Image.open(source/f'{tag}-{device}-plots'/(str(x['mark'])+'.png'))
            assert im.size==(width,height)
            sheet.paste(im,(dx+j*(width+14),dy+61))
    sheet.save(out/('plots-drive.jpg' if phone else 'plots-drive-pc.jpg'),quality=92,subsampling=0)
    print('Drive match',device,len(b['records']),b['selected'],b['penalties'])

if (source/'bench').is_dir():
    import math
    from statistics import median
    def summary(s):
        times=s['times']
        assert len(times)>=20
        return [s['calls'],s['triangles'],median(times),sorted(times)[math.ceil(len(times)*.95)-1]]
    table=[]
    for route in (down[1],down[0],up[2],south):
        a,b=[json.loads((source/f'bench/{route}.{tag}.json').read_text()) for tag in ('base','fixed')]
        for x,y in zip(a['views'],b['views'],strict=True):
            pose={k:x[k] for k in ['id','key','s','at','to','fov']}
            assert all(v==y[k] for k,v in pose.items())
            before,after=x['stats'],y['stats']
            table.append(dict(route=route,**pose,base=before,fixed=after))
            print(route,pose['id'],pose['key'],summary(before),'->',summary(after))
    (out/'plots-timing.json').write_text(json.dumps(table,ensure_ascii=False,separators=(',',':'))+'\n')

    # The first segment has mapped grass and clipped hedges. Keep the
    # occluded Yard pose in the timing log, not as evidence of leaf detail.
    sheet=Image.new('RGB',(1252,707),'#0c1c2e')
    draw=ImageDraw.Draw(sheet)
    label(draw,18,14,'泉佐野〜羽倉崎　草地と住宅の生け垣',25)
    label(draw,865,20,'393 × 758 CSS px　75%　晴・昼',18)
    for i,(name,view) in enumerate([('道路脇の草地','28-grass'),('塀の内側の植え込み','28-South_Shell_Hedge')]):
        x=18+i*622
        label(draw,x,54,name,19)
        label(draw,x,86,'修正前　'+base,17)
        label(draw,x+300,86,'修正後',17,True)
        for j,tag in enumerate(('base','fixed')):
            im=Image.open(source/f'bench/{south}.{view}.{tag}.webp')
            assert im.size==(294,568)
            sheet.paste(im,(x+j*300,117))
    sheet.save(out/'plots-hagurazaki.jpg',quality=92,subsampling=0)
