"""Build comparison plates from two review.py runs and the checked-in detail pairs."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from functools import lru_cache
import sys

old, new, out = map(Path,sys.argv[1:4])
finish='--finish' in sys.argv
down='--down' in sys.argv
out.mkdir(exist_ok=True,parents=True)
proof=Path(__file__).resolve().parents[2]/'docs/north/proof'
navy='#102637'
teal='#75e4cf'
paper='#f2f6f8'
names=['堺','七道','住ノ江','住吉大社','粉浜','岸里玉出','天下茶屋','新今宮','なんば']
features=['高欄内側の側溝','大和川橋梁の門構','朱色の柱と梁','灰色の独立屋根','幅広の中央谷屋根','天窓を渡る横梁','覆屋の通し材','頭端駅の天井架台']

if finish:
    features=['高架と集合住宅','斜交する高速とトラス','住吉大社のホーム','粉浜のホーム','岸里玉出のホーム','天下茶屋のホーム','新今宮のホーム','なんばの大屋根']
if down:
    features=['到着側']*8

@lru_cache(None)
def font(sz,weight):
    return ImageFont.truetype(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc',sz,index=0)

def sheet(path, title, sub, rows, nx, w, h, footer):
    stride=w*2+34
    pitch=h+104
    W=nx*stride+30
    H=(len(rows)//nx)*pitch+218
    im=Image.new('RGB',(W,H),paper)
    pen=ImageDraw.Draw(im)
    def text(x,y,s,sz,color=navy,weight='Bold'):
        pen.text((x,y),s,font=font(sz,weight),fill=color,anchor='lt')
    pen.rectangle((0,0,W,128),fill=navy)
    text(32,26,'南海本線   /   なんば  →  堺' if down else '南海本線   /   堺  →  なんば',38,'white')
    text(32,83,sub,23,teal)
    text(W-32-pen.textlength(title,font=font(34,'Bold')),36,title,34,'white')
    for i,(label,comment,a,b) in enumerate(rows):
        x=30+i%nx*stride
        y=158+i//nx*pitch
        text(x,y,f'{i+1:02}',25,'#147464')
        text(x+50,y,label,25)
        for j,src in enumerate([a,b]):
            assert src.size==a.size
            xx=x+j*(w+4)
            pen.rectangle((xx,y+36,xx+w-1,y+68),fill='#45596a' if not j else '#116957')
            text(xx+12,y+42,'旧版' if not j else '候補',18,'white')
            im.paste(src.resize((w,h),Image.Resampling.LANCZOS),(xx,y+69))
        if comment:
            offset=x+2*w-pen.textlength(comment,font=font(20,'Regular'))
            assert offset>x+60+pen.textlength(label,font=font(25,'Bold'))
            text(offset,y+2,comment,20,'#435669','Regular')
    text(30,H-49,footer,20,'#435669','Regular')
    im.save(out/path,quality=94,subsampling=0)

def detail(src,i):
    im=Image.open(proof/(src+'.webp'))
    return [im.crop((x,i*452,x+800,i*452+450)) for x in (0,802)]

for width,height,cols,w,h,env in [(960,600,2,600,375,'PC　昼・晴天'),(320,690,4,240,517,'スマホ幅　昼・晴天'),(393,852,4,294,639,'スマホ幅　夜・雨')]:
    rows=[]
    if down and width!=320: continue
    for i in range(8):
        if down: i=7-i
        imgs=[Image.open(p/(f'{i}-namba-up-{width}-arrival.jpg' if down else f'{i}-{width}.jpg')) for p in [old,new]]
        rows.append((f'{names[i+1]}  →  {names[i]}' if down else f'{names[i]}  →  {names[i+1]}',features[i] if cols==2 else '',*imgs))
    quality='中品質' if width==960 else '低品質・描画倍率 75%'
    suffix='down' if down else str(width)
    direction='下り' if down else '上り'
    sheet(f'Osaka-{suffix}.jpg' if finish else f'Sakai-Namba-{width}.jpg',env,
          f'全8駅間   /   {direction}・同一視点   /   {width} × {height} px   /   {quality}',
          rows,cols,w,h,'左が構造更新版（747ffdd 相当）、右が Blender 近景版。検査カメラで撮影。スマホ幅は実機未確認。' if finish else '各組とも左は main 40f6bb7、右は地域差分 cca05e1 を仮統合。検査カメラでの比較。端末実測ではありません。')

if finish: sys.exit(0)
rows=[
  ('高架沿いの側溝','堺 → 七道　高欄内側の蓋と側面',*[Image.open(p/'0-960.jpg').crop((0,60,960,600)) for p in [old,new]]),
  ('大和川橋梁の側面','東から西へ　中間の垂直材を外した斜材',*detail('yamato',1)),
  ('大和川橋梁への進入','道路高架の奥に並ぶ単線橋',*detail('yamato',0)),
  ('住吉大社','島ごとに外へ上がる朱色の梁',*detail('stations',2)),
  ('天下茶屋','採光開口の両縁と横つなぎ',*detail('stations',5)),
  ('新今宮','暗い覆屋を縦に走る鋼材',*detail('stations',6))]
sheet('Sakai-Namba-details.jpg','高架・橋梁・駅の近景',
      '全6組   /   左が旧版、右が候補   /   昼・検査カメラ',rows,1,800,450,
      '01 は main 40f6bb7 と仮統合版の下寄りを抜粋。02〜06 は fae752a と橋梁修正後の 84d4596 を比較。')
