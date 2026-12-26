"""Review the three release gates. Usage: python tools/south/gate-board.py ROOT."""
import json,sys,statistics
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageStat
root=Path(sys.argv[1])
out=Path('docs/south/gate')
def read(name):
 rows=[json.loads(s) for s in (root/name/'views.jsonl').read_text().splitlines()]
 return {r['key']:r for r in rows}
old=read('gateold')
new=read('gate')
def font(n,bold=False):
 return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc',n,index=0)
def drawboard(name,title,keys,pair=False):
 w=780
 h=round(w*9/16)
 stride=h+71
 board=Image.new('RGB',(2*w+60 if pair else 2*w+498,110+len(keys)*stride),'#edf2f3')
 g=ImageDraw.Draw(board)
 g.rectangle((0,0,board.width,91),fill='#153a47')
 g.text((20,10),title,fill='white',font=font(30,True))
 g.text((20,52),'左から　旧版・今回　中画質 1152px 昼晴' if pair else '左から　PC 1152px 昼晴・夜雨　／　軽量 393px 昼晴・夜雨　　上下の進行方向別',fill='#b7e6dd',font=font(22))
 for i,(key,label) in enumerate(keys):
  y=101+stride*i
  row=new[key+'-1152'];v=row['v']
  g.text((22,y),label+'　　 '+str(round(v['s'],1))+' m',font=font(23,True),fill='#164057')
  for j,(folder,width,night) in enumerate([('gateold',1152,0),('gate',1152,0)] if pair else [('gate',1152,0),('gate',1152,1),('gate',393,0),('gate',393,1)]):
   k=key+'-'+str(width)+('-rain' if night else '')
   r=(new if folder=='gate' else old)[k]
   assert all(r[z]==row[z] for z in ['v','cam','trainS']),k
   if width==1152:assert r['fov']==row['fov']
   assert r['light']==night and r['trainS']==v['s']-25
   img=Image.open(root/folder/(k+'.jpg'))
   assert img.width==width and ImageStat.Stat(img.convert('L')).stddev[0]>2
   board.paste(img.resize((round(h*img.width/img.height),h),Image.Resampling.LANCZOS),([20,40+w,60+w*2,272+w*2][j],y+41))
 board.save(out/(name+'.jpg'),quality=94,subsampling=0)
def route(name,title,id,n,labels):
 keys=[(id+up+'-'+str(i+n),direction+'　'+labels[i]) for up,direction in [('', '下り'),('-up','上り')] for i in (range(2,-1,-1) if up else range(3))]
 drawboard(name,title,keys)
 drawboard(name+'-before',title,keys,True)
if sys.argv[2] in ('airport','all'):
 route('izumisano','泉佐野〜りんくうタウン','airport',0,['泉佐野','高架区間','りんくうタウン・本線側'])
 route('island','りんくうタウン〜関西空港','airport',3,['りんくうタウン・海側','関西空港連絡橋','関西空港'])
 drawboard('junction','空港線　構造と駅設備',list(zip(['airport-'+str(i) for i in [6,9,8,7,2,5,10,11]],['りんくうJCTの橋脚と地表','高架交差','連絡橋の桁下','関西空港中央の柱列','りんくうタウンの上屋','関西空港のホーム','駅横通路の折返し','空港島の取付道路'])),True)
if sys.argv[2] in ('river','all'):
 route('river','紀ノ川〜和歌山市','misaki-wakayamako',0,['紀ノ川','紀ノ川橋梁','和歌山市'])
 drawboard('banks','紀ノ川　河岸と駅の接続',[('misaki-wakayamako-'+str(i),s) for i,s in [(0,'紀ノ川の上屋'),(3,'北岸の護岸'),(4,'南岸の地表'),(2,'和歌山市の構内')]],True)
if sys.argv[2]=='all':
 assert len(old)==26 and len(new)==80
 (out/'camera.json').write_text(json.dumps(dict(old=old,new=new),indent=1)+'\n')
 for suffix in ('1152','1152-rain','393','393-rain'):
  rows=[r for k,r in new.items() if k.endswith(suffix) and int(k.split('-1152')[0].split('-393')[0].split('-')[-1])<(6 if k.startswith('airport') else 3)]
  assert len(rows)==18
  print(suffix,*[statistics.median(r[k] for r in rows) for k in ('calls','triangles','ms')])
