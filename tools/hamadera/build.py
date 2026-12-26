"""Hamadera / Sakai. Run from Blender 4.3.2, no online assets or external packages."""
import bpy, math, random, gzip, json, numpy as np
from math import pi,sin,cos,hypot
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
R=random.Random(714)
import sys,runpy
seats='--seating' in sys.argv
ishizu='--ishizu' in sys.argv
shore='--shore' in sys.argv
grove='--grove' in sys.argv
entries='--entries' in sys.argv
asset='station-entries' if entries else 'garden-trees' if grove else 'ishizu-shore' if shore else 'platform-bench' if seats else 'ishizu-bridge' if ishizu else 'hamadera'
N=96 if seats or ishizu or shore or grove or entries else 192
y,x=np.mgrid[:N,:N]/N
noise=np.random.default_rng(510)
def grain(n):
 a=noise.normal(0,1,(n,n))
 return np.repeat(np.repeat(a,N//n,0),N//n,1)
def lines(a,f,w):
 return (np.minimum((a*f)%1,1-(a*f)%1)<w)*1.
tex=np.zeros((N*4,N*4,4),np.float32);tex[:,:,3]=1
nrm=tex.copy()
if seats or shore or grove or entries:
 # Neutral gutters even in the last mips. Unused atlas cells must not
 # darken narrow edges or tilt the normal towards a black texel.
 tex[:,:,:3]=.97
 nrm[:,:,:3]=(.5,.5,1)
for i in ([0,1,3,5,6,7,8,9,10,11,12,13,14,15] if entries else [3,9,13,15] if shore or grove else [10,15] if seats else [1,10,15] if ishizu else range(16)):
 grit=grain(N);dust=grain(24)*.008+grit*.026+grain(12)*.012
 v=1+dust;h=grit*.03
 if i in (0,1,2,3): # lime render, fibre cement, clinker, masonry
  n=(4,28,36,7)[i];d=(lines(y,n,.065)+lines(x+(np.floor(y*n)%2)*.5/(n//2),n//2,.035)*(i!=1)).clip(0,1)
  v-=d*(.04,.1,.18,.16)[i]+.12*np.exp(-11*y)+.045*np.exp(-17*(1-y));h-=.32*d
  if shore and i==3:
   # Fade into the submerged course, no thin overlaid geometry.
   stain=(.185+.048*grain(12)+.013*grit-y).clip(0,.17)/.17
   v=np.stack([v*(1-.32*stain),v*(1-.26*stain),v*(1-.37*stain)],axis=-1)
 elif i in (4,5): # glazed roof, standing seams
  d=lines(x,22,.11);v+=.11*np.sin(x*2*pi*22)-.15*d;h+=.54*np.sin(x*2*pi*22)-d*.25
  if i==4:v-=.24*lines(y,16,.075);h+=.9*((y*16)%1)
 elif i in (6,7,8): # glass & split sash with net curtain or closed louvre
  d=np.maximum(lines(x,2,.047),lines(y,1,.034))
  v=np.stack([.21+.25*y,.275+.28*y,.32+.32*y],axis=-1)
  v+=np.where((x<.18)|(x>.84),.22,.0)[:,:,None]+np.sin(x*114)[:,:,None]*.023
  if i==7:v+=.18+.09*np.cos(100*x)[:,:,None]
  if i==8:v=np.stack([.73-.17*lines(y,24,.14)]*3,-1);h-=.3*lines(y,24,.14)
  v=v*(1-d[:,:,None])+.13*d[:,:,None];h=.15*d
 elif i==9: # mottled soil
  v=.83+grit*.115+grain(48)*.07+np.cos(x*8+y*13)*.05;h=grit*.13
 elif i==10: # weathered painted steel
  v-=.29*(np.exp(-24*y)+np.exp(25*(y-1)))+.10*lines(x,6,.018);h+=.2*lines(x,6,.018)
 elif i==11:
  d=lines(x,4,.029)+lines(y,3,.019);v-=.15*d+.24*np.exp(-8*y);h-=.25*d
 elif i==12: # gravel
  v=.87+(grit*.07+grain(48)*.034 if entries else grit*.11+grain(64)*.08);h=grit*(.08 if entries else .22)
 elif i==13: # reed
  v=.54+.5*y+dust
 elif i==14: # tinted panel
  v=.7+.28*y-.15*lines(x,6,.05)
 else:v=1+dust*.3
 if v.ndim==2:v=np.stack([v]*3,-1)
 # Extrude the border into the gutters before mip filtering.
 dy,dx=np.gradient(h);nn=np.stack([-dx,-dy,np.ones_like(h)],-1);nn=.5+.5*nn/np.linalg.norm(nn,axis=2)[:,:,None]
 for arr,a in [(tex,v),(nrm,nn)]:
  j,k=divmod(i,4);arr[j*N:j*N+N,k*N:k*N+N,:3]=np.pad(a[5:-5,5:-5,:],((5,5),(5,5),(0,0)),mode='edge').clip(0,1)
mat=bpy.data.materials.new("Harbour_Atlas");mat.use_nodes=True;mat.use_backface_culling=True
tree=mat.node_tree;bs=tree.nodes.get("Principled BSDF");bs.inputs['Roughness'].default_value=.79
for name,arr in [('Surface',tex),('Relief',nrm)]:
 im=bpy.data.images.new(name,N*4,N*4,alpha=False)
 if name=='Relief':im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(arr.ravel());im.pack()
 t=tree.nodes.new('ShaderNodeTexImage');t.image=im
 if name=='Surface':tree.links.new(t.outputs[0],bs.inputs['Base Color'])
 else:
  n=tree.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.72
  tree.links.new(t.outputs[0],n.inputs[1]);tree.links.new(n.outputs[0],bs.inputs['Normal'])
# Ground coordinates: x east from track pair centre, y toward Sakai relative to s=6118.
data={};fine=False
def begin(index):
 global V,F,D
 V,F,D=data.setdefault(('Detail_' if fine else 'Shell_')+str(index),([],[],[]))
def local(x=0,s=6118,a=0):
 global P
 co,si=cos(a),sin(a)
 P=lambda X,Y,Z:(x+co*X-si*Y,s-6118+X*si+Y*co,Z)
def face(pts,c,i=15):
 m=len(V);V.extend(P(*a) for a in pts);F.append(tuple(range(m,len(V))));D.append((c,i))
def box(x,y,z,w,d,h,c,i=15,base=False):
 a,b=x-w/2,x+w/2;l,r=y-d/2,y+d/2;u=z-h/2;t=z+h/2
 q=[(a,l),(b,l),(b,r),(a,r)]
 for j in range(4):
  p,k=q[j],q[(j+1)%4];face([(*p,u),(*k,u),(*k,t),(*p,t)],c,i)
 face([(*p,t) for p in q],c,15 if i<4 else i)
 if not base:face([(*p,u) for p in reversed(q)],c)
def road(pts,w,c,i,z=.085):
 for (x,s),(u,t) in zip(pts,pts[1:]):
  a=math.atan2(x-u,t-s);local((x+u)/2,(s+t)/2,a)
  box(0,0,z-.085,w,hypot(x-u,t-s)+.13,.17,c,i,True)
def taper(x,y,w,d,h,c,i=4):
 a,b=w/2,d/2;k=.7*min(a,b);q=[(-a,-b),(a,-b),(a,b),(-a,b)]
 if a>=b:top=[(-a+k,0),(a-k,0),(a-k,0),(-a+k,0)]
 else:top=[(0,-b+k),(0,-b+k),(0,b-k),(0,b-k)]
 for j in range(4):
  n=(j+1)%4;p=[(*q[j],0),(*q[n],0),(*top[n],.42*k)]
  if top[n]!=top[j]:p.append((*top[j],.42*k))
  face([(x+X,y+Y,h+Z) for X,Y,Z in p],c,i)
 box(x,y,h-.08,w,d,.16,0x4c4840)
 box(x,y,h+.42*k+.035,max(.15,2*(a-k) if a>=b else 0),max(.15,2*(b-k) if a<b else 0),.15,c)
# Measurements from FY2021 plan view, in rectified pixel space. Roof counts,
# plot frontages and street gaps are approximate. Storeys and fittings inferred.
# y, x, width across railway, frontage length, storeys, plan
plots=[
 (692,201,23,21,2,'villa'),(650,225,8,7,2,'house'),(630,224,8,8,2,'house'),(608,226,7,7,2,'flat'),
 (534,327,9,10,2,'house'),(535,343,6,9,2,'house'),(531,361,7,9,2,'house'),
 (495,325,7,9,2,'house'),(496,339,6,9,2,'house'),(496,354,7,9,2,'flat'),
 (640,317,9,9,2,'house'),(641,339,8,9,2,'house'),(638,359,8,9,2,'house'),
 (690,315,8,11,2,'flat'),(692,337,8,10,2,'house'),(691,356,7,10,2,'house'),
 (590,326,10,12,2,'house'),(589,349,9,13,2,'flat'),
 (470,219,6,6,2,'house'),(452,224,6,6,2,'house'),(433,229,6,6,2,'house'),
 (413,235,6,7,2,'house'),(386,238,6,5,2,'flat'),
 (450,350,11,10,2,'villa'),(390,370,7,8,2,'house'),
 (419,200,8,9,2,'house'),(392,203,8,9,2,'house'),(361,204,11,8,2,'house'),
 (310,214,18,10,3,'apt'),(285,215,17,7,2,'house'),(260,217,15,7,2,'flat'),
 (230,223,23,10,3,'apt'),(198,224,18,9,2,'house'),(145,227,20,16,5,'apt'),(85,223,23,10,4,'apt'),
 (315,317,6,7,2,'house'),(291,321,6,8,2,'house'),(272,327,6,6,2,'house'),
 (246,320,7,8,2,'house'),(219,331,8,8,2,'house'),(191,322,8,9,2,'flat'),(170,333,8,6,2,'house'),
 (131,338,12,8,2,'house'),(108,341,11,7,2,'house'),(82,348,11,9,2,'flat'),
 (23,227,22,9,3,'apt'),(-20,227,22,14,4,'apt'),(-63,232,14,8,2,'house'),
 (-85,227,16,7,3,'apt'),(-37,333,10,10,2,'house'),(-75,335,10,9,2,'house')]
# North sheet. GSI 2021 track-up coordinates. (v,u,w,d,storeys,typology)
# A local affine fit between the two crossings halves the station-end drift.
north=[
 (936,236,15,14,4,'apt'),
 (899,217,9,8,2,'house'),
 (873,242,9,8,2,'house'),
 (827,242,8,8,2,'house'),
 (828,217,11,8,2,'house'),
 (787,243,6,6,2,'house'),
 (787,227,6,6,2,'house'),
 (787,211,6,6,2,'house'),
 (743,242,6,5,2,'house'),
 (743,225,6,5,2,'flat'),
 (743,208,6,5,2,'house'),
 (940,331,9,8,2,'flat'),
 (908,332,10,8,2,'house'),
 (883,336,10,8,2,'house'),
 (842,343,7,8,2,'flat'),
 (809,320,9,9,2,'house'),
 (781,344,10,8,2,'house'),
 (750,331,10,9,2,'house'),
 (730,346,6,6,2,'house')
]
shells=[]
parcels=[]
# The station sheets are placed against retained in-game platform ends, roads
# and gates. Dimensions are design estimates in metres, not cadastral data.
frontage=json.loads((root/'frontage.json').read_text())
def shrub(x,y,z,r,rng):
 # Small clusters with irregular crowns. No alpha cards or extra draw calls.
 n=6; phase=rng.random()*pi
 rings=[]
 for a,h in [(.44,-.89),(1,-.26),(.83,.49),(.4,.89)]:
  pts=[]
  for k in range(n):
   u=phase+(k+.13*rng.random())*2*pi/n
   pts.append((x+cos(u)*a*r,y+sin(u)*a*r,z+r*(h+.23*rng.random())))
  rings.append(pts)
 for j in range(3):
  for k in range(n):
   m=(k+1)%n
   face([rings[j][k],rings[j][m],rings[j+1][m],rings[j+1][k]],rng.choice([0x737f40,0x657338,0x475e31,0x60723c]),9)
 for k in range(n):face([rings[3][k],rings[3][(k+1)%n],(x,y,z+1.14*r)],0x889050,9)
def dwelling(index,row):
 py,px,w,d,f,kind=row
 s=6275+(55-py)*.395;x=(px-(270-.026*(py-55)))*.492
 if index in (0,1,5,6,8,9,11,12,14,15,17,18,23,24):return # beyond modelled frontage / bridge seat
 # Preserve the surveyed lane and the embankment toe
 if x>0 and s<6104:x=min(33,x)
 if index in (19,20,21,22):x=-12
 if index==19:x=-15.8
 if index==25:x=-28.1
 if index==26:x=-27.6
 if x<0 and 6140<=s<=6230:x=min(x,-7.9-w/2)
 if x<0 and s>6230:x=min(x,-8.5-w/2)
 if x>0 and 6150<s<6180:x=21
 if index==48:s+=1.4
 if x>0 and s>6180:x=min(32,x)
 outside=index>=len(plots)+len(north)
 station_end=index>=len(plots)
 if outside:
  s,x=py,px
 elif station_end:
  # Nominal 3rd crossing to south gate, preserving the existing road axes.
  s=6340+(960-py)*115/350
  x=(px-(278+.048*(960-py)))*.492
  if py==873:x=-19.;s=6366.4
  if py in (827,828):s=6386.2
  if py==828:x=-34.
  if py==883:s=6360.4;d=5.4
  if py==908:s=6354.;d=5.5
  if py==809:x=27.
  if py==787:s=6395.1;x={243:-20.8,227:-30.2,211:-39.6}[px]
  if py==743:s=6412.35;x={242:-21.4,225:-30.9,208:-40.4}[px]
  if py==750:x=27.
  if py==730:x=39.;s=6414.5
  assert abs(x)-w/2>9
  if not fine:parcels.append([round(s-6118,3),round(x,3),d,w])
 front=-1 if x>0 else 1
 a=(.04 if x<0 else -.06)+.05*sin(index*7)
 if outside:a=.028*sin(index*7)
 local(x,s,a);begin(int((s-6010)//70) if not outside else 'Blocks'+str(int((s-5700)//120)))
 rng=random.Random(index+321)
 wall=rng.choice([0xc4b79d,0xe9e1d0,0xc6c4b9,0xf4eddc,0xb39277,0xc9b8ad,0xb3b1a7])
 roof=rng.choice([0x39424b,0x414648,0x5c5e62,0x54423e,0x556266,0x33454d,0x877367])
 wm=rng.choice([0,1,1,2]);apt=kind=='apt';flat=apt or kind=='flat'
 if apt:wm=2;wall=rng.choice([0xb89879,0xbeac9e,0xe3d5bd])
 if kind=='villa':roof=0x404342
 W=w-.87;D=d-.85;H=f*2.92+.31;U=front*W/2
 frame=rng.choice([0x524f4b,0x39383a,0x9a9a91])
 if not fine:
  if station_end:
   # Short contact apron for each lot. Avoid covering the procedural road.
   for k in range(3):
    for l in range(3):
     box((k-1)*(w+.58)/3,(l-1)*(d+.18)/3,.006,(w+.58)/3,(d+.18)/3,.096,0xa69b8a,9,True)
  # A recessed doorstep, drain and courtyard. Wall height and planting are typological.
  if (not outside or abs(x)-W*.5>12.2) and abs(x)-W*.5>9.6 and index!=19 and not (station_end and py in (908,883,750)):
   box(U+front*1.19,0,.063,2.47,D+.19,.04,0xbcb5a6,11,True)
   box(U+front*2.36,D*.19,.57,.15,D*.54,1.07,0x938d80,3,True)
   box(U+front*2.36,D*.19,1.11,.22,D*.55,.08,0xb1a899)
   box(U+front*2.36,-D*.47,.57,.2,D*.1,1.07,0x8b867a,3,True)
   if index%3!=2:
    for b in range(6):
     shrub(U+front*1.62,D*(.03+b*.072),1.15,.55+.18*rng.random(),rng)
  shells.append((s,x,W,D))
  box(0,0,.145,W+.12,D+.12,.52,0x787875,11,True)
  box(0,0,H/2+.19,W,D,H-.38,wall,wm,True)
  if not flat:
   taper(0,0,w,d,H,roof)
   if w>9:taper(U*.65,-D*.24,w*.48,d*.53,H*.55,roof)
  else:
   box(0,0,H+.06,w-.44,d-.44,.15,0x9b9b91,11)
   for u in (-1,1):
    box(u*W/2,0,H+.23,.15,D,.44,wall)
    box(0,u*D/2,H+.23,W,.15,.44,wall)
   box(.17*W,0,H+.76,W*.29,D*.27,1.5,wall,1)
  box(U+front*.6,-D*.27,1.46,1.25,min(D*.45,2.4),2.82,wall,wm)
  box(U+front*1.2,-D*.27,1.23,.14,1.04,2.17,0x5a4334,1)
  box(U+front*.7,-D*.27,2.82,1.75,min(D*.48,2.55),.17,roof)
  box(U+front*.78,-D*.27,.15,1.65,1.6,.3,0x96948b)
 for side in [0,1,-1,2]:
  if side==2 and not apt:continue
  if side==0 or side==2:
   l=D;o=U if side==0 else -U;sgn=front if side==0 else -front
   def trim(t,h,b,length,high,deep,c,i=15):box(o+sgn*(b+deep/2),t,h,deep,length,high,c,i)
  else:
   l=W
   def trim(t,h,b,length,high,deep,c,i=15):box(t,side*(D/2+b+deep/2),h,length,deep,high,c,i)
  count=max(1,int(l/3.14));pitch=l/count
  for k in range(f):
   balcony=(side==0 and k and (apt or index%3!=1)) or (side==1 and apt)
   for j in range(count):
    q=(j+.5)*pitch-l*.5
    if side==0 and not k and q<.5:continue
    wide=min(2.38,pitch*.66);high=1.91 if balcony else (1.32 if j%3!=1 else 1.04)
    h=1.99+2.92*k-(.21 if balcony else 0)
    pane=rng.choice([6,6,6,7,7,8])
    if not fine:
     trim(q,h,0,wide+.11,high+.14,.065,frame)
     trim(q,h,.061,wide,high,.032,0xffffff,pane)
    elif side!=2:
     trim(q,h+.5*high+.12,.03,wide+.28,.082,.38,roof)
     trim(q,h-.5*high-.06,.04,wide+.17,.075,.17,frame)
     if pane!=8:trim(q,h,.08,.046,high,.05,frame)
   if balcony:
    z=.38+k*2.92
    if not fine:
     trim(0,z,.0,l*.94,.18,1.07,wall,3)
     trim(0,z+.56,.92,l*.94,.91,.135,wall if apt else 0x9ba9af,2 if apt else 14)
     trim(0,z+1.07,.90,l*.95,.073,.17,frame)
    else:
     for j in range(count+1):trim((j/count-.5)*l*.92,z+.57,.03,.062,1.04,.99,frame)
 if fine:
  box(U+front*1.288,-D*.27-.36,1.21,.08,.04,.34,0xc5b79a)
  for k in [-1,1]:
   box(U+front*.18,k*(D/2-.19),H/2,.096,.096,H,frame)
   box(0,k*(D/2+.23),H-.18,W+.55,.15,.14,frame)
  box(U+front*.33,D*.29,.6,.55,1.04,.78,0xebe4db)
  box(U+front*.62,D*.29,.6,.04,.77,.6,0xa5a59d,8)
tram=[]
def structure():
 # Rails on two curved earthwork approaches; abutment centreline is skew
 begin('Bridge');local(0,6118,-pi/4)
 if not fine:
  for j in range(-19,20):box(0,j*.792,9.405,6.1,.24,.125,0x554536)
  box(0,0,9.09,8.0,31.3,.56,0x44352c,10)
  for side in [-1,1]:
   box(side*4,0,9.4,.28,31.6,1.74,0xab4935,10)
   for z in [8.56,10.24]:box(side*4,0,z,.48,31.75,.15,0x843120)
   for j in range(-10,11):
    box(side*4.17,j*1.54,9.4,.16,.116,1.62,0x813524)
   for j in [-3,-1,1,3]:box(j,0,8.7,.24,31.7,.48,0x522b22)
  for j in range(-10,11):box(0,j*1.54,8.64,8,.135,.33,0x633329)
 for side in [-1,1]:
  if not fine:
   box(0,side*16.6,4.13,9.6,2.18,8.9,0x816a56,3,True)
   box(0,side*16.6,8.34,9.84,2.3,.65,0x908675,11)
   box(0,side*16.6,9.05,8.9,1.97,.65,0x786b58,11)
  else:
   for j in range(-20,21):
    for z in [8.78,10.03]:box(side*4.17,j*.762,z,.09,.074,.085,0xd36e50)
   for j in range(-9,10):
    box(side*3.93,j*1.64,10.69,.054,.054,1.02,0x594843)
   for h in [10.72,11.2]:box(side*3.93,0,h,.067,30,.07,0x776966)
 local()
 # The approach is drawn only within the documented area. Avoid fictitious
 # elevated piers, sidings and buffer stops.
 for sd in (-1,1):
  pts=[(0,0,9.39),(11.8,11.8,9.39),(19,19,9.13),(27,28,8.65),(33,37,8.15),(37,46,7.68),(41,57,7.03),(45,70,6.35),(49,83,5.62),(53,96,4.94),(57,109,4.27),(61,122,3.55),(65,135,2.84),(69,148,2.15),(73,161,1.45),(77,174,.72),(81,187,.15)]
  if sd>0:pts=[(x+max(0,min(18,(y-20)*.28)),y,h) for x,y,h in pts]
  if not fine:tram.append([[sd*y,sd*x] for x,y,h in pts])
  def at(j,a,z):
   x,y,h=pts[j];r=pts[max(0,j-1)];t=pts[min(len(pts)-1,j+1)]
   b=math.atan2(t[0]-r[0],t[1]-r[1])
   return (sd*(x+a*cos(b)),sd*(y-a*sin(b)),h+z)
  for j in range(len(pts)-1):
   def strip(a,b,z,t,c,i=15):face([at(j,a,z),at(j,b,t),at(j+1,b,t),at(j+1,a,z)],c,i)
   if not fine:
    if j>0:
     strip(-4.22,4.22,0,0,0x807267,12)
     for e in [-1,1]:
      x,y,h=pts[j];m,n,l=pts[j+1]
      q=[at(j,e*(4.8+min(2.7,h*.34)),-h-.15),at(j+1,e*(4.8+min(2.7,l*.34)),-l-.15),at(j+1,e*4.21,0),at(j,e*4.21,0)]
      face(q if e>0 else q[::-1],0x848454 if j>1 else 0x978f77,9 if j>1 else 11)
    for off in (-2.04,-.96,.96,2.04):strip(off-.05,off+.05,.148,.148,0xb4b7b3)
    if j%2==1:
     x,y,h=at(j,-3.67,0)
     box(x,y,h+3.15,.15,.15,6.6,0x5a534c)
     x0,y0,z0=at(j,3.0,6.2)
     roadlocal=math.atan2(y0-y,x0-x)
     local((x+x0)/2,6118+(y+y0)/2,roadlocal);box(0,0,z0,6.85,.1,.11,0x58564e);local()
    for o in [-1.48,1.48]:strip(o-.024,o+.024,5.64,5.64,0x444442)
def verge():
 # Stop the roadside terrain at the gate. Keep the live crossing and its ramps.
 for i,(a,b) in enumerate([(6010,6075),(6075,6145),(6145,6215),(6215,6270.75),(6279.25,6340)]):
  begin(i);local()
  for sd in [-1,1]:
   if not fine:
    # A triangulated ground receives the same short-range sky occlusion as the walls.
    for q in range(28):
     y1=a-6118+q*(b-a)/28;y2=y1+(b-a)/28
     for t in range(13 if sd>0 else 11):
      x1=sd*(5.02+2.55*t);x2=x1+sd*2.55
      pts=[(x1,y1,.053),(x2,y1,.053),(x2,y2,.053),(x1,y2,.053)]
      face(pts if sd>0 else pts[::-1],0xb1a895 if sd>0 else 0xa9a288,9)
    for q in range(6):
     s=a+(b-a)*(q+.5)/6
     box(sd*5.48,s-6118,.04,1,(b-a)/6,.19,0x766f61,11,True)
     box(sd*5.11,s-6118,.16,.24,(b-a)/6,.44,0x969080,3,True)
     if sd>0:
      box(9.94,s-6118,.047,7.8,(b-a)/6,.038,0xb0a18a,12,True)
    for j in range(26):
     t=a+(b-a)*(j+.5)/26
     if sd<0 and (6083<t<6148):continue
     if sd>0 and 6100<t<6162:continue
     box(sd*6.53,t-6118,.46,.157,(b-a)/26-.017,.91,0x9d9b8f,3,True)
     box(sd*6.53,t-6118,.94,.226,(b-a)/26,.07,0x77736c)
   if not fine:
    rr=random.Random(i*34+sd)
    for m in range(75):
     s=rr.uniform(a+.7,b-.7)
     if sd>0 and 6120<s<6139:continue
     if sd<0 and 6101<s<6119:continue
     x=sd*rr.uniform(7.1,8.08)
     if sin(s*.21)+.36*sin(s*.65)>.42:shrub(x,s-6118,.42,rr.uniform(.32,.85),rr)
   rng=random.Random(52+i+sd)
   for j in range(130):
    x=sd*rng.uniform(5.29,6.29);y=rng.uniform(a+.45,b-.45)-6118
    if rng.random()<.39:continue
    for k in range(3 if fine else 2):
     h=rng.uniform(.16,.68)*(.73+.31*cos(y*.47))
     u=rng.uniform(-.26,.26);v=rng.uniform(.04,.22);c=rng.choice([0xb19a51,0x858447,0x858346,0xa99c54,0x647039])
     pts=[(x,y,.12),(x,y+v,.12),(x+u,y+v*.32,.12+h)]
     face(pts,c,13);face(pts[::-1],c,13)
 if not fine:
  begin('Streets')
  # Service lane and street behind the elevated embankment. Gate stays procedural.
  east=[(16.4,6010),(16,6060),(16.4,6090),(22,6104),(32.6,6119)]
  east2=[(11.2,6170),(12,6201),(15.4,6235),(19,6265),(25,6275),(18,6296),(17,6340)]
  west=[(-33,6104),(-22,6118),(-19.5,6137),(-16.8,6155),(-10,6167)]
  for p in [east,east2,west]:
   road(p,4.9,0x958f82,11,.109);road(p,4.16,0x75716b,12,.124)
  for s in [6074,6037]:road([(16,s),(34,s-.7)],3.5,0x78716c,12,.122)
  for sd in [-1,1]:road([(sd*10,6275),(sd*34,6275-sd*1.55)],7.9,0x635e59,12,.084)
def station_edges():
 # FY2021 long bent roof immediately on the park side north of the crossing.
 # Floor count from the route's nearest large block, not a measured elevation.
 begin('ParkCourt')
 for part,(x,s,a) in enumerate([(-19.3,6011,.025),(-20.7,6030,.184)]):
  local(x,s,a)
  wall=0xd3c6b2;metal=0x5f625f
  if not fine:
   box(0,0,.03,17,19,.1,0xa39c90,11,True)
   box(0,0,13.55,12,18.5,27,wall,2,True)
   for q in [-1,1]:
    box(q*5.96,0,27.25,.21,18.8,.65,wall)
    box(0,q*9.25,27.25,12,.2,.65,wall)
   box(-1,1,28,4,4,2.1,0xa19d91,1)
   box(-6.1,-3.4,13.8,2.9,4.2,27.6,0x94877d,2,True)
  for level in range(9):
   floor=level*3+.19
   if not fine:
    box(6.66,0,floor+.07,1.57,18.8,.17,0x847d78)
    box(7.38,0,floor+.6,.155,18.8,.98,0xc7bbaa,3)
    box(7.38,0,floor+1.13,.2,18.8,.067,metal)
    for side in [-1,1]:
     if part==(0 if side==1 else 1):continue
     for u in [-3.5,1.4,4.35]:box(u,side*9.27,floor+1.53,1.54,.1,1.29,0xb7c4c5,6)
   for j in range(6):
    v=-7.75+3.1*j
    if not fine:
     box(6.035,v,floor+1.37,.08,2.26,2.1,0xe9ddcf,6+(level+j)%2)
     box(6.71,v-1.44,floor+1.5,1.45,.14,2.95,wall)
    else:
     box(6.17,v+1,floor+.55,.52,.72,.72,0xc2bdad,8)
     box(7.46,v,floor+.52,.05,.05,.98,metal)
 # Shoulders stop clear of each gate, rail fan, public plaza and switch.
 # (s start/end, side, track-side setback, apron width, edge finish)
 bands=[(5742,5818,-1,13.35,1.3,0),(5742,5818,1,14.3,4.6,0),
  (5818,5855,-1,10.45,2.1,0),(5818,5855,1,14.4,2.1,0),
  (5855,5946,-1,9.3,1.65,0),(5855,5900,1,14.4,3,0),
  (5946,5982,-1,7.55,1.65,0),(5900,5982,1,7.2,8.5,1),
  (5998,6010,-1,6.53,2.25,0),(5998,6010,1,6.53,8.5,1),
  (6340,6447,1,6.53,7,1),(6340,6447,-1,6.53,4,0),
  (6464,6532,-1,9.5,1.2,0),(6464,6576,1,6.15,8.3,1),
  (6576,6699,1,6.15,9.1,1),]
 for i,(a,b,side,edge,width,work) in enumerate(bands):
  begin('Margins'+str(int((a-5710)//185)));local()
  rng=random.Random(310+i)
  count=math.ceil((b-a)/2.28)
  size=(b-a)/count
  for k in range(count):
   y=a+size*(k+.5)-6118
   x=edge*side
   if not fine:
    for t in range(3):
     box(side*(edge+width*(t+.5)/3),y,.006,width/3,size,.089,0xb5a996 if work else 0x9c9680,9,True)
    box(x,y,.23,.22,size,.43,0x817c72,3,True)
    box(x,y,.48,.28,size,.085,0xb7b3aa)
    if work:
     box(x,y,1.07,.072,size-.025,1.18,0xc2beb5,5)
     box(side*(edge+width-.22),y,.087,.34,size,.1,0x746f65,11,True)
    else:
     for z in [.61,.97]:box(x,y,z,.052,size,.055,0x6b7169)
    box(x,y+size*.5,.82,.103,.103,1.65 if work else 1.13,0x6b6e69)
    if not work and width>=1.5 and sin(y*.55)>.22:
     shrub(side*(edge+.76),y,.43,rng.uniform(.43,.69),rng)
   for j in range(3 if not fine else 5):
    px=x-side*rng.uniform(.19,.57);py=y+rng.uniform(-.91,.91)
    pts=[(px,py,0),(px,py+.19,0),(px+rng.uniform(-.17,.17),py+.07,rng.uniform(.14,.58))]
    col=rng.choice([0x697347,0x869253,0xafa15a])
    face(pts,col,13);face(pts[::-1],col,13)

if entries:
 build_courts=runpy.run_path(str(root/'forecourt.py'))['forecourts']
 build_entries=runpy.run_path(str(root/'entries.py'))['entries']
 build_minato=runpy.run_path(str(root/'minato.py'))['minato']
 build_railside=runpy.run_path(str(root/'railside.py'))['railside']
if grove or entries:
 build_grove=runpy.run_path(str(root/'grove.py'))['grove']
if shore:
 build_shore=runpy.run_path(str(root/'shore.py'))['shore']
if ishizu:
 build_bridge=runpy.run_path(str(root/'ishizu.py'))['bridge']
if seats:
 build_seating=runpy.run_path(str(root/'seating.py'))['seating']
for fine in [False,True]:
 if entries:
  build_entries(begin,local,face,box,fine)
  build_courts(begin,local,face,box,shrub,build_grove,fine)
  build_minato(begin,local,face,box,fine)
  build_railside(begin,local,face,box,fine)
  # The road curves into the south corner of the old west station hall.
  # Set the west facade back 0.94 m, taking depth only from the solid rear bay.
  verts=data[('Detail_' if fine else 'Shell_')+'IshizuWest'][0]
  verts[:]=[(xx+.94*max(0,min(1,(10-xx)/6.96)),yy,zz) for xx,yy,zz in verts]
  continue
 if grove:
  build_grove(begin,local,face,shrub,fine)
  continue
 if shore:
  build_shore(begin,local,face,box,shrub,fine)
  continue
 if ishizu:
  build_bridge(begin,local,face,box,fine)
  continue
 if seats:
  build_seating(begin,local,face,box,fine)
  continue
 for index,p in enumerate(plots+north+frontage):dwelling(index,p)
 verge();structure();station_edges()
# Ray-baked, diffuse-only occlusion. Never use a particular sun position.
bv=[];bf=[]
for k,(v,f,_) in data.items():
 if k.startswith('Shell'):
  m=len(bv);bf.extend(tuple(m+i for i in q) for q in f);bv.extend(v)
bvh=BVHTree.FromPolygons(bv,bf)
samples=[Vector((cos(i*2.4)*math.sqrt(1-(i/8)**2),sin(i*2.4)*math.sqrt(1-(i/8)**2),i/8)) for i in range(-7,9)]
def occ(p,n):
 total=hit=0
 for u in samples:
  d=u.dot(n)
  if d<.18:continue
  total+=d
  if u.z<-.1 and p.z<(-15 if shore else -9 if ishizu else 0)-.92*u.z:hit+=d;continue
  t=bvh.ray_cast(p,u,3.6)[3]
  if t!=None:hit+=d*(1-t/4)
 return 1-.76*hit/max(total,.1)
def linear(c):return tuple(((a/255+.055)/1.055)**2.4 for a in (c>>16,c>>8&255,c&255))
for k,(v,f,desc) in data.items():
 me=bpy.data.meshes.new(k);me.from_pydata(v,[],f);me.update()
 ob=bpy.data.objects.new(k,me);bpy.context.collection.objects.link(ob);me.materials.append(mat)
 uv=me.uv_layers.new(name='Atlas');col=me.color_attributes.new(name='Occluded',type='BYTE_COLOR',domain='CORNER')
 uv=me.uv_layers[0]
 for poly,(c,i) in zip(me.polygons,desc):
  cc=linear(c);n=poly.normal;cen=poly.center
  common=occ(cen+n*.026,n) if poly.area<.65 else None
  coords=[(0,0),(1,0),(.5,1)] if len(poly.vertices)==3 else [(0,0),(1,0),(1,1),(0,1)]
  for l,(u,w) in zip(poly.loop_indices,coords):
   pt=me.vertices[me.loops[l].vertex_index].co
   ao=occ(pt.lerp(cen,.08)+n*.03,n) if common==None else common
   col.data[l].color=(*(a*ao for a in cc),1)
   if seats and k=='Shell_Seats':
    # Shared UVs over each complete moulding, including the waterfall lip.
    mid=min((-.81,-.27,.27,.81),key=lambda y:abs(y-pt.y))
    u=.5+(pt.y-mid)/.53
    w=(pt.x-pt.z+1.18)/1.07
   uv.data[l].uv=((i%4+.033+.934*u)/4,(i//4+.033+.934*w)/4)
 if seats and k=='Shell_Seats':
  # Smooth only adjacent portions of the moulding, retaining the lip edges.
  neighbours={}
  for poly in me.polygons:
   for l in poly.loop_indices:
    xyz=tuple(me.vertices[me.loops[l].vertex_index].co)
    neighbours.setdefault(xyz,[]).append((l,poly.normal.copy(),Vector(col.data[l].color)))
   poly.use_smooth=True
  normals=[None]*len(me.loops)
  for group in neighbours.values():
   for l,n,_ in group:
    adj=[(v,t) for _,v,t in group if n.dot(v)>.55]
    normals[l]=sum((v for v,_ in adj),Vector((0,0,0))).normalized()
    col.data[l].color=sum((t for _,t in adj),Vector((0,0,0,0)))/len(adj)
  me.normals_split_custom_set(normals)
 print(k,len(f),flush=True)
# Secondary export shares the identical baked shell. Exclude close-up
# trim at load time for low quality and do not bind the normal texture.
for ob in bpy.context.scene.objects:ob.select_set(ob.name.startswith('Shell_'))
normal=bs.inputs['Normal'].links[0].from_socket
tree.links.remove(bs.inputs['Normal'].links[0])
bpy.ops.export_scene.gltf(filepath=str(root/(asset+'-lite.glb')),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_yup=True,export_animations=False)
tree.links.new(normal,bs.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath=str(root/(asset+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/(asset+'.glb')),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)

# Commit only the transport assets and the editable source.
out = root.parent.parent / 'src/world/field'
for name in (asset+'.glb', asset+'-lite.glb'):
 (out/(name+'.gz')).write_bytes(gzip.compress((root/name).read_bytes(),compresslevel=7,mtime=0))
if not seats and not ishizu and not shore and not grove and not entries:
 (out/'tram.json').write_text(json.dumps(tram,separators=(',',':'))+'\n')

 (out/'approach.json').write_text(json.dumps(parcels,separators=(',',':'))+'\n')
 # Render-side masks use only the surveyed station parcels plus the angled block.
 edges=[[s-6118,x,d,w] for s,x,w,d,*_ in frontage]
 edges.append([6020-6118,-20,41,18])
 (out/'stations.json').write_text(json.dumps(edges,separators=(',',':'))+'\n')
