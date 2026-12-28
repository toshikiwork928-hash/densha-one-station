"""Check lot transforms in the game scene. Reuse Namba's measured camera projection."""
import json,math,sys
from pathlib import Path
from collections import defaultdict
from itertools import product
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'tools/namba'))
from projection import camera_vector,pixel,on_model

def measure(kit,path,quality):
 by_name=defaultdict(list)
 for lot in kit['sites']:
  by_name[kit['names'][lot[-1]]].append(lot)
 scene=json.loads(path.read_text())
 shells=0
 matrices={}
 records=[]
 order=defaultdict(int)
 for o in scene['objects']:
  name=o['name']
  key=name.split('_OS_')[-1]
  i=order[name]
  order[name]+=1
  p=by_name[key][i]
  s,l,w,d,a,turn,h,index=p
  bounds=kit['bounds'][index]
  x0,y0,z0,x1,y1,z1=bounds
  m=o['matrix']
  actual=o['bounds']
  assert all(u>=lo-.00001 and v<=hi+.00001 for lo,hi,u,v in zip(bounds[:3],bounds[3:],
    [actual['min'][k] for k in 'xyz'],[actual['max'][k] for k in 'xyz']))
  axes=[math.sqrt(sum(v*v for v in m[j:j+3])) for j in (0,4,8)]
  u,t,v=axes[0]*(x1-x0),axes[1]*y1,axes[2]*(z1-z0)
  if turn%2:u,v=v,u
  assert abs(h-t)<.00003 and .084<w-u<.086 and .084<d-v<.086
  assert -.245<axes[1]*y0<-.017 and t>2.65
  if (s,l) in matrices:assert matrices[s,l]==m
  matrices[s,l]=m
  if 'Shell' in name:
   shells+=1
   corners=[on_model(m,pt) for pt in product((x0,x1),(y0,y1),(z0,z1))]
   center=on_model(m,[(x0+x1)/2,y1/2,(z0+z1)/2])
   records.append((s,l,w,d,h,key,corners,center))
 total=len(kit['sites'])
 assert shells==total==len(matrices)
 assert len(scene['objects'])==total*(1 if quality=='low' else 2)
 return records
def project(camera,rows):
 result=[]
 for s,l,w,d,h,key,pts,p in rows:
  dx=camera_vector(camera,p)[2]
  if dx>=-1 or dx<-820:continue
  points=[pixel(camera,q) for q in pts if camera_vector(camera,q)[2]<-.5]
  if not points:continue
  x,y=zip(*points)
  u,v=camera['px']
  if min(x)>=u or max(x)<0 or min(y)>=v or max(y)<0:continue
  result.append([round(-dx,1),s,l,w,d,h,key,*map(round,(min(x),min(y),max(x),max(y)))])
 return sorted(result)
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser()
 p.add_argument('world',type=Path)
 p.add_argument('--plan',type=Path,default=root/'src/world/field/osaka-south-lots.json')
 p.add_argument('--screens',type=Path,nargs='*')
 args=p.parse_args()
 data=json.loads(args.plan.read_text())
 records={}
 for path in sorted(args.world.glob('*.json')):
  if not path.stem.endswith(('-low','-pc')):continue
  route,quality=path.stem.rsplit('-',1)
  rows=measure(data,path,quality)
  records[route,quality]=rows
  print(route,quality,'checked',len(rows))
 for folder in args.screens or []:
  src=json.loads((folder/'stats.json').read_text())
  meta=src['meta']
  rows=records[meta['route'],'low' if meta['quality']=='low' else 'pc']
  views={camera['name']:project(dict(meters=None,**camera),rows) for camera in src['stats']}
  (folder/'projected.json').write_text(json.dumps(views,ensure_ascii=False,separators=(',',':'))+'\n')
  print(folder.name,len(views),'screens')
