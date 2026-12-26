"""Join same-view browser frames, without cropping or retouching. Use Noto Sans CJK JP."""
from pathlib import Path
import sys,json,statistics
from PIL import Image,ImageDraw,ImageFont,ImageChops
before,after,dest,report=map(Path,sys.argv[1:])
dest.mkdir(parents=True,exist_ok=True)
report.mkdir(parents=True,exist_ok=True)
def read(folder):
 return {v['key']:v for v in map(json.loads,(folder/'views.jsonl').read_text().splitlines())}
old,new=read(before),read(after)
names=['浜寺公園〜諏訪ノ森　基準','泉佐野〜羽倉崎','羽倉崎〜吉見ノ里','吉見ノ里〜岡田浦','岡田浦〜樽井','樽井〜尾崎','尾崎〜鳥取ノ荘','鳥取ノ荘〜箱作','箱作〜淡輪','淡輪〜みさき公園','みさき公園〜孝子','孝子〜和歌山大学前','和歌山大学前〜紀ノ川','紀ノ川〜和歌山市','和歌山市〜和歌山港','泉佐野〜りんくうタウン','りんくうタウン〜関西空港','関西空港駅　人工地盤下']
base=['shiokaze-0']+['izumisano-misaki-'+str(i) for i in range(9)]+['misaki-wakayamako-'+str(i) for i in range(5)]+['airport-0','airport-1','airport-2']
items=list(zip(base,names))
extra=[('shiokaze-1','浜寺公園北　阪堺線の橋'),('izumisano-misaki-9','吉見ノ里手前の住宅'),('izumisano-misaki-11','箱作〜淡輪　海岸方向'),('misaki-wakayamako-1','孝子の坑口と法面'),('misaki-wakayamako-5','和歌山港手前の住宅'),('misaki-wakayamako-7','和歌山港　フェリー連絡通路'),('airport-5','りんくうタウン　駅前道路'),('airport-1','空港連絡橋　線路階'),('airport-2','関西空港　ホーム')]
def font(size,bold=False):
 return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc',size,index=0)
def pair(key):
 a,b=old[key],new[key]
 width=int(key.split('-')[-1])
 for k in ['v','cam','light','fov']:assert a[k]==b[k],(key,k)
 assert a['light']==int(width==393)
 images=[Image.open(folder/(key+'.jpg')).convert('RGB') for folder in [before,after]]
 assert images[0].size==images[1].size==(width,{1152:648,800:450,320:568,393:852}[width])
 return images
def sheet(filename,heading,source,cols,w,rows,quality="低画質"):
 h=round(w*{1152:648,320:568,393:852}[source]/source)
 gutter=34; step=2*w+4+gutter
 rh=h+65; H=156+rh*((len(rows)+cols-1)//cols)+66
 im=Image.new('RGB',(cols*step+gutter,H),'#f0f4f3')
 d=ImageDraw.Draw(im)
 d.rectangle((0,0,im.width,139),fill='#0f3544')
 d.text((gutter,12),heading,font=font(47,True),fill='white')
 mode='夜・雨' if source==393 else '昼・晴れ'
 d.text((gutter,84),f'左　main 224170f　　 右　南部改修案　　 ｜　{source}px 幅　{mode}　{quality}　同一地点・同一画角',font=font(25),fill='#d2f5ee')
 for i,(slug,title) in enumerate(rows):
  x=gutter+(i%cols)*step; y=156+i//cols*rh
  key=f'{slug}-{source}'
  d.text((x,y+3),title,font=font(25,True),fill='#123846')
  label=f"{old[key]['v']['s']} m"
  d.text((x+2*w+4,y+10),label,anchor='ra',font=font(18),fill='#416571')
  for j,img in enumerate(pair(key)):
   im.paste(img.resize((w,h),Image.Resampling.LANCZOS),(x+j*(w+4),y+47))
 d.text((gutter,H-53),'南海電車 運転シミュレーター　｜　距離は各コースのゲーム内座標。Chromiumでの検査用視点。実機性能・全線の検収は未確認。',font=font(21),fill='#365761')
 im.save(dest/filename,quality=93,subsampling=0)
 print(filename,im.size)
sheet('南部16駅間-PC.jpg','南部・空港線　16駅間と浜寺公園の比較',1152,2,562,items)
sheet('南部16駅間-スマホ幅.jpg','南部・空港線　スマホ幅で見る16駅間',320,3,306,items)
sheet('南部重点地点-近景.jpg','海岸・山間・港・空港線　近景と構造物',1152,1,887,extra)
sheet('南部重点地点-夜雨.jpg','南部・空港線　夜雨の視認性',393,2,375,[items[i] for i in [0,1,5,6,8,11,13,14,15,16]])
records=[]
assert len(old)==len(new)==107 and old.keys()==new.keys()
for k in old:
 l,r=pair(k)
 diff=ImageChops.difference(l,r).convert('L')
 records.append(dict(key=k,old=old[k],new=new[k],pixels12=sum(diff.histogram()[12:])))
(report/'views.json').write_text(json.dumps(records,ensure_ascii=False,indent=1)+'\n')
for width in [1152,800,320,393]:
 scope=[v for v in records if v['key'].endswith('-'+str(width)) and not v['key'].startswith('shiokaze')]
 print(width,len(scope),*[statistics.median(v[side][m] for v in scope) for m in ['calls','triangles','ms'] for side in ['old','new']])

if (before.parent/'d0/views.jsonl').exists():
 before,after=before.parent/'d0',before.parent/'d1'
 old,new=read(before),read(after)
 sheet('南部重点地点-駅設備と鋼材.jpg','関西空港駅のホームと連絡橋の細部',1152,1,1056,
  [('airport-0','関西空港　成形座席と鋼製脚'),('airport-1','連絡橋　上弦材の接合部'),('airport-2','関西空港　自販機と周辺の設備')],'中画質')
 (report/'detail.json').write_text(json.dumps([dict(old=old[k],new=new[k]) for k in old],indent=1)+'\n')
if (before.parent/'j1/views.jsonl').exists():
 before,after=before.parent/'j0',before.parent/'j1'
 old,new=read(before),read(after)
 sheet('南部重点地点-りんくうJCT.jpg','りんくうJCT　道路と鉄道の高さ',1152,1,1056,
  [('airport-0','駅側から　ループと本線の交差'),('airport-1','海側の取付道路と合流部'),('airport-2','線路階　橋の下を通過')])
 (report/'junction.json').write_text(json.dumps([dict(old=old[k],new=new[k]) for k in old],indent=1)+'\n')
