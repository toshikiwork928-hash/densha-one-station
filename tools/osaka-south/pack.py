"""Write the common, clearance-tested lot list and the two-quality union bounds."""
import sys,json,gzip,struct,collections,math
from pathlib import Path
dir=Path(sys.argv[1]);out=Path(__file__).resolve().parents[2]/'src/world/field'
def check(stem):
 b=gzip.decompress((out/(stem+'.glb.gz')).read_bytes())
 assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
 a=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 assert not a.get('images') and not a.get('textures')
 bounds={};triangles=vertices=0
 for m in a['meshes']:
  p,=m['primitives']
  assert set(p['attributes'])=={'COLOR_0','POSITION','TEXCOORD_0','NORMAL'}
  pos=a['accessors'][p['attributes']['POSITION']]
  bounds[m['name']]=pos['min']+pos['max']
  triangles+=a['accessors'][p['indices']]['count']//3
  vertices+=pos['count']
 print(stem,len(bounds),'meshes,',vertices,'vertices,',triangles,'triangles,',len(b),'bytes decoded')
 return bounds
models=check('osaka-south')
lite=check('osaka-south-lite')
assert lite=={k:v for k,v in models.items() if k.startswith('Shell_')}
assert len(models)==len(lite)*2
parts={}
for k,b in lite.items():
 name=k.removeprefix('Shell_OS_')
 c=models['Detail_OS_'+name]
 lower=[math.floor(min(x,y)*1000)/1000 for x,y in zip(b[:3],c[:3])]
 upper=[math.ceil(max(x,y)*1000)/1000 for x,y in zip(b[3:],c[3:])]
 assert lower[1]<0 and upper[1]>2.6
 if name=='PocketPark':
  # The park equipment has its own placement on a mapped public site.
  assert lower[0]>-6.2 and upper[0]<6.2 and lower[2]>-8.3 and upper[2]<10.4
  continue
 parts[name]=lower+upper
 x,y,z=[u-v for u,v in zip(upper,lower)]
 print(name,'%.2f x %.2f x %.2f m'%(x,z,y))
 assert .28<x/z<3.9
 if name in ['Tile','Blue','Hip','Steps','Slope','Machi','Mart','Deck','Shop','Awning']:assert x<7.1 and z<11
p=json.loads((dir/'draft.json').read_text())
checks={f.stem.removesuffix('-excluded'):json.loads(f.read_text()) for f in dir.glob('*-excluded.json')}
routes={'namba','namba-up','namba-izumisano','izumisano-namba','namba-kishiwada-up','kishiwada-namba','airport-namba','airport-namba-up'}
if '--trial' not in sys.argv:assert routes==set(checks),routes-set(checks)
bad={i for v in checks.values() for i,reason in v['invalid']}
print(len(checks),'routes,',len(bad),'excluded from union')
# In the full game the underside of a custom island station is on a
# different side in the reverse journey. Leave both approaches clear.
# These contacts were found in audit.ts with the real station meshes.
entrances={(4804.6,38.1),(4827.5,38.4),(4791.5,37.1),(4209,40.9),
           (4832.5,-16.2),(4806.4,-19.4),(4797.4,-18.1),(4784,-31.3),(6064.6,-21)}
canopies={(3922.4,-58.1)}
# The projected edge of a resampled road can extend beyond the line
# segment that passed the first site test. Keep the frontage and centre,
# trimming depth only. See footprints.mjs for the second, triangular test.
road_edges={(5350.1,77.6):(9.60,7.75),(5898.5,-45):(9.92,7.97),(5939.2,-87.6):(7.05,5.85)}
set_back=set()
sites=[];names=list(parts);accepted=[]
types=['Machi','Deck','Steps','Slope']
for i,row in enumerate(p['sites']):
 if i in bad:continue
 s,l,x,y,angle,turn,h,name,tag=row
 assert 3210<=s<8240 and -99<=l<=108 and turn in range(4)
 if (s,l) in entrances or (s,l) in canopies:continue
 if (s,l) in road_edges:
  old,new=road_edges[s,l]
  axis=2 if turn%2 else 3
  assert row[axis]==old and new<old
  row[axis]=new
  x,y=row[2:4]
  set_back.add((s,l))
 if (s,l)==(8193.2,35):
  # Narrow the registered OSM outline to the three projected bays of
  # Haginochaya municipal housing. The checked outer lot is unchanged.
  assert x>=48.48 and turn==0
  x=row[2]=48.48
  name=row[7]='Hagi'
 # Nearby small 3-storey lots can have the same measured height. Do not
 # give adjacent homes the same roof, window offsets and service fixtures.
 # Change the shell only. All fit inside the same checked lot in either LOD.
 if name in types and min(x,y)>=3.3:
  adjacent=set()
  for prior in reversed(accepted):
   if s-prior[0]>9:break
   if math.hypot(s-prior[0],l-prior[1])<9:adjacent.add(prior[7])
  if name in adjacent:
   start=types.index(name)
   name=next((m for m in types[start+1:]+types[:start] if m not in adjacent),name)
   row[7]=name
 sites.append([s,l,x,y,angle,turn,h,names.index(name)])
 accepted.append(row)
assert len(set(tuple(t[:2]) for t in sites))==len(sites)
assert set_back==road_edges.keys()
print('accepted',len(sites),collections.Counter(t[-1] for t in accepted))
for a,b in zip([3210,4210,4810,6010,6910],[4210,4810,6010,6910,8510]):
 rows=[t for t in accepted if a<=t[0]<b]
 print(a,b,len(rows),collections.Counter(t[7] for t in rows).most_common(5))
for t in accepted:
 if t[7] in ('Tamade','Court','Hanazono','Kishi','Market','Hagi'):print(t)
obj=dict(names=names,bounds=list(parts.values()),sites=sites)
jsonlines=lambda x:json.dumps(x,separators=(',',':'),ensure_ascii=False)
notice='© OpenStreetMap contributors, ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/ ・ 国土交通省 PLATEAU 大阪市 2025年度 建築物の外形、高さ等を加工 https://www.mlit.go.jp/plateau/open-data/'
(out/'osaka-south-lots.json').write_text('{"attribution":'+jsonlines(notice)+',"names":'+jsonlines(names)+',"bounds":'+jsonlines(obj['bounds'])+',"sites":[\n'+',\n'.join(map(jsonlines,sites))+'\n]}\n')
(dir/'accepted.json').write_text(jsonlines(accepted)+'\n')
(dir/'accepted-review.json').write_text(jsonlines({'sites':accepted})+'\n')
