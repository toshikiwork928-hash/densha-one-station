"""Static asset checks, Python 3. Run from the repository root."""
import json,struct,gzip,sys
from pathlib import Path
P=Path('tools/hamadera')
asset='station-entries' if '--entries' in sys.argv else 'garden-trees' if '--grove' in sys.argv else 'ishizu-shore' if '--shore' in sys.argv else 'platform-bench' if '--seating' in sys.argv else 'ishizu-bridge' if '--ishizu' in sys.argv else 'hamadera'
for n in [asset,asset+'-lite']:
 glb=gzip.decompress(Path('src/world/field/'+n+'.glb.gz').read_bytes())
 if (P/(n+'.glb')).exists():assert (P/(n+'.glb')).read_bytes()==glb
 assert glb[:4]==b'glTF'
 j=json.loads(glb[20:20+struct.unpack('<I',glb[12:16])[0]])
 a=j['accessors']
 print(n,'verts',sum(a[m['primitives'][0]['attributes']['POSITION']]['count'] for m in j['meshes']),'triangles',sum(a[m['primitives'][0]['indices']]['count']//3 for m in j['meshes']),'bytes',len(glb))
 for m in j['meshes']:
  p=m['primitives'][0]
  assert set(['COLOR_0','NORMAL','TEXCOORD_0','POSITION'])<=p['attributes'].keys()
  assert not (n.endswith('lite') and m['name'].startswith('Detail_'))
  u=a[p['attributes']['TEXCOORD_0']]
  bv=j['bufferViews'][u['bufferView']];uvbase=20+struct.unpack('<I',glb[12:16])[0]+8+bv.get('byteOffset',0)+u.get('byteOffset',0)
  assert all(0<=k<=1 for k, in struct.iter_unpack('<f',glb[uvbase:uvbase+u['count']*8]))
 assert ('normalTexture' in j['materials'][0])==(n==asset)
 assert j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']
 if asset=='station-entries':
  names=['IshizuWest','IshizuEast','SuwaWest','SuwaEast']
  assert set(m['name'] for m in j['meshes'])=={prefix+t for prefix in (['Shell_'] if n.endswith('lite') else ['Shell_','Detail_']) for t in names+['Court'+n for n in names]+['Verge0','Verge1','Minato','RailRoof','RailEdge','RailWall','RailCoping']}
  for m in j['meshes']:
   prefix,name=m['name'].split('_')
   pos=a[m['primitives'][0]['attributes']['POSITION']]
   if name in ('RailRoof','RailEdge','RailWall','RailCoping'):
    offset,limit,low,high={'RailRoof':(306,3.101,-.35,.30),'RailEdge':(318,.201,-.001,1.511),'RailCoping':(336,5.001,-.001,.35),'RailWall':(324,.251,.019,1.151)}[name]
    assert max(abs(pos[k][0]-offset) for k in ['min','max'])<=limit
    assert low<=pos['min'][1] and pos['max'][1]<=high
    assert pos['min'][2]>=-5.001 and pos['max'][2]<=5.001
    continue
   if name=='Minato':
    assert pos['min'][0]-275>=-10 and pos['max'][0]-275<=10
    assert pos['min'][1]>=-.001 and pos['max'][1]<6.01
    assert pos['min'][2]>=-17.51 and pos['max'][2]<=17.51
    continue
   if name.startswith('Verge'):
    off=230+10*int(name[-1])
    assert pos['min'][0]-off>=-3.01 and pos['max'][0]-off<=3.01
    assert pos['min'][2]>-.5 and pos['max'][2]<.5
    assert pos['min'][1]>=-.04 and pos['max'][1]<.36
    continue
   if name.startswith('Court'):
    off=220 if name=='CourtSuwaEast' else 100+32*names.index(name[5:])
    assert pos['min'][0]-off>=(-41.501 if off==220 else -17.801) and pos['max'][0]-off<.74
    assert pos['min'][2]>=-28.01 and pos['max'][2]<=28.01
    assert pos['min'][1]>-.12 and pos['max'][1]<5.5
    continue
   index=names.index(name)
   assert pos['min'][0]-20*index>=-2.39 and pos['max'][0]-20*index<=10.29
   if name=='IshizuWest':assert pos['min'][0]>=.56
   if name=='IshizuEast' and prefix=='Shell':
    # Six conduits must stay on the wall to the left of the 4.46 m opening.
    base=28+struct.unpack_from('<I',glb,12)[0]
    view=j['bufferViews'][pos['bufferView']]
    start=base+view.get('byteOffset',0)+pos.get('byteOffset',0)
    xyz=[struct.unpack_from('<fff',glb,start+k*view.get('byteStride',12)) for k in range(pos['count'])]
    jamb=min(z for x,y,z in xyz if abs(y-.118)<.0001)
    pipes=[z for x,y,z in xyz if abs(y-.075)<.0001]
    assert pipes and max(pipes)<jamb-.4
   assert pos['min'][2]>=-13.29 and pos['max'][2]<=13.29
   assert pos['min'][1]>=-.001 and pos['max'][1]<(8 if index<2 else 4.7)
   if prefix=='Shell':assert abs(pos['min'][1])<.0001
  continue
 if asset=='garden-trees':
  bounds={m['name']:a[m['primitives'][0]['attributes']['POSITION']] for m in j['meshes']}
  assert set(bounds)=={'Shell_Tree0','Shell_Tree1'} | (set() if n.endswith('lite') else {'Detail_Tree0','Detail_Tree1'})
  for k,b in bounds.items():
   if k.startswith('Shell_'):assert -.05<b['min'][1]<0 and b['max'][1]>2
   assert all(abs(b[m][0]-6*int(k[-1]))<1.12 and abs(b[m][2])<1.12 for m in ['min','max'])
  continue
 if asset=='ishizu-shore':
  bounds={m["name"]:a[m['primitives'][0]['attributes']['POSITION']] for m in j['meshes']}
  assert set(bounds)=={'Shell_South','Shell_North'} | (set() if n.endswith('lite') else {'Detail_South','Detail_North'})
  for k,b in bounds.items():
   assert b['max'][1]<-8.45
   if k.startswith('Shell_'):assert b['min'][1]<-12.6 and b['max'][1]>-9
  continue
 if asset=='ishizu-bridge':
  bounds={m["name"]:a[m['primitives'][0]['attributes']['POSITION']] for m in j['meshes']}
  assert set(bounds)=={'Shell_Girders','Shell_Bearings','Shell_Deck','Shell_Truss','Shell_Lacing'} | (set() if n.endswith('lite') else {'Detail_Girders','Detail_Truss'})
  for name,b in bounds.items():
   assert b['min'][2]>=-45.20 and b['max'][2]<=45.20
   if name.endswith('Girders'):
    assert b['min'][0]>=-4.56 and b['max'][0]<=4.56 and b['max'][1]<=1.71
   else:
    assert b['max'][0]<-5.88
  # Verify the road test's occupied rectangles against actual support vertices.
  pos=bounds['Shell_Bearings'];buf=j['bufferViews'][pos['bufferView']]
  ofs=28+struct.unpack('<I',glb[12:16])[0]+buf.get('byteOffset',0)+pos.get('byteOffset',0)
  vertices=list(struct.iter_unpack('<fff',glb[ofs:ofs+pos['count']*12]))
  for sign,cx,hw in [(-1,-7.08,.81),(1,-8.95,2.96)]:
   box=[(x,y,z) for x,y,z in vertices if z*sign>0 and y< -2.61]
   assert box and abs(min(x for x,_,_ in box)-cx+hw)<.001
   assert abs(max(x for x,_,_ in box)-cx-hw)<.001
   assert all(abs(z-44.25*sign)<=.601 for _,_,z in box)
   assert abs(min(y for _,y,_ in box)+10.1)<.001
  continue
 if asset=='platform-bench':
  # Compare triangles by position (independent of winding, UV seams and indices).
  def data_at(index,fmt):
   attr=a[index];buf=j['bufferViews'][attr['bufferView']]
   offset=28+struct.unpack('<I',glb[12:16])[0]+buf.get('byteOffset',0)+attr.get('byteOffset',0)
   return list(struct.iter_unpack(fmt,glb[offset:offset+attr['count']*struct.calcsize(fmt)]))
  seen=set()
  for m in j['meshes']:
   p=m['primitives'][0];positions=data_at(p['attributes']['POSITION'],'<fff')
   indices=[i for i, in data_at(p['indices'],{5123:'<H',5125:'<I'}[a[p['indices']]['componentType']])]
   for start in range(0,len(indices),3):
    tri=tuple(sorted(positions[i] for i in indices[start:start+3]))
    assert len(set(tri))==3 and tri not in seen,(m['name'],start)
    seen.add(tri)
   if m['name']=='Shell_Seats':
    shared={}
    for pos,uvpoint in zip(positions,data_at(p['attributes']['TEXCOORD_0'],'<ff')):
     assert shared.setdefault(pos,uvpoint)==uvpoint
  print('unique triangles',len(seen),'continuous seat UVs')
  names={m['name'] for m in j['meshes']}
  assert names==({'Shell_Frame','Shell_Seats','Detail_Hardware'} if n==asset else {'Shell_Frame','Shell_Seats'})
  bounds=[a[m['primitives'][0]['attributes']['POSITION']] for m in j['meshes']]
  assert min(b['min'][1] for b in bounds)==0
  assert .88<max(b['max'][1] for b in bounds)<.935
  assert all(abs(b[k][i])<=limit for b in bounds for k in ['min','max'] for i,limit in [(0,.26),(2,1.062)])
  continue
 # Structural bounds in the twin track envelope.
 m=next(m for m in j['meshes'] if m['name']=='Shell_Bridge')
 pos=a[m['primitives'][0]['attributes']['POSITION']];b=j['bufferViews'][pos['bufferView']]
 buf=20+struct.unpack('<I',glb[12:16])[0]+8+b.get('byteOffset',0)+pos.get('byteOffset',0)
 pts=list(struct.iter_unpack('<fff',glb[buf:buf+pos['count']*12]))
 print('min height, bridge vertices within +/-5.1m',min(y for x,y,z in pts if abs(x)<=5.1))
 assert min(y for x,y,z in pts if abs(x)<=5.1)>8

if asset!='hamadera':sys.exit(0)
axes=json.loads(Path('src/world/field/tram.json').read_text())
assert all(a[0]==[0,0] and a[1][0]==a[1][1] for a in axes)
assert axes[0][1][0]<0<axes[1][1][0]
print('GLB, TEXCOORD_0, AO, low variant, bridge clearance and direction OK')

# Northern extension: unrotated roof envelopes against the source street
# centrelines in the same Sakai course. This does not test generated street meshes.
import math
lots=json.loads(Path('src/world/field/approach.json').read_text())
roads=json.loads(Path('src/data/osm/sakai-izumiotsu.json').read_text())['roads']
assert len(lots)==19
minimum=math.inf
for i,(u,x,d,w) in enumerate(lots):
 assert 222<u-d/2 and u+d/2<320 and abs(x)-w/2>9
 for v,y,e,b in lots[:i]:
  assert abs(u-v)>(d+e)/2+.5 or abs(x-y)>(w+b)/2+3
 for _,width,_,flat,*rest in roads:
  path=list(zip(flat[::2],flat[1::2]))
  for (v,y),(v2,y2) in zip(path,path[1:]):
   if min(v,v2)>6450 or max(v,v2)<6320 or min(y,y2)>60 or max(y,y2)<-60:continue
   count=math.ceil(math.hypot(v-v2,y-y2)*10)+1
   for k in range(count+1):
    ds=max(0,abs(u+6118-(v+(v2-v)*k/count))-d/2)
    dx=max(0,abs(x+2-(y+(y2-y)*k/count))-w/2)
    minimum=min(minimum,math.hypot(ds,dx)-width/2)
print('approach parcels',len(lots),'sampled road margin (m)',minimum)
assert minimum>.75

# Direct GLB clearance including the Hamadera sidings. The TS check polls
# the runtime turnout positions against this same envelope at 1 m spacing.
def station_clearance(name):
 glb=gzip.decompress(Path('src/world/field/'+name+'.glb.gz').read_bytes())
 length=struct.unpack_from('<I',glb,12)[0]
 j=json.loads(glb[20:20+length])
 closest=math.inf
 for m in j['meshes']:
  ps=j['accessors'][m['primitives'][0]['attributes']['POSITION']]
  bv=j['bufferViews'][ps['bufferView']]
  off=28+length+bv.get('byteOffset',0)+ps.get('byteOffset',0)
  assert bv.get('byteStride',12)==12
  for x,y,z in struct.iter_unpack('<fff',glb[off:off+ps['count']*12]):
   if .18<y<5.8 and abs(x)<18:
    d=(6118-z-(5890 if x<0 else 5830))/90
    clearance=abs(x)-2-(4 if x<0 else 9.2)*.5*(1+math.cos(math.pi*max(0,min(1,d))))
    closest=min(closest,clearance)
 print(name,'minimum vertex distance from running lines, m',closest)
 assert 2<closest<5

for name in ['hamadera','hamadera-lite']:station_clearance(name)
lots=json.loads((P/'frontage.json').read_text())
masks=json.loads(Path('src/world/field/stations.json').read_text())
assert masks[:-1]==[[s-6118,x,d,w] for s,x,w,d,*_ in lots]
assert masks[-1]==[-98,-20,41,18]
clearance=math.inf
for i,(s,x,w,d,*_) in enumerate(lots):
 for v,l,b,h,*_ in lots[:i]:
  assert abs(s-v)>(d+h)/2+.45 or abs(l-x)>(w+b)/2+.45, (s,x,v,l)
 for _,width,_,flat,*_ in roads:
  path=list(zip(flat[::2],flat[1::2]))
  for (v,l),(u,r) in zip(path,path[1:]):
   if max(v,u)<s-d/2-16 or min(v,u)>s+d/2+16 or min(l,r)>x+2+w/2+16 or max(l,r)<x+2-w/2-16:continue
   n=math.ceil(math.hypot(v-u,l-r)*10)+1
   for k in range(n+1):
    ds=max(0,abs(s-v-(u-v)*k/n)-d/2)
    dx=max(0,abs(x+2-l-(r-l)*k/n)-w/2)
    clearance=min(clearance,math.hypot(ds,dx)-width/2)
print('station sheet footprints',len(lots),'sampled road margin (m)',clearance)
assert clearance>1.5
