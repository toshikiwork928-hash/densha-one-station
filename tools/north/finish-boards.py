"""Source images come from focus.py on both Vite trees. Preserve original pixels."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
old,new,ref,out=map(Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
for name,views in {
 'Yamato':['underside','side','water','rail'],
 'Shichido':['seat','bench','platform'],
 'Hamadera':['rail','platform','city']}.items():
 width=960; pitch=586
 im=Image.new('RGB',(1928,90+len(views)*pitch),'#102637')
 d=ImageDraw.Draw(im)
 def title(x,y,txt,size,c='white'):
  font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size)
  d.text((x,y),txt,font=font,fill=c,anchor='lt')
 title(22,14,{'Yamato':'大和川橋梁 × 阪神高速15号堺線','Shichido':'七道駅　成形ベンチとホーム','Hamadera':'浜寺公園〜諏訪ノ森  /  堺〜七道〜住ノ江'}[name],32)
 title(22,60,'昼・晴天　960 × 540　ゲーム内の検査カメラ　　左から右へ比較',19,'#95d8cd')
 for j,key in enumerate(views):
  y=90+j*pitch
  for i,path in enumerate([ref if name=='Hamadera' else old,new]):
   a=Image.open(path/(key+'.jpg'));assert a.size==(960,540)
   x=i*968
   title(x+22,y+10,(['浜寺側','大阪市内側'] if name=='Hamadera' else ['旧版  747ffdd 相当','修正版'])[i],21,'#95d8cd' if i else 'white')
   im.paste(a,(x,y+40))
 im.save(out/(name+'.jpg'),quality=95,subsampling=0)
 im.save(Path('docs/north/finish')/(name+'.webp'),quality=89)
