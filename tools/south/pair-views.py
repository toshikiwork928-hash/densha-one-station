"""Assemble equal-camera screenshots saved by views.cjs. No colour edits."""
import json,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
old,new,out=map(Path,sys.argv[1:4])
title=sys.argv[4]
def frames(p):return {r['key']:r for r in map(json.loads,(p/'views.jsonl').read_text().splitlines())}
a,b=frames(old),frames(new)
assert a.keys()==b.keys()
data=[]
def font(sz):
 return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',sz,index=0)
for wet in [False,True]:
 keys=[k for k in a if ('rain' in k)==wet]
 if not keys:continue
 w,h,n=(393,852,2) if wet else (803,452,1)
 sheet=Image.new('RGB',((w*2+22)*n+22,110+((len(keys)+n-1)//n)*(h+75)),'#e7efee')
 g=ImageDraw.Draw(sheet);g.rectangle((0,0,sheet.width,94),fill='#173e44')
 g.text((22,11),title,font=font(31),fill='white')
 g.text((22,54),'左  変更前    ／    右  地域修正     同一カメラ   '+('393px 夜雨' if wet else '1152px 昼晴'),font=font(21),fill='#b5ebdb')
 for i,k in enumerate(keys):
  assert all(a[k][p]==b[k][p] for p in ('cam','v','fov','light'))
  data.append([a[k],b[k]])
  x=22+i%n*(w*2+22);y=109+i//n*(h+75);v=a[k]['v']
  g.text((x,y),f"距離 {v['s']} m　　 横位置 {v['lat']} m　　 高さ {v['y']} m",font=font(22),fill='#173e44')
  for j,src in enumerate((old,new)):
   im=Image.open(src/(k+'.jpg'))
   sheet.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x+j*w,y+40))
 sheet.save(out/('rain.jpg' if wet else 'day.jpg'),quality=93,subsampling=0)
(out/'camera.json').write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
