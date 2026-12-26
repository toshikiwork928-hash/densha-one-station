"""Pair the reference corridor with both cuttings from views.cjs focus and quay."""
import json,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
reference,cutting,dest=map(Path,sys.argv[1:])
sheet=Image.new('RGB',(2340,1440),'#e7efee')
g=ImageDraw.Draw(sheet)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',29,index=0)
g.rectangle((0,0,2340,64),fill='#14343d')
g.text((13,10),'浜寺と南部の坑口　中画質・昼晴　1152 × 648 px　高さ 3.7 m　横位置 1 m　画角 58°',font=font,fill='white')
data=[]
for i,(src,key,label) in enumerate([(reference,'shiokaze-0-1152','浜寺の基準　前回撮影　6070 m'),(cutting,'misaki-wakayamako-0-1152','孝子〜和歌山大学前　4950 m'),(cutting,'misaki-wakayamako-1-1152','和歌山大学前〜紀ノ川　7556 m')]):
 row=next(r for r in map(json.loads,(src/'views.jsonl').read_text().splitlines()) if r['key']==key)
 p=row['v']
 assert (p['lat'],p['y'],p['ls']-p['s'],p['llat'],p['ly'],row['light'],row['fov'])==(1,3.7,27,2,2.2,0,58)
 im=Image.open(src/(key+'.jpg'));assert im.size==(1152,648)
 x,y=[(594,75),(12,756),(1176,756)][i]
 g.text((x,y-6),label,font=font,fill='#14343d')
 sheet.paste(im,(x,y+34));data.append(row)
sheet.save(dest/'portal.jpg',quality=94,subsampling=0)
(dest/'portal.json').write_text(json.dumps(data,indent=1)+'\n')
