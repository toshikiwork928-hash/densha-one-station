"""Compare the blossom / curve / steel revision with 3ac1eef and Hamadera."""
from pathlib import Path
exec(Path('tools/sakura/boards.py').read_text().split('for width in [1152')[0])
out=out/'spring'
out.mkdir(exist_ok=True)
for width in (1152,393,320):
 items=[]
 for i,wet in [(2,False),(4,False),(6,False),(2,True),(6,True),(13,True),(4,True),(13,False)]:
  key=f'sakuragaoka-{i}-{width}'+('-rain' if wet else '')
  a,b=old[key],new[key]
  for f in ('cam','v','trainS','light','fov'):assert a[f]==b[f],(key,f)
  assert a['light']==int(wet)
  metrics.append([a,b])
  items.append((labels[i]+('　夜雨' if wet else '　昼')+'　左 3ac1eef　右 修正後',img('old',key),img('new',key)))
 grid(str(width),items,720 if width==1152 else 293,405 if width==1152 else (635 if width==393 else 520),1 if width==1152 else 2)
 print(width,[(int(statistics.median(m[j][k] for m in metrics[-8:])),max(m[j][k] for m in metrics[-8:])) for j in (0,1) for k in ('calls','triangles')])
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
key='sakuragaoka-20-1152-rain'
a,b=[rows(folder)[key] for folder in ('bank8921','bank8920')]
for f in ('cam','v','trainS','light','fov'):assert a[f]==b[f]
assert a['trainS']==1715 and a['light']==1
(out/'bridge.json').write_text(json.dumps([a,b])+'\n')
items=[]
for i,desc in [(6,'橋上　進行方向'),(13,'対岸　列車の後方'),(20,'橋上　反対向き')]:
 k=f'sakuragaoka-{i}-1152-rain'
 items.append((desc+'　夜雨　左 3ac1eef　右 修正後',img('bank8921' if i==20 else 'old',k),img('bank8920' if i==20 else 'new',k)))
grid('bridge',items,928,522,1)
grid('cab-low',[('393px 夜雨　左 基準版　右 候補',img('old','low'),img('new','low'))],393,852,1)
