"""python tools/south/land-detail.py /path/to/survey [pass|ref|touch]"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys
root=Path(sys.argv[1])
dest=Path('docs/south-thirteen')
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',21)
def cells(name,headings,labels,files,w,h):
 image=Image.new('RGB',(len(headings)*(w+8)+8,(h+41)*len(labels)+10),'#16252a')
 draw=ImageDraw.Draw(image)
 for row,line in enumerate(files):
  for column,f in enumerate(line):
   x,y=8+(w+8)*column,7+row*(h+41)
   draw.text((x,y),headings[column]+'　'+labels[row],font=font,fill='white')
   im=Image.open(f)
   assert abs(im.width/im.height-w/h)<.01
   image.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y+30))
 image.save(dest/(name+'.jpg'),quality=91)
def data(d):return {o['key']:o for o in map(json.loads,open(root/d/'views.jsonl'))}
def path(d,k):return root/d/(k+'.jpg')
which=sys.argv[2]
if which=='pass':
 rows=[data(d) for d in ['orig','close']]
 assert len(rows[0])==4 and rows[0].keys()==rows[1].keys()
 for key in rows[0]:
  for k in ['v','cam','fov','light','trainS']:assert rows[0][key][k]==rows[1][key][k]
 cells('detail',['61ebe45','更新後'],['孝子の坑口','和歌山大学前の切土','和歌山港の連絡通路','和歌山港の旅客施設'],[[path(d,k) for d in ['orig','close']] for k in rows[0]],896,504)
 (dest/'detail.json').write_text(json.dumps(rows,indent=1))
if which=='ref':
 ref=data('ref');after=data('after')
 keys=['izumisano-misaki-'+str(i)+'-1152' for i in [6,7,12,13]]+['misaki-wakayamako-'+str(i)+'-1152' for i in [0,1,6,7]]
 pairs=[(list(ref)[i%2],k) for i,k in enumerate(keys)]
 for a,b in pairs:
  for field in ['fov','light']:assert ref[a][field]==after[b][field]
  for field in ['y','ly']:assert ref[a]['v'][field]==after[b]['v'][field]
  for d,k in [(ref,a),(after,b)]:assert d[k]['v']['ls']-d[k]['v']['s']==38
 rows=[[path('ref',a),path('after',b)] for a,b in pairs]
 cells('hamadera',['浜寺公園〜諏訪ノ森','更新後'],['岡田浦〜樽井','樽井','鳥取ノ荘〜箱作','箱作','みさき公園〜孝子','孝子','和歌山市〜和歌山港','和歌山港'],rows,640,360)
 (dest/'hamadera.json').write_text(json.dumps(ref,indent=1))
if which=='touch':
 name='airport-393-control.jpg'
 cells('outside',['公開版','泉佐野の上屋下'],['前方斜め'],[[Path('docs/south-three')/name,root/'touch'/name]],393,852)
