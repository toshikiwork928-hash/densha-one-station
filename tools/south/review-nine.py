"""Compare gameplay captures on the published southern course and on the nine-leg candidate."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageChops,ImageStat
import hashlib,json,sys
base=Path(sys.argv[1])
out=Path('docs/south-nine/release')
out.mkdir(exist_ok=True)
def index(d):
 return {r['key']:r for r in map(json.loads,(d/'views.jsonl').read_text().splitlines())}
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',19)
names=['泉佐野','羽倉崎','吉見ノ里','岡田浦','樽井','尾崎','鳥取ノ荘','箱作','淡輪','みさき公園']
def report(name,previous,current,labels):
 records=[]
 old,new=index(previous),index(current)
 for phone in ([False] if name=="mid" else [False,True]):
  keys=[k for k in new if k.endswith('rain')==phone]
  assert len(keys)==len(labels)
  w,h=(196,425) if phone else (496,279)
  cols=5 if phone else (2 if len(keys)==10 else 1)
  rows=(len(keys)+cols-1)//cols
  img=Image.new('RGB',((w*2+21)*cols+8,(h+44)*rows+8),'#17212a')
  draw=ImageDraw.Draw(img)
  for i,k in enumerate(keys):
   x,y=8+(i%cols)*(w*2+21),8+(i//cols)*(h+44)
   j=int(k.split('-up-')[-1].split('-')[0] if phone else k.split('-')[-2])
   label=labels[j] if name in ('pass','mid') else names[0 if phone else 9] if j==17 else labels[8-j//2 if phone else j//2]
   draw.text((x,y),label+'　左 '+('bb145ce' if name in ('pass','mid') else '前回')+' ／ 右 統合後',font=font,fill='#cae7de')
   for f in ['v','cam','trainS','light','fov']:assert old[k][f]==new[k][f],(k,f)
   files=[folder/(k+'.jpg') for folder in [previous,current]]
   a,b=[Image.open(f) for f in files]
   for col,image in enumerate([a,b]):img.paste(image.resize((w,h),Image.Resampling.LANCZOS),(x+col*(w+5),y+29))
   diff=ImageChops.difference(a,b)
   rec=dict(before=old[k],after=new[k],sha256=[hashlib.sha256(f.read_bytes()).hexdigest() for f in files],meanAbsRGB=ImageStat.Stat(diff).mean,peak=max(q[1] for q in diff.getextrema()))
   records.append(rec)
   if name in ('pass','mid'):
    assert new[k]['triangles']==old[k]['triangles'] and new[k]['calls']==old[k]['calls'],k
   print(k,old[k]['triangles'],new[k]['triangles'],round(max(rec['meanAbsRGB']),4),rec['peak'])
  img.save(out/(name+('-night' if phone else '-day')+'.jpg'),quality=92)
 (out/(name+'.json')).write_text(json.dumps(records,ensure_ascii=False,indent=1))
assert (base/'base9.geo').read_bytes()==(base/'nine.geo').read_bytes()
report('pass',base/'base',base/'candidate',['孝子峠','和歌山大学前側','紀ノ川側','和歌山港','和歌山市側'])
report('mid',base/'mid8895',base/'mid8896',['みさき公園〜孝子','孝子〜和歌山大学前','和歌山大学前〜紀ノ川','紀ノ川〜和歌山市','和歌山市〜和歌山港'])
report('coast',base/'../edge/evidence/after',base/'coastal',[a+'〜'+b for a,b in zip(names,names[1:])]+['駅'])
# The dispatch menu uses the joined course. Capture the two approaches to
# Misakikoen and the pre-existing pass, river and port in the same session.
trains=index(base/'through-views')
assert len(trains)==10
for key,d in trains.items():
 assert d['light']==int('rain' in key) and d['triangles']>0
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',18)
board=Image.new('RGB',(1020,5*463+8),'#17212a')
draw=ImageDraw.Draw(board)
for row,title in enumerate(['みさき公園手前','みさき公園発車後','孝子峠','紀ノ川','和歌山港']):
 y=8+row*463
 for rev in [False,True]:
  x=806 if rev else 9
  key='izumisano-wakayamako'+('-up' if rev else '')+'-'+str(row)+('-393-rain' if rev else '-1152')
  image=Image.open(base/'through-views'/(key+'.jpg'))
  draw.text((x,y),('上り 夜雨' if rev else '下り 昼　'+title),font=font,fill='#cae7de')
  board.paste(image.resize((194,420) if rev else (780,439),Image.Resampling.LANCZOS),(x,y+23))
board.save(out/'through.jpg',quality=92)
(out/'through.json').write_text(json.dumps(trains,ensure_ascii=False,indent=1))
