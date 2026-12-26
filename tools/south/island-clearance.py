"""Clip actual cross-section triangles in XZ and compare interpolated Y.
Pass two-airport-route log from ISLAND_SECTIONS=1 node tools/south/decks.mjs.
The upper diaphragm is 1.8 m deep and the lower parapet is .92 m high.
"""
import json,math,sys
def interp(a,b,k):return [x+(y-x)*k for x,y in zip(a,b)]
def cross(p,q,r):return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
def clip(subject,a,b,c):
 sign=1 if cross(a,b,c)>0 else -1
 out=[]
 for p,q in zip(subject,subject[1:]+subject[:1]):
  v=sign*cross(a,b,p);w=sign*cross(a,b,q)
  if v>=0:out.append(p)
  if (v<0)!=(w<0):out.append(interp(p,q,v/(v-w)))
 return out
def height(t,p):
 a,b,c=t
 return sum(cross(x,y,p)*z[2] for x,y,z in [(a,b,c),(b,c,a),(c,a,b)])/cross(a,b,c)
def faces(q,r):
 def v(x,s):return (x['x']+x['radius']*s*x['nx'],x['z']+x['radius']*s*x['nz'],x['y'])
 a,b,c,d=v(q,1),v(r,1),v(q,-1),v(r,-1)
 return [(a,b,c),(b,c,d)]
seen=set()
for d in (json.loads(row) for row in open(sys.argv[1]) if row.startswith('{"id":"airport')):
 seen.add(d['id'])
 up=d['id'].endswith('-up')
 def s(x):return round(9510-x['s'] if up else x['s'],1)
 def l(x):return round(4-x['l'] if up else x['l'],1)
 rows=d['spans']
 indices=[i for i,(a,b,_) in enumerate(rows) if (s(a),l(a))==(8398.9,86.8)]
 print(d['id'],len(rows),indices)
 assert len(indices)==2
 def road(i):
  lo=hi=i
  while lo>0 and rows[lo-1][1]['s']==rows[lo][0]['s']:lo-=1
  while hi<len(rows)-1 and rows[hi][1]['s']==rows[hi+1][0]['s']:hi+=1
  return rows[lo:hi+1]
 ab,cd=map(road,indices)
 if rows[indices[0]][0]['y']<rows[indices[1]][0]['y']:ab,cd=cd,ab
 gaps=[]
 for a,b,_ in ab:
  for c,e,_ in cd:
   if math.hypot(a['x']-c['x'],a['z']-c['z'])>34:continue
   for f in faces(a,b):
    for t in faces(c,e):
     poly=list(f)
     for i in range(3):poly=clip(poly,t[i],t[i-2],t[i-1])
     if not poly:continue
     gaps.append((round(min(height(f,p)-height(t,p) for p in poly),3),s(a),l(a),s(c),l(c)))
 print('overlaps',len(gaps),sorted(gaps)[:3],sorted(gaps)[-2:])
 if '--strict' in sys.argv:assert min(gaps)[0]-1.8-.06>=4.5
assert seen=={'airport','airport-up'}
