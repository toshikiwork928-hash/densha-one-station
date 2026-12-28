"""Read Osaka LOD1 outlines, register them to GSI and the existing OSM chainage.

Uses Python 3's standard library. Source tiles and individual footprints stay
in the QA workspace. The game uses a derived, clearance-checked list of lots.
"""
from pathlib import Path
from collections import defaultdict,Counter
from math import asin,asinh,atan2,cos,degrees,hypot,log,pi,radians,sin,sqrt,tan
from urllib.parse import urljoin
from urllib.request import urlopen
from bisect import bisect_right
import sys,json,subprocess,statistics
ROOT=Path(__file__).resolve().parents[2]

# PLATEAU city data FY2025, as listed in the MLIT data catalog on 2026-12-28.
SOURCES={
 '27120':'48/116eb6-d434-4920-9de1-5951e53b099e/27100_osaka-shi_city_2025_citygml_1_op_bldg_3dtiles_27120_sumiyoshi-ku_lod1',
 '27122':'33/62510b-6c6f-4937-94d4-777874906ac8/27100_osaka-shi_city_2025_citygml_1_op_bldg_3dtiles_27122_nishinari-ku_lod1',
 '27125':'74/4f2272-b0ef-4742-bb22-f9f97ef662cf/27100_osaka-shi_city_2025_citygml_1_op_bldg_3dtiles_27125_suminoe-ku_lod1',
}
def download(path):
 def read(url,name):
  f=path/name
  if not f.exists():
   with urlopen(url,timeout=60) as data:f.write_bytes(data.read())
  return f
 files={}
 def choose(ward,url,node):
  x0,y0,x1,y1=map(degrees,node['boundingVolume']['region'][:4])
  if y0>34.654 or y1<34.603 or x1<135.483 or x0>135.507:return
  if 'content' in node:
   f=node['content']['uri']
   child=urljoin(url,f)
   assert child.startswith(url.rsplit('/',1)[0]+'/')
   files[ward+'-'+Path(f).name]=child
  for child in node.get('children',[]):choose(ward,url,child)
 for ward,name in SOURCES.items():
  url='https://assets.cms.plateau.reearth.io/assets/'+name+'/tileset.json'
  choose(ward,url,json.loads(read(url,ward+'.json').read_text())['root'])
 (path/'tiles.json').write_text(json.dumps(files))
 for name,url in files.items():read(url,name)
 subprocess.run(['node',str(ROOT/'tools/osaka-south/decode.mjs'),str(path)],check=True)

# Observations at z17 pixel coordinates, relative to tile 114865/52070.
# y (south), x (east), simulation s and l at this anchor. Interpolate
# chainage locally: the station spacing and width are game measurements.
# Aerial positions were read at z18. Refinement is by groups of OSM centres,
# not by snapping facades to the track. Do not infer new lots at uncertain
# registration seams around the depot, Y junction and JR crossing.
CONTROL=[
 (610,1312,8540,0),(730,1284,8411,-1),(830,1260,8303,-2),(950,1234,8172,-6),
 (1100,1198,8009,-15),(1250,1164,7846,-13),(1422,1127,7659,-9),
 (1550,1100,7520,-7),(1700,1068,7357,-8),(1850,1033,7194,-7),
 (2000,997,7031,-5.8),(2115,970,6905,-5.8),(2200,951,6814,-6),
 (2300,931,6709,-6.5),(2450,907,6552,-3.5),(2500,897,6499,-3),
 (2600,876,6393,-3),(2700,854,6287,-2.9),(2800,834,6181,-1.3),
 (2900,812,6076,2),(2960,799,6010,2),(3000,792,5908,5.7),
 (3100,771,5778,6),(3200,750,5695,6),(3300,728,5611,10.4),
 (3400,705,5528,10.4),(3500,681,5444,8.4),(3600,656,5361,5.4),
 (3675,639,5297,5.4),(3800,612,5191,7.4),(3950,585,5066,10.4),
 (4000,575,5023,10.4),(4150,544,4897,10.1),(4250,524,4812,9.4),
 (4350,501,4714,10.8),(4500,467,4567,11.9),(4650,435,4418,11.6),
 (4770,410,4300,11.4),(4860,390,4210,11.8),(4880,386,4188,12.4),
 (4990,363,4064,15.4),(5100,337,3937,14.4),(5210,304,3812,13.4),
 (5275,282,3732,10.8),(5320,261,3676,9.4),(5430,210,3550,16.4),
 (5540,158,3435,15),(5650,116,3320,14),(5750,79,3210,11.4),(5880,24,3065,11)]
YS=[r[0] for r in CONTROL]
def interpolate(y):
 i=min(len(YS)-2,max(0,bisect_right(YS,y)-1))
 a,b=CONTROL[i:i+2]
 q=(y-a[0])/(b[0]-a[0])
 return [v+(w-v)*q for v,w in zip(a[1:],b[1:])]
def position(lon,lat,max_offset=215):
 x=((lon+180)/360*2**17-114865)*256
 y=((1-asinh(tan(radians(lat)))/pi)/2*2**17-52070)*256
 if y<560 or y>5890:return
 x0,_,_=interpolate(y)
 if abs(x-x0)>max_offset:return
 slope=(interpolate(y+65)[0]-interpolate(y-65)[0])/130
 dz=1+slope*slope
 u=y+slope*(x-x0)/dz
 _,s,l=interpolate(u)
 return s,l+.982*(x-x0)/sqrt(dz),atan2(-slope,1),x,y
def footprint(cloud,heading):
 # Minimum-area rectangle of the decoded polygon vertices, in physical
 # metres. Ignore sub-centimetre duplicates at top and bottom edges.
 pts=sorted(set((x/100,y/100) for x,y in cloud))
 def sweep(p):
  h=[]
  for x,y in p:
   while len(h)>1:
    (a,b),(c,d)=h[-2:]
    if (c-a)*(y-b)-(d-b)*(x-a)>.002:break
    h.pop()
   h.append((x,y))
  return h[:-1]
 p=sweep(pts)+sweep(pts[::-1])
 if len(p)<3:return
 def box(a,b):
  u,v=b[0]-a[0],b[1]-a[1]
  angle=(atan2(u,v)-heading+pi/4)%(pi/2)-pi/4
  m,n=sin(angle+heading),cos(angle+heading)
  x=[m*i+n*j for i,j in p];z=[n*i-m*j for i,j in p]
  w=max(x)-min(x);d=max(z)-min(z)
  return w*d,w,d,degrees(angle)
 return min(box(a,b) for a,b in zip(p,p[1:]+p[:1]))

USE={'住宅':'h','共同住宅':'a','店舗等併用住宅':'s','店舗等併用共同住宅':'m','業務施設':'c',
     '商業施設':'c','作業所併用住宅':'s','店舗等併用業務施設':'c','不明':'u'}
def measure(path):
 source=json.loads((ROOT/'src/data/osm/namba.json').read_text())['buildings']
 source=[r for r in source if 3210<=r[0]<8390 and abs(r[1]-5)<146 and r[6] in (97,99,104)]
 ids,stats,near=set(),Counter(),[]
 for line in (path/'outlines.jsonl').open():
  t=json.loads(line)
  if t[0] in ids:continue
  if t[-2]>20:stats['bad-height']+=1;continue
  ids.add(t[0])
  at=position(t[1],t[2])
  if not at:continue
  s,l,heading,x,y=at
  if not (3180<s<8490 and abs(l-5)<155):continue
  plan=footprint(t[-1],heading)
  if not plan:continue
  _,w,d,angle=plan
  h=t[7] or t[4]-t[3]
  if min(w,d)<2 or h<2.8:continue
  f=t[6] or max(1,round(h/3.15))
  near.append([s,l,w,d,angle,f,h,USE.get(t[5],'-'),t[0],x,y,t[9]])
  stats['measured']+=1
 near.sort()
 cells=defaultdict(list)
 for j,t in enumerate(near):cells[int(t[0]//6),int(t[1]//6)].append(j)
 edges=[]
 for i,(s,l,w,d,angle,fl,code) in enumerate(source):
  for u in range(int(s//6)-1,int(s//6)+2):
   for v in range(int(l//6)-1,int(l//6)+2):
    for j in cells[u,v]:
     a,b,x,z,o,_,_,kind,*_=near[j]
     if kind=='-':continue
     dist=hypot(a-s,b-l)
     if dist>min(4.6,max(2.65,.47*min(x,z,w,d))):continue
     if abs(o-angle)>45:x,z=z,x
     ratio=abs(log(x/w))+abs(log(z/d))
     if ratio>.96:continue
     da=abs((o-angle+45)%90-45)
     if da>28 and ratio>.48:continue
     edges.append((dist+ratio*2.8+da*.044,dist,i,j))
 paired,used,distances={},set(),[]
 for score,dist,i,j in sorted(edges):
  if i in paired or j in used:continue
  if score>4.65:continue
  paired[i]=j;used.add(j);distances.append(dist)
  stats['matched']+=1
 candidates=[]
 for i,r in enumerate(source):
  if i not in paired:continue
  t=near[paired[i]]
  candidates.append([r[0],r[1],t[5],round(t[6],1),t[7],round(t[2],1),round(t[3],1)])
 extra=[]
 for j,(s,l,w,d,a,f,h,k,*rest) in enumerate(near):
  if j in used or k in ('-','u'):continue
  if not (3635<s<8235) or 5650<s<6200 or abs(l-7)>109:continue
  if not 1<=f<=15 or h>52 or min(w,d)<3.3 or max(w,d)>42:continue
  extra.append([round(s,1),round(l,1),round(w,1),round(d,1),round(a),f,round(h,1),k])
 obj={'pairs':candidates,'extra':extra}
 (path/'catalog.json').write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
 (path/'controls.json').write_text(json.dumps(near,ensure_ascii=False,separators=(',',':'))+'\n')
 print(stats,'eligible OSM',len(source),'unmatched lots',len(extra),'median offset',round(statistics.median(distances),2),'m')
 for a,b in zip([3210,4210,4810,6010,6910],[4210,4810,6010,6910,8390]):
  subset=[r for r in candidates if a<=r[0]<b]
  print(a,b,len(subset),'of',sum(a<=p[0]<b for p in source),'uses',dict(Counter(r[4] for r in subset)),
        'median height',statistics.median(r[3] for r in subset),'extra',sum(a<=p[0]<b for p in extra))
if __name__=='__main__':
 destination=Path(sys.argv[1]).resolve()
 destination.mkdir(parents=True,exist_ok=True)
 if '--download' in sys.argv:download(destination)
 measure(destination)
