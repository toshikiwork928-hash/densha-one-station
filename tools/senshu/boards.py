"""Compare unmodified Chromium output from views.py."""
import sys
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
before,after,ref,out=map(Path,sys.argv[1:5])
out.mkdir(parents=True,exist_ok=True)
labels='泉大津 忠岡 春木 和泉大宮 岸和田 蛸地蔵 貝塚 二色浜 鶴原 井原里 泉佐野'.split()
banks='--banks' in sys.argv
if banks:sys.argv.remove('--banks')
dest=Path('docs/senshu/banks' if banks else 'docs/senshu')
dest.mkdir(exist_ok=True)
def sheet(filename,title,items,w,h,cols=1,group='左  7db8067     /     右  地域候補'):
    if banks:
        filename=filename.replace('Senshu-','Senshu-Final-')
        group=group.replace('7db8067','2ed626d')
    col=w*2+26;pitch=h+73
    page=Image.new('RGB',(col*cols+14,pitch*((len(items)+cols-1)//cols)+109),'#eff3f4')
    draw=ImageDraw.Draw(page)
    def text(x,y,label,size=23,color='#102635'):
        draw.text((x,y),label,font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size),anchor='lt',fill=color)
    draw.rectangle((0,0,page.width,93),fill='#112937')
    text(22,16,title,32,'white');text(22,62,group+'    ・    ゲーム内の定点比較',19,'#8edfc8')
    for i,(label,src,dst) in enumerate(items):
        x=16+i%cols*col;y=106+i//cols*pitch
        text(x,y,label)
        for j,f in enumerate([src,dst]):
            img=Image.open(f)
            assert abs(img.width/img.height-w/h)<.01
            page.paste(img.resize((w,h),Image.Resampling.LANCZOS),(x+j*(w+5),y+40))
    page.save(out/f'{filename}.jpg',quality=94,subsampling=0)
    page.save(dest/f'{filename}.webp',quality=87)
def pair(label,k):
    return label,before/(k+'.jpg'),after/(k+'.jpg')
def seg(i):
    return labels[i]+' → '+labels[i+1]
for district,start,end in [('A',0,4),('B',4,10)]:
    if len(sys.argv)>5 and district!=sys.argv[5]:continue
    course=labels[start]+' → '+labels[end]
    for tag,view,w,h,cols,suffix in [('PC','960-way',570,356,2,'沿線'),('Stations','960-platform',570,356,2,'駅構内'),('Up','320-way',240,518,2,'上り・軽量'),('Rain','393-platform',295,640,2,'夜雨・軽量')]:
        items=[]
        for i in range(start,end):
            if tag=='Stations' and i==9:continue
            key=view.replace('platform','way') if i==9 else view
            label=labels[i+1]+' → '+labels[i] if tag=='Up' else labels[i+1] if 'platform' in key else seg(i)
            items.append(pair(label,f'{i}-{key}'))
        sheet('Senshu-'+district+'-'+tag,('泉佐野 → 岸和田' if start else '岸和田 → 泉大津')+'　'+suffix if tag=='Up' else course+'　'+suffix,items,w,h,cols)
if (ref/'hamadera-roof.jpg').exists():
    sheet('Senshu-Reference','浜寺公園～諏訪ノ森と泉州　同一画角・同一高さ',
          [('沿線住宅　／　岸和田～蛸地蔵',ref/'hamadera-way.jpg',after/'4-960-way.jpg'),
           ('上屋　／　貝塚',ref/'hamadera-roof.jpg',after/'5-960-platform.jpg')],820,513,1,'左  浜寺公園～諏訪ノ森   /   右  泉州')
