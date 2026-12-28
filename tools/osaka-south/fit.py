"""Optional local fit of the eight manual rail sightlines using NumPy and SciPy.

Use the actual game alignment and assumed camera prior from sightlines.json.
Change camera latitude, height and field of view. Fixed cameras for visual
inspection (park, clearances) after these first eight are not optimized.
The independent check in register.py uses the in-game matrices.
"""
from pathlib import Path
import argparse, json, math
import numpy as np
from scipy.optimize import least_squares
t=Path(__file__).resolve().parent
args=argparse.ArgumentParser()
args.add_argument('calibration',type=Path)
args.add_argument('--output',type=Path)
options=args.parse_args()
poses=json.loads(options.calibration.read_text())['poses']
base=poses[0][0]
co=np.array([a[1:6] for a in poses],float)
def at(s,l,y):
 x,h,z,rx,rz=np.moveaxis(co[np.asarray(s,int)-base],-1,0)
 return np.array([x+l*rx,y+h,z+l*rz])
def sample(x):
 name=x['name']
 width,height=x['size']
 data=x['rails']
 axis=x['axis']
 prior=np.array(x['pose'],float)
 s,l,q,g,m,k,fov=prior
 sign=np.sign(g-s)
 targets=np.asarray([[v-(height-400)/2,u or np.nan,w or np.nan] for v,u,w in data])
 def series(s):
  c=np.arange(s,s+410*sign,sign,dtype=int);c=c[(c>=2400)&(c<=9400)]
  lat=np.array([poses[j-base][6].get(axis,np.nan) for j in c])
  mask=np.isfinite(lat)
  return np.stack([at(c[mask],lat[mask]+i,.38) for i in [-.535,.535]],axis=0)[::int(sign)]
 def error(j,line,details=False):
  s,l,q,g,m,k,fov=j
  eye=at(s,l,q)
  aim=at(g,m,k)
  forward=aim-eye;forward/=np.linalg.norm(forward)
  right=np.cross(forward,[0,1,0]);right/=np.linalg.norm(right)
  up=np.cross(right,forward)
  xyz=np.einsum('kji,lj->kli',line-eye[None,:,None],[right,up,forward])
  a=200/math.tan(math.radians(fov/2))
  xy=xyz[:,:2]/np.maximum(xyz[:,2:,],1)*a
  values=[]
  raw=[]
  for i in range(2):
   y=200-xy[i,1]
   u=300+xy[i,0]
   mask=xyz[i,2]>=2
   y=y[mask];u=u[mask]
   y=np.minimum.accumulate(y)
   xs=np.interp(targets[:,0],y[::-1],u[::-1])
   residual=xs-targets[:,i+1]
   values.extend(residual[np.isfinite(residual)])
   raw.append(xs)
  if details:return np.array(raw).T
  return np.array(values)
 tests=[]
 for ds in ([-25,-15,0,15,25] if axis=='koya-up' else [-10,0,10] if name in ['suminoeCurve','kohamaGate'] else [0]):
  sp=int(s)+ds;line=series(sp)
  params=[l,q,m,k,fov]
  def vector(p):
   l,q,m,k,fov=p
   return [sp,l,q,g,m,k,fov]
  def loss(p):
   return np.r_[error(vector(p),line), (p-params)/[1.2,.4,8,2.4,.29*fov]*6]
  bound=[3,1,28,10,fov*.38]
  lo=params-np.array(bound);hi=params+np.array(bound);lo[1]=2.28;hi[1]=4.26
  res=least_squares(loss,params,bounds=(lo,hi),loss='soft_l1',f_scale=12)
  tests.append((res.cost,vector(res.x),line))
 cost,j,line=min(tests,key=lambda a:a[0])
 a,b,c,d,e,h,v=[round(y,4) for y in j]
 print(name,' | ',[a,b,c,d,e,h,v],' | ',round(np.mean(np.abs(error(j,line))),2),' | ',error(j,line,True).round().astype(int).tolist())
 return [name,[int(a),b,c],[int(d),e,h],v]
data=json.loads((t/'sightlines.json').read_text())
result=[sample(x) for x in data]
fixed=json.loads((t/'lens.json').read_text())[:len(result)]
assert all(x[0]==y[0] and np.max(np.abs(np.array([*x[1],*x[2],x[3]])-np.array([*y[1],*y[2],y[3]])))<.001
           for x,y in zip(fixed,result)), "Compare numerical solution and retained view"
if options.output:
 options.output.write_text(json.dumps(result,indent=1)+'\n')
