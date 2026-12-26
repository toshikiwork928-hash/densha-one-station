"""Turn completed game runs into machine-readable evidence and contact sheets."""
from pathlib import Path
from statistics import median
from collections import Counter
import json,sys,gzip
from PIL import Image,ImageDraw,ImageFont,ImageChops,ImageStat

src,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',19)
runs=[]
def save(im,name):
 im.save(out/(name+'.webp'),quality=84)
def board(cols,rows,w,h):
 return Image.new('RGB',(cols*w,rows*h),'#102535')
def tile(board,x,y,w,h,file,text):
 im=Image.open(file).convert('RGB')
 im.thumbnail((w-4,h-36),Image.Resampling.LANCZOS)
 board.paste(im,(x+(w-im.width)//2,y+32))
 ImageDraw.Draw(board).text((x+6,y+1),text,font=font.font_variant(size=min(19,int(19*(w-10)/font.getlength(text)))),fill='#e0f8ff')
def percentile(rows,key):
 seq=sorted(r[key] for r in rows)
 return [min(seq),median(seq),seq[int(.95*len(seq))],max(seq)]
def write(name,obj):
 data=json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
 (out/(name+'.json.gz')).write_bytes(gzip.compress(data,mtime=0))
for i in range(6):
 data={'frames':[]}
 failures=Counter()
 for line in (src/f'{i}.log').read_text().splitlines():
  key,value=line.split(' ',1)
  if key in ('failed','ERR'): failures[line]+=1
  elif key=='frame':data['frames'].append(json.loads(value))
  else:data[key]=json.loads(value)
 data['console']=dict(failures)
 rows=data['frames']
 plan=data['plan']
 assert len(rows)==sum(x[2] for x in plan)
 seq={p[1]:n for n,p in enumerate(plan)}
 prev=None
 for r in rows:
  im=Image.open(src/str(i)/('%03d-%02d.jpg'%(seq[r['tag']],r['j']))).convert('L')
  assert list(im.size)==r['px'] and not r['lost']
  w,h=im.size
  area=im.crop((w//5,h//4,w*4//5,h*3//5))
  r['meanY']=round(ImageStat.Stat(area).mean[0],1)
  if r['j']:
   assert prev['tag']==r['tag'] and prev['j']+1==r['j'] and r['s']>prev['s'] and r['t']>prev['t']
   r['diffY']=round(ImageStat.Stat(ImageChops.difference(last,area)).mean[0],2)
  prev,last=r,area
 st=data['finish']
 assert st['state']=='result' and not any(st['penalties'].values())
 assert [e[1] for e in st['events'] if e[0]=='arrive']==[s[0] for s in data['geometry']['segments']]
 data['stats']={k:percentile(rows,k) for k in ('calls','tri','readback','meanY')}
 print(i,st['stops'],st['overspeed'],data['stats'],len(rows),sum(r['j']>0 for r in rows))
 runs.append(data)
write('trace',runs)
write('roads',json.loads((src/'roads.json').read_text()))
def img(i,tag,j=0):
 n=next(n for n,p in enumerate(runs[i]['plan']) if p[1]==tag)
 return src/str(i)/('%03d-%02d.jpg'%(n,j))
for a in range(3):
 sheet=board(3,3,808,438)
 for m in range(9):
  k=a*9+m+1
  u,v=[p[0] for p in runs[0]['menu'][2][k-1:k+1]]
  for j,(i,t,title) in enumerate([(0,'way'+str(k),f'{k:02}  {u}～{v}'),(0,'in'+str(k),'昼 ↓ '+v),(1,'way'+str(28-k),'夜雨 ↑ 中間'),(1,'in'+str(28-k),'夜雨 ↑ '+u)]):
   tile(sheet,m%3*808+j*198,m//3*438,198,428,img(i,t),title)
 save(sheet,'main-'+str(a+1))
sheet=board(1,3,1664,420)
for m,(i,k,back,u,v) in enumerate([(2,1,2,'泉佐野','りんくうタウン'),(2,2,1,'りんくうタウン','関西空港'),(4,1,1,'紀ノ川','和歌山市')]):
 x=0
 for n,t,title in [(i,'way'+str(k),u+'～'+v),(i,'in'+str(k),'昼 ↓ '+v),(i+1,'way'+str(back),'夜雨 ↑ 中間'),(i+1,'in'+str(back),'夜雨 ↑ '+u)]:
  w=600 if n in (2,5) else 232
  tile(sheet,x,m*420,w,416,img(n,t),title)
  x+=w
save(sheet,'airport-kino')
for n in range(3):
 w,h=(180,401) if n==0 else (350,345)
 groups=[(i,t,k) for i in [2*n,2*n+1] for _,t,k in runs[i]['plan'] if k>1]
 sheet=board(max(k for _,_,k in groups),len(groups),w,h)
 for m,(i,t,k) in enumerate(groups):
  for j,row in enumerate(r for r in runs[i]['frames'] if r['tag']==t):
   tile(sheet,j*w,m*h,w,h,img(i,t,j),f"{i}  {t}  {row['s']:.1f}m")
 save(sheet,'burst-'+str(n))
sheet=board(1,2,1400,510)
for i in range(6):
 x,y,w=[(0,0,300),(300,0,300),(600,0,800),(0,510,300),(300,510,300),(600,510,800)][i]
 tile(sheet,x,y,w,508,src/str(i)/'hud.jpg',str(i)+'  '+runs[i]['selected'][1])
save(sheet,'hud')
for n in range(3):
 groups=[(i,t) for i in [2*n,2*n+1] for _,t,k in runs[i]['plan'] if k==1 and t.startswith(('extra','bridge'))]
 w,h=(185,405) if n==0 else (425,395)
 sheet=board(4,(len(groups)+3)//4,w,h)
 for m,(i,t) in enumerate(groups):
  tile(sheet,m%4*w,m//4*h,w,h,img(i,t),f'{i}  {t}')
 save(sheet,'detail-'+str(n))
