"""Build paired QA sheets from fixed dev inspector images."""
import sys,json,statistics
from pathlib import Path
from PIL import Image,ImageFont,ImageDraw
base=Path(sys.argv[1]); out=Path('docs/sakura')
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',18)
def rows(d):
 return {x['key']:x for x in map(json.loads,(base/('final' if d=='new' else d)/'views.jsonl').read_text().splitlines())}
old,new,ref=map(rows,['old','new','hamadera'])
labels='桜ヶ丘 桜ヶ丘発車 桜並木 住宅地 丘陵の曲線 みなと川西詰 主桁 橋上 東詰 みなと川進入 みなと川駅 駅から桜ヶ丘方 東側の市街地 桁を逆向きに見る 曲線を振り返る 住宅の外構 桜ヶ丘方 橋梁と両岸 駅前広場 ホームの庇'.split()
metrics=[]
def img(folder,key):
 return Image.open(base/('final' if folder=='new' else folder)/(key+'.jpg'))
def grid(name,items,w,h,cols):
 canvas=Image.new('RGB',((2*w+22)*cols+8,(h+44)*((len(items)+cols-1)//cols)+8),'#142331')
 pen=ImageDraw.Draw(canvas)
 for j,(title,left,right) in enumerate(items):
  x,y=8+j%cols*(w*2+22),8+j//cols*(h+44)
  pen.text((x+3,y),title,font=font,fill='#f6edd6')
  for dx,im in [(0,left),(w+5,right)]:
   canvas.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x+dx,y+31))
 canvas.save(out/(name+'.jpg'),quality=92,subsampling=0)
for width in [1152,393,320]:
 pc=width==1152
 for wet in [False,True]:
  items=[]
  for i,label in enumerate(labels):
   key=f'sakuragaoka-{i}-{width}'+('-rain' if wet else '')
   a,b=old[key],new[key]
   for f in ('cam','v','trainS','light','fov'):assert a[f]==b[f],(key,f,a[f],b[f])
   assert a['light']==int(wet)
   metrics.append([a,b])
   title=f'{label}　{width}px　'+('夜雨' if wet else '昼')+'　左 1753dc0　右 候補'
   items.append((title,img('old',key),img('new',key)))
  grid(str(width)+('-rain' if wet else '-day'),items,496 if pc else 224,279 if pc else (486 if width==393 else 398),2 if pc else 4)
  print(width,wet,[(int(statistics.median(m[j][k] for m in metrics[-20:])),max(m[j][k] for m in metrics[-20:])) for j in (0,1) for k in ('calls','triangles')])
(out/'views.json').write_text(json.dumps(metrics,separators=(',',':'))+'\n')
items=[]
for wet in (False,True):
 for i,j in [(0,2),(1,6)]:
  r=f'shiokaze-{i}-1152'+('-rain' if wet else '')
  k=f'sakuragaoka-{j}-1152'+('-rain' if wet else '')
  assert new[k]['fov']==ref[r]['fov']
  items.append((('夜雨' if wet else '昼')+'　左 浜寺区間　右 '+labels[j]+'　PC・中画質',img('hamadera',r),img('new',k)))
grid('reference',items,720,405,1)
items=[('桜ヶ丘 → みなと川　開発入口からの走行　左 基準版　右 候補',img('old','mid'),img('new','mid'))]
grid('cab',items,800,450,1)
grid('cab-low',[('393px 夜雨　左 基準版　右 候補',img('old','low'),img('new','low'))],393,852,1)
for width in [1152,393]:
 items=[]
 for k,wet in [(2,False),(4,False),(6,False),(17,False),(10,True),(13,True)]:
  key=f'sakuragaoka-{k}-{width}'+('-rain' if wet else '')
  items.append((labels[k]+('　夜雨' if wet else '　昼')+'　左 1753dc0　右 候補',img('old',key),img('new',key)))
 grid('highlights-'+str(width),items,736 if width==1152 else 305,414 if width==1152 else 661,1 if width==1152 else 3)
