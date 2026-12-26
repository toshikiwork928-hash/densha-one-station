"""python tools/south/land-board.py before after [group ...]"""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys,json,statistics,os
out=Path('docs/south-thirteen')
dirs=list(map(Path,sys.argv[1:3]))
logs=[{r['key']:r for r in map(json.loads,open(d/'views.jsonl'))} for d in dirs]
names='泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園 孝子 和歌山大学前 紀ノ川 和歌山市 和歌山港'.split()
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',21)
groups={'town':range(5),'shore':range(5,9),'pass':range(9,12),'port':[13]}
for group in sys.argv[3:] or groups:
 records=[]
 for up in ([False] if os.getenv("DAY") else [False,True]):
  w,h=(246,533) if up else (512,288)
  rows=groups[group];canvas=Image.new('RGB',(w*4+36,(h+50)*len(rows)+12),'#182531')
  draw=ImageDraw.Draw(canvas)
  for row,j in enumerate(rows):
   route='izumisano-misaki' if j<9 else 'misaki-wakayamako'
   i=j if j<9 else min(j-9,3)
   if up:i=(8 if j<9 else 3)-i
   a,b=names[j:j+2]
   y=row*(h+50)+10
   draw.text((12,y),(b+' → '+a+'　上り 夜雨 393px' if up else a+' → '+b+'　下り 昼 1152px'),font=font)
   draw.text((w*2+26,y),'駅間中央・着駅構内　各 左 61ebe45 ／ 右 更新後',font=font,fill='#9bdcc8')
   for offset in range(2):
    key=f"{route}{'-up' if up else ''}-{2*i+offset}-"+('393-rain' if up else '1152')
    before,after=[data[key] for data in logs]
    for field in ['v','cam','fov','trainS','light']:
     assert before[field]==after[field],(key,field)
    assert after['light']==int(up),(key,after['light'])
    records.append(dict(before=before,after=after))
    for n,d in enumerate(dirs):
     im=Image.open(d/(key+'.jpg'))
     canvas.paste(im.resize((w,h),Image.Resampling.LANCZOS),(8+(2*w+16)*offset+(w+4)*n,y+34))
  canvas.save(out/(group+('-rain' if up else '-day')+'.jpg'),quality=91)
 (out/(group+'.json')).write_text(json.dumps(records,ensure_ascii=False,indent=1))
 for phase in ['before','after']:
  print(group,phase,*(statistics.median(r[phase][k] for r in records) for k in ['calls','triangles','ms']))
