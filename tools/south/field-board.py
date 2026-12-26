"""Pair unedited game captures, verify camera data and save full comparisons."""
from pathlib import Path
import sys,json,statistics as stats,math
from PIL import Image, ImageFont, ImageDraw, ImageStat
root,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True,parents=True)
source=Path(__file__).with_name('sheets.py').read_text()
exec(source[source.index('names=['):source.index('extra=')])
def font(n,b=False):
 return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if b else 'Regular')+'.ttc',n,index=0)
def load(folder):
 p=root/folder/'views.jsonl'
 return {r['key']:r for r in map(json.loads,p.read_text().splitlines())}
def pair(a,b,width,rain,labels,cols,tw,name,heading):
 old,new=load(a),load(b)
 suffix='-'+str(width)+('-rain' if rain else '')
 data=[]
 h=round(tw*{1152:648/1152,320:568/320,393:852/393}[width]);g=22
 canvas=Image.new('RGB',((tw*2+g)*cols+g,137+(h+64)*math.ceil(len(labels)/cols)), '#e9f0ef')
 draw=ImageDraw.Draw(canvas)
 draw.rectangle((0,0,canvas.width,103),fill='#14343d')
 draw.text((22,8),heading,font=font(32,True),fill='#ffffff')
 draw.text((23,58),'左  3c0a7c8    ／    右  南部 改修後        '+str(width)+' px   '+('夜・雨' if rain else '昼・晴')+'    '+('中画質' if name=='focus' else '低画質')+'    同じ視点・画角',font=font(21),fill='#a9dcd6')
 for j,(key,label) in enumerate(labels):
  k=key+suffix
  x=g+(j%cols)*(tw*2+g);y=112+j//cols*(h+64)
  p,q=old[k],new[k]
  for t in ['v','cam','fov','light']:assert p[t]==q[t],(k,t,p[t],q[t])
  draw.text((x,y),label,font=font(22,True),fill='#193e48')
  draw.text((x+tw*2-2,y+17),str(p['v']['s'])+' m',anchor='rm',font=font(16),fill='#526869')
  for f,r,dx in [(a,p,0),(b,q,tw)]:
   im=Image.open(root/f/(k+'.jpg'))
   assert im.width==width and ImageStat.Stat(im.convert('L')).stddev[0]>3,(k,f)
   r['track_luma']=round(ImageStat.Stat(im.convert('L').crop((width*.33,im.height*.62,width*.67,im.height*.94))).mean[0],1)
   canvas.paste(im.resize((tw,h),Image.Resampling.LANCZOS),(x+dx,y+42))
  data.append([p,q])
 canvas.save(out/(name+'.jpg'),quality=92,subsampling=0)
 print(name,len(data),[[round(stats.median(k[t]for k in rows),1)for t in ['calls','triangles','ms','track_luma']]+[sorted(k['ms']for k in rows)[math.ceil(.95*len(rows))-1]]for rows in zip(*data)])
 return data
checks=[]
for w,c,t in [(1152,2,594),(320,3,320),(393,3,345)]:
 for n in [False,True]:
  key=str(w)+('-night' if n else '-day')
  checks+=pair('pre','after',w,n,items,c,t,key,'南部・空港線   16駅間と浜寺の基準視点')
extra=[('shiokaze-0','浜寺公園北　基準'),('shiokaze-1','浜寺公園北　沿道'),('izumisano-misaki-0','箱作〜淡輪　海岸'),('izumisano-misaki-1','尾崎手前の沿道'),('misaki-wakayamako-0','孝子　坑口と法面'),('misaki-wakayamako-1','紀ノ川　河面'),('misaki-wakayamako-3','紀ノ川　下弦材'),('misaki-wakayamako-2','和歌山港　フェリー連絡通路'),('airport-0','関西空港　共通ベンチ'),('airport-1','空港連絡橋　接合部'),('airport-2','関西空港　列柱と天井')]
if (root/'afocus/views.jsonl').exists():
 checks+=pair('bfocus','afocus',1152,False,extra,1,872,'focus','駅・橋・沿線の近景')
(out/'camera.json').write_text(json.dumps(checks,ensure_ascii=False,indent=1)+'\n')
