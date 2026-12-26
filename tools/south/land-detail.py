"""python tools/south/land-detail.py /path/to/survey [ref|touch|girder|live]"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys
root=Path(sys.argv[1])
dest=Path('docs/south-nine')
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',21)
def cells(name,headings,labels,files,w,h):
 image=Image.new('RGB',(len(headings)*(w+8)+8,(h+41)*len(labels)+10),'#16252a')
 draw=ImageDraw.Draw(image)
 for row,line in enumerate(files):
  for column,f in enumerate(line):
   x,y=8+(w+8)*column,7+row*(h+41)
   draw.text((x,y),headings[column]+'　'+(('6070 m' if row%2==0 else '5958 m') if name=='hamadera' and column==0 else labels[row]),font=font,fill='white')
   im=Image.open(f)
   assert abs(im.width/im.height-w/h)<.01
   image.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y+30))
 image.save(dest/(name+'.jpg'),quality=91)
def data(d):return {o['key']:o for o in map(json.loads,open(root/d/'views.jsonl'))}
def path(d,k):return root/d/(k+'.jpg')
which=sys.argv[2]
if which=='ref':
 ref=data('ref');after=data('after')
 keys=['izumisano-misaki-'+str(i)+'-1152' for i in [6,7,12,13]]
 pairs=[(list(ref)[i%2],k) for i,k in enumerate(keys)]
 for a,b in pairs:
  for field in ['fov','light']:assert ref[a][field]==after[b][field]
  for field in ['y','ly']:assert ref[a]['v'][field]==after[b]['v'][field]
  for d,k in [(ref,a),(after,b)]:assert d[k]['v']['ls']-d[k]['v']['s']==38
 rows=[[path('ref',a),path('after',b)] for a,b in pairs]
 cells('hamadera',['浜寺公園〜諏訪ノ森','更新後'],['岡田浦〜樽井','樽井','鳥取ノ荘〜箱作','箱作'],rows,640,360)
 (dest/'hamadera.json').write_text(json.dumps(ref,indent=1))
if which=='touch':
 name='airport-393-control.jpg'
 cells('outside',['公開版','泉佐野の上屋下'],['前方斜め'],[[Path('docs/south-three')/name,root/'touch'/name]],393,852)
if which=='girder':
 left,right=data('jrOld'),data('jrNew')
 assert left.keys()==right.keys() and len(left)==3
 for key in left:
  for k in ['cam','fov','v','trainS','light']:assert left[key][k]==right[key][k]
 cells('jr',['3760c63','支承調整後'],['本線から','左の柱頭','右の柱頭'],[[path('jrOld',k),path('jrNew',k)] for k in left],800,450)
 (dest/'jr.json').write_text(json.dumps([left,right],indent=1))
if which=='live':
 run=data('live')
 assert len(run)==8
 rows=[]
 for i in [0,6,12,17]:
  rows.append([path('live',f'izumisano-wakayamako-{i}-1152'),path('live',f'izumisano-wakayamako-up-{i}-393-rain')])
 im=Image.new('RGB',(1090,4*481+6),'#16252a')
 draw=ImageDraw.Draw(im)
 for i,pair in enumerate(rows):
  y=481*i
  for x,fn,size in [(8,pair[0],(800,450)),(870,pair[1],(207,450))]:
   r=run[fn.stem]
   draw.text((x,y),('下り昼　' if x==8 else '上り夜雨　')+str(round(r['v']['s']))+' m',font=font,fill='white')
   im.paste(Image.open(fn).resize(size,Image.Resampling.LANCZOS),(x,y+28))
 im.save(dest/'through.jpg',quality=92)
 (dest/'through.json').write_text(json.dumps(run,indent=1))
if which=='edges':
 dest=dest/'edges'
 previous,ref,after=data('../last/after'),data('../last/ref'),data('after')
 rows=[]
 for i in (6,12,16):
  k=f'izumisano-misaki-{i}-1152'
  for field in ['cam','v','fov','light','trainS']:assert previous[k][field]==after[k][field]
  a=list(ref)[0]
  for field in ['fov','light']:assert ref[a][field]==after[k][field]
  for field in ['y','ly']:assert ref[a]['v'][field]==after[k]['v'][field]
  assert ref[a]['v']['ls']-ref[a]['v']['s']==after[k]['v']['ls']-after[k]['v']['s']==38
  rows.append([path('../last/after',k),path('after',k)])
 cells('focus',['前回','更新後'],['岡田浦〜樽井','鳥取ノ荘〜箱作','淡輪〜みさき公園'],rows,1152,648)
 cells('reference',['浜寺公園〜諏訪ノ森','更新後'],['岡田浦〜樽井','鳥取ノ荘〜箱作','淡輪〜みさき公園'],
       [[path('../last/ref',a),row[1]] for row in rows],640,360)
