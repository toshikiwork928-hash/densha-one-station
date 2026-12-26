"""python tools/south/release-boards.py baseline previous reviewed destination"""
from PIL import Image, ImageDraw, ImageFont, ImageStat, ImageChops
from pathlib import Path
import sys,json
folders=[Path(p) for p in sys.argv[1:4]]
dest=Path(sys.argv[4]);dest.mkdir(exist_ok=True,parents=True)
rows=[{o['key']:o for o in map(json.loads,open(f/'views.jsonl'))} for f in folders]
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',17)
labels=['本番相当版  7db8067','修正前  b9df1e2','公開候補  dc5cd72']
names={0:'泉佐野',2:'りんくうタウン',3:'りんくうタウン 海側',4:'空港連絡橋',5:'関西空港',6:'りんくう JCT',10:'駅横通路',11:'島内道路'}
outside=['泉佐野〜羽倉崎','羽倉崎〜吉見ノ里','吉見ノ里〜岡田浦','岡田浦〜樽井','樽井〜尾崎','尾崎〜鳥取ノ荘','鳥取ノ荘〜箱作','箱作〜淡輪','淡輪〜みさき公園','みさき公園〜孝子','孝子〜和歌山大学前','和歌山大学前〜紀ノ川','和歌山市〜和歌山港']
record={}
def frame(k,i):
 o=rows[i][k]
 assert all(o[t]==rows[0][k][t] for t in ['v','cam','fov','trainS','light']),k
 record.setdefault(k,{})[labels[i]]=o
 return Image.open(folders[i]/(k+'.jpg')).convert('RGB')
for name,mode,w,h in [('phone','393-rain',393,852),('night','1152-rain',640,360),('day','1152',640,360),('scope','640',480,270)]:
 keys=[k for k in rows[0] if k.endswith('-'+mode) and k in rows[2]]
 assert len(keys)=={'day':12,'night':9,'phone':3,'scope':13}[name],(name,len(keys))
 cols=[0,2] if name=='scope' else [0,1,2]
 result=Image.new('RGB',(w*len(cols),(h+34)*len(keys)),(17,30,44))
 dr=ImageDraw.Draw(result)
 for j,k in enumerate(keys):
  idx=int(k[:-len(mode)-1].split('-')[-1])
  station=(names[idx] if 'airport' in k else ['紀ノ川','紀ノ川橋梁','和歌山市'][idx])+(' 上り' if '-up-' in k else ' 下り') if name!='scope' else outside[idx if k.startswith('izumisano') else 9+idx]+' '+str(round(rows[0][k]['v']['s']))+' m'
  for n,i in enumerate(cols):
   x,y=w*n,j*(h+34)
   dr.text((x+10,y+3),labels[i]+'   '+station,fill='white',font=font)
   im=frame(k,i)
   result.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y+34))
   if i==2 and name=='scope':
    diff=ImageChops.difference(im,frame(k,0))
    record[k]['MAE']=sum(ImageStat.Stat(diff).mean)/3
    record[k]['max']=max(q for p,q in diff.getextrema())
    print(k,record[k]['MAE'],record[k]['max'])
   if name in ['phone','night'] and k.startswith('airport-') and '-up-' not in k:
    W,H=im.size
    region=im.crop((W//2,H//2,W,H))
    record[k][labels[i]]['yellowPixels']=sum(r>110 and g>78 and b<.49*r and .58*r<g<.94*r for r,g,b in (region.get_flattened_data() if hasattr(region,"get_flattened_data") else region.getdata()))
  if 'yellowPixels' in record[k][labels[0]]:print(k,[record[k][l]['yellowPixels'] for l in labels])
 result.save(dest/(name+'.jpg'),quality=94,subsampling=0)
 result.thumbnail((790,1700))
 result.save('/tmp/'+name+'-check.jpg',quality=92)
(dest/'camera.json').write_text(json.dumps(record,ensure_ascii=False,indent=1)+'\n')
print(len(record),'views')
