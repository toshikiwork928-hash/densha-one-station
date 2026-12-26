"""Join 16 southbound cab positions of the original lower-quality run."""
import json,sys
from PIL import Image,ImageDraw,ImageFont,ImageStat
from pathlib import Path
src,out=map(Path,sys.argv[1:])
s=Path(__file__).with_name('sheets.py').read_text()
exec(s[s.index('names=['):s.index('extra=')])
def font(n,b=False):
 return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if b else 'Regular')+'.ttc',n,index=0)
rows={r['key']:r for r in map(json.loads,(src/'stats.jsonl').read_text().splitlines())}
assert len(rows)==48
for start in [1,9]:
 board=Image.new('RGB',(1812,8*563+119),'#e7eeed')
 g=ImageDraw.Draw(board)
 g.rectangle((0,0,1812,100),fill='#14343d')
 g.text((22,9),'南部・空港線　運転台　下り　'+str(start)+'〜'+str(start+7)+' 駅間目',font=font(32,True),fill='white')
 g.text((22,55),'左から  800 px 昼晴　／　320 px 昼晴　／　393 px 夜雨　　低画質・Chromium ソフトウェア描画',font=font(23),fill='#cadfd8')
 for i in range(8):
  k,label=items[start+i];y=117+i*563
  g.text((20,y),label,font=font(26,True),fill='#153943')
  g.text((1792,y+18),str(rows[k+'-800']['s'])+' m',font=font(20),anchor='rm',fill='#395359')
  for w,x,d in [(800,20,896),(320,941,422),(393,1380,410)]:
   key=k+'-'+str(w)
   img=Image.open(src/(key+'.jpg'))
   assert img.width==w and ImageStat.Stat(img.convert('L')).stddev[0]>4 and rows[key]['light']==(w==393)
   h=504;size=round(h*img.width/img.height)
   board.paste(img.resize((size,h),Image.Resampling.LANCZOS),(x+(d-size)//2,y+40))
 board.save(out/('cab'+str(start)+'.jpg'),quality=93,subsampling=0)
(out/'cab.json').write_text(json.dumps(rows,indent=1)+'\n')
