"""Assemble fixed-pose comparisons. Input is the game output of survey.cjs."""
import json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

source=Path(os.environ.get('QA_OUT','out/trees-survey'))
docs=Path('docs/vegetation')
font=os.environ.get('QA_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
names=['']+[row.split('|')[1] for row in (docs/'coverage.md').read_text().splitlines() if row.startswith('|') and '〜' in row]
assert len(names)==49
pick={1:'1',2:'1',3:'0',4:'1',5:'1',6:'1',7:'1',8:'1',10:'0',11:'1',12:'1',13:'1',14:'0',15:'0',16:'1',17:'0',18:'1',19:'1',20:'1',21:'0',22:'0',23:'1',24:'1',25:'0',26:'0',27:'1',28:'grass',29:'0',30:'0',31:'0',32:'1',33:'1',34:'0',35:'1',36:'1',37:'0',38:'0',39:'1',40:'0',41:'1',42:'1',43:'1',44:'0',45:'0',46:'0',47:'1',48:'0'}
records={}
for file in source.glob('*.base.json'):
    base=json.loads(file.read_text())
    route=base['route']
    kit=json.loads((source/(route+'.kit.json')).read_text())
    assert route==kit['route'] and base['notes']==kit['notes']
    for a,b in zip(base['views'],kit['views'],strict=True):
        assert all(a[k]==b[k] for k in ('id','key','s','at','to','fov'))
        records[route,b['id'],b['key']]=b

def choice(i):
    hits=[k for k in records if k[1]==i and k[2]==pick.get(i,'0') and (k[0]=='namba-izumisano')==(i in [3,7])]
    assert len(hits)==1,(i,hits)
    return hits[0]

def sheet(title,items,name):
    canvas=Image.new('RGB',(1344,78+222*((len(items)+1)//2)), '#0d1d2c')
    pen=ImageDraw.Draw(canvas)
    def label(x,y,txt,size,col='#eef6fe'):
        pen.text((x,y),txt,fill=col,font=ImageFont.truetype(font,size),anchor='lt')
    label(18,15,title,25)
    label(18,52,'左   68ea5d2　　右   82cd7a5　　　ゲーム内の点検視点・昼・軽量設定',15,'#aec5da')
    meta=[]
    for j,(route,i,key) in enumerate(items):
        rec=records[route,i,key]
        x=18+(j%2)*665
        y=82+(j//2)*222
        label(x,y,f'{i:02d}   {names[i]}',17,'#75e6d0')
        label(x+301,y+2,f"{route}    {rec['s']:.0f} m",14,'#b4cee4')
        for n,tag in enumerate(('base','kit')):
            file=source/f'{route}.{i}-{key}.{tag}.webp'
            with Image.open(file) as im:
                assert im.size==(352,198)
                canvas.paste(im.resize((320,180),Image.Resampling.LANCZOS),(x+n*323,y+26))
        meta.append({'route':route,**rec})
    canvas.save(docs/(name+'.jpg'),quality=90,subsampling=0)
    return meta

if __name__=='__main__':
    selected=[]
    for k in map(int,sys.argv[1:] or range(1,5)):
        lo=(k-1)*12+1
        selected+=sheet(f'南海電車　沿線の植生　　{lo:02d}–{lo+11:02d} / 48',
                        [choice(i) for i in range(lo,lo+12)],'near-'+str(k))
    if len(selected)==48:
        assert {x['id'] for x in selected}==set(range(1,49))
        extra=[choice(26),('namba-izumisano',26,pick[26]),choice(27),('namba-izumisano',27,pick[27]),choice(28),('izumisano-misaki',28,'rail')]
        checks=sheet('泉佐野周辺　短区間と長距離コース、草地と線路からの眺め',extra,'gaps')
        (docs/'near.jsonl').write_text(''.join(json.dumps(row,ensure_ascii=False)+'\n' for row in selected+checks[1::2]))
