"""Assemble the optional waterway and normal-route contact sheets."""
from pathlib import Path
import sys
from PIL import Image,ImageDraw,ImageFont
before,after,pc,phone,out=map(Path,sys.argv[1:6])
banks='--banks' in sys.argv
if banks:sys.argv.remove('--banks')
dest=Path('docs/senshu/banks' if banks else 'docs/senshu')
dest.mkdir(exist_ok=True)
def sheet(name,rows,w,h):
    if banks:name=name.replace('Senshu-','Senshu-Final-')
    im=Image.new('RGB',(2*w+36,len(rows)*(h+61)+10),'#eff3f4')
    draw=ImageDraw.Draw(im)
    font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',22)
    for i,(title,a,b) in enumerate(rows):
        y=10+(h+61)*i
        draw.text((12,y+8),title.replace("7db8067","2ed626d") if banks else title,font=font,anchor='lt',fill='#123244')
        for j,path in enumerate([a,b]):
            photo=Image.open(path)
            photo.thumbnail((w,h),Image.Resampling.LANCZOS)
            im.paste(photo,(12+j*(w+12)+(w-photo.width)//2,y+44))
    im.save(out/(name+'.jpg'),quality=94,subsampling=0)
    im.save(dest/(name+'.webp'),quality=88)

if '--entry' in sys.argv:
    sheet('Senshu-Entry',[(title+'　通常入口　PC  ／  393px',pc/(route+'.jpg'),phone/(route+'.jpg'))
      for route,title in [('kishiwada','泉大津 → 忠岡'),('kishiwada-up','忠岡 → 泉大津')]],800,500)
else:
    def pair(region,n,label):
        f=f'{region}-detail-{n}.jpg'
        return label+'　7db8067  ／  地域候補',before/f,after/f
    sheet('Senshu-Rivers',[pair('kishiwada',0,'大津川'),pair('kishiwada',1,'春木川'),
        pair('izumisano',0,'津田川'),pair('izumisano',1,'近木川'),pair('izumisano',2,'見出川')],650,407)
    sheet('Senshu-Streets',[pair('kishiwada',2,'忠岡～春木'),pair('izumisano',3,'近木川の河岸'),
         pair('izumisano',4,'井原里の交差点'),pair('izumisano',5,'泉佐野手前')],650,407)
