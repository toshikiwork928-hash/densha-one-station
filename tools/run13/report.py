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
for i in range(4):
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
 print(i,len(st['stops']),st['overspeed'],data['stats'],len(rows),sum(r['j']>0 for r in rows))
 runs.append(data)
write('trace',runs)
def img(i,tag,j=0):
 n=next(n for n,p in enumerate(runs[i]['plan']) if p[1]==tag)
 return src/str(i)/('%03d-%02d.jpg'%(n,j))
def names(i):
 return [runs[i]['selected'][1]]+[s[0] for s in runs[i]['geometry']['segments']]
for group in range(2):
 sheet=board(2,3,895,485)
 for n in range(6):
  k=group*6+n+1
  u,v=names(0)[k-1:k+1]
  for j,(i,t,title) in enumerate([(0,'way'+str(k),f'{k:02} {u}～{v}'),(0,'in'+str(k),'昼 ↓ '+v),(1,'way'+str(13-k),'夜雨 ↑ 中間'),(1,'in'+str(13-k),'夜雨 ↑ '+u)]):
   tile(sheet,n%2*895+j*220,n//2*485,220,475,img(i,t),title)
 save(sheet,'coast' if not group else 'pass')
sheet=board(3,4,560,385)
for i in [2,3]:
 for j,t in enumerate(['extra1-0.18','extra1-0.34','way1','extra1-0.68','extra1-0.83','in1']):
  row=next(r for r in runs[i]['frames'] if r['tag']==t)
  tile(sheet,j%3*560,((i-2)*2+j//3)*385,560,385,img(i,t),('0603 夕方 和歌山港行' if i==2 else '0606 夜雨 和歌山市まで')+f"   {row['s']:.0f}m")
save(sheet,'port')
for kind in ['series','structures']:
 for a in [0,2]:
  shots=[(i,r) for i in [a,a+1] for r in runs[i]['frames'] if (r['tag'].startswith(('bridge','tunnel')) if kind=='structures' else any(t==r['tag'] and count>1 for _,t,count in runs[i]['plan']))]
  if not shots: continue
  w,h=(226,481) if a==0 else (440,309)
  sheet=board(4,(len(shots)+3)//4,w,h)
  for j,(i,r) in enumerate(shots):
   tile(sheet,j%4*w,j//4*h,w,h,img(i,r['tag'],r['j']),f"{i}  {r['tag']}   {r['s']:.1f}m")
  save(sheet,kind+str(a))
sheet=board(1,2,1310,622)
for i in range(4):
 w=300 if i<2 else 1010
 tile(sheet,0 if i<2 else 300,i%2*622,w,622,src/str(i)/'hud.jpg',str(i)+'  '+runs[i]['selected'][1]+'発')
save(sheet,'hud')
times=[json.loads(line) for line in (out/'times.jsonl').read_text().splitlines()]
with open(out/'stops.tsv','w') as f:
 print('train','from','to','close_s','depart_s','dep_diff_s','arrive_s','arr_diff_s','error_m',sep='\t',file=f)
 for i,d in enumerate(runs):
  events=d['finish']['events']
  sch=times[i]
  assert d['selected'][5]==sch['service'] and d['selected'][6]['timeOfDay']==sch['time']
  assert names(i)==[item[0] for item in sch['stops']]
  for j,(u,v) in enumerate(zip(names(i),names(i)[1:])):
   def get(k,name=u):return next(e for e in events if e[:2]==[k,name])
   arr=get('arrive',v)
   shut=get('doorsClosed')
   dep=get('depart')
   assert get('doorWarning')[4]=='open' and get('doorClose')[4]=='closing'
   assert shut[4]==dep[4]=='closed' and shut[3]<=dep[3]<arr[3]
   if j:assert get('doorOpen')[4]=='open'
   print(sch['no'],u,v,*[round(x,3) for x in [shut[3],dep[3],dep[3]-sch['stops'][j][3],arr[3],arr[3]-sch['stops'][j+1][2]]],round(arr[5]['err'],3),sep='\t',file=f)
