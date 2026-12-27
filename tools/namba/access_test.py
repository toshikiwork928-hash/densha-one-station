"""Inspect the exported parking access and the ground-level walk below it.

Runs inside verify.py, using both shell and detail meshes. The upper test
includes the oblique returns where the road cuts into the facade, not just
the section of the curve between buildings. Geometry in metres.
"""
import math
from collections import defaultdict
from motor import accessLine


def clip(poly,component,edge,sign):
    if not poly:return []
    out=[]
    a=poly[-1]
    for b in poly:
        first,second=(a[component]-edge)*sign,(b[component]-edge)*sign
        if (first<0)!=(second<0):
            f=first/(first-second)
            out.append(tuple(x+f*(y-x) for x,y in zip(a,b)))
        if second>=0:out.append(b)
        a=b
    return out


def intersects(tri,a,b,width,lo,hi):
    c,s=(b[0]-a[0])/math.dist(a,b),(b[1]-a[1])/math.dist(a,b)
    poly=[((x-a[0])*c+(y-a[1])*s,(y-a[1])*c-(x-a[0])*s,z) for x,y,z in tri]
    for i,p,q in ((2,lo,hi),(1,-width/2,width/2),(0,0,math.dist(a,b))):
        poly=clip(clip(poly,i,p,1),i,q,-1)
        if not poly:return False
    return True


def covers(tri,x,y,h):
    (u,v,j),(a,b,k),(c,d,l)=tri
    den=(a-u)*(d-v)-(c-u)*(b-v)
    if abs(den)<1e-7:return False
    p=((x-u)*(d-v)-(y-v)*(c-u))/den
    q=((a-u)*(y-v)-(b-v)*(x-u))/den
    return min(p,q,1-p-q)>-1e-5 and abs(j+p*(k-j)+q*(l-j)-h)<.023


def driveTest(parts,triangles):
    u,v=math.cos(.75),math.sin(.75)
    def position(x,h,z):
        if name.endswith('_Arrival'):return (9855-z,-38.5+x,h)
        return 9701.158-z*u-(x+375)*v,(x+375)*u-z*v-375,h

    faces=[]
    for name,mesh in parts.items():
        if name.split('_')[-1] not in ('Parks','Promenade','ParkTower','Residence','Square','Centara','Arrival'):
            continue
        for t in triangles(mesh):
            if min(p[1] for p in t)>13.55 or max(p[1] for p in t)<.1:continue
            tri=tuple(position(*p) for p in t)
            x,y,z=zip(*tri)
            if max(x)>9773 and min(x)<9867 and min(y)<-34 and max(y)>-68:
                faces.append((name,tri,min(x),max(x),min(y),max(y)))

    def examine(label,way,width,h,lo,hi):
        bad=defaultdict(list);missing=[];tests=samples=0
        for i,(a,b) in enumerate(zip(way,way[1:])):
            nearby=[]
            for name,t,x,X,y,Y in faces:
                r=width/2
                if x>max(a[0],b[0])+r or X<min(a[0],b[0])-r:continue
                if y>max(a[1],b[1])+r or Y<min(a[1],b[1])-r:continue
                tests+=1
                if intersects(t,a,b,width,lo,hi):
                    bad[name].append((i,tuple(round(d,2) for d in t[0])))
                if name.startswith('Shell_'):nearby.append(t)
            length=math.dist(a,b)
            n=math.ceil(length/.36)
            for j in range(n+1):
                for l in [-.48,0,.48]:
                    x=a[0]+(b[0]-a[0])*j/n+l*width*(a[1]-b[1])/length
                    y=a[1]+(b[1]-a[1])*j/n+l*width*(b[0]-a[0])/length
                    samples+=1
                    if not any(covers(t,x,y,h) for t in nearby):missing.append((i,round(x,2),round(y,2)))
        print(label,'clearance',width,lo,hi,'tests',tests,'hits',sum(map(len,bad.values())),
              'surface samples',samples,'missing',len(missing))
        return {name:(len(t),t[:2]) for name,t in bad.items()},missing[:4]

    road=accessLine()+[(9865,-38.5)]
    bends=[math.atan2(b[1]-a[1],b[0]-a[0]) for a,b in zip(road,road[1:])]
    angle=math.degrees(max(abs(x-y) for x,y in zip(bends,bends[1:])))
    print('drive max change of heading',round(angle,2),'deg')
    assert angle<8
    walk=[(9797,-42.19),(9810,-44.93),(9823,-46.61),(9835,-48.86),(9846,-52.3),(9853,-55.42)]
    motor=examine('garage',road,6.1,10.18,10.29,13.5)
    walk=examine('footway',walk,3,.141,.235,3.06)
    assert not any(motor+walk),(motor,walk)
