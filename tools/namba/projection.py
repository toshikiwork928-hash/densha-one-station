"""Reproject measured points into the recorded Namba comparison cameras.

Use the same route and train as the fixed shots. Survey marks are manual
readings, not independent ground truth. No photographic data are bundled.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess

from verify import gltf

# Ten witnesses also stored independently by the real browser in drive.js.
TARGETS={'なんば':(9910,2,0),'端':(9780,17,0),'分岐':(9650,2,0),
         'パークス':(9660,-93,21),'敷津東':(9350,-40,-5),'高速':(9140,2,15),
         '今宮戎':(9020,2,0),'木津中':(8810,-60,-10),'JR':(8530,2,-8),'新今宮':(8510,2,9)}


def camera_vector(row,p):
    delta=[a-b for a,b in zip(p,row['eye'])]
    x,y,z,w=row['rotation']
    d=2/(x*x+y*y+z*z+w*w)
    # Inverse rotation of the measured Three.js world pose.
    inverse=([1-d*(y*y+z*z),d*(x*y+z*w),d*(x*z-y*w)],
             [d*(x*y-w*z),1-d*(x*x+z*z),d*(y*z+w*x)],
             [d*(x*z+w*y),d*(y*z-w*x),1-d*(x*x+y*y)])
    return tuple(sum(k*b for k,b in zip(a,delta)) for a in inverse)


def pixel(row,p):
    x,y,z=camera_vector(row,p)
    u,v=row['px']
    shift=row.get('shift') or {}
    if row['meters']:
        f=v/row['meters']
    else:
        f=-.5*v/math.tan(math.radians(row['fov']/2))/z
    return u/2+x*f-shift.get('offsetX',0),v/2-y*f-shift.get('offsetY',0)


def on_model(matrix,point):
    return [sum(matrix[i+4*j]*v for j,v in enumerate([*point,1]))for i in range(3)]


def cross(a,b,y):
    return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])


def section(row,line,height):
    for p,q in zip(line,line[1:]):
        if max(camera_vector(row,p)[2],camera_vector(row,q)[2])>=-1:
            continue
        a,b=pixel(row,p),pixel(row,q)
        if (a[1]>height)!=(b[1]>height):
            yield cross(a,b,height)


def data(out,marks):
    out.mkdir(exist_ok=True,parents=True)
    src=out/'marks.json'
    src.write_text(json.dumps([[k,*v] for k,v in marks.items()]))
    env=dict(os.environ,PROJECTION=str(src),OUT=str(out),LITE='',ROOTS='')
    subprocess.run(['node','tools/namba/world.mjs','namba-izumisano','southern'],env=env,check=True)
    return json.loads((out/'projection.json').read_text())

# Top-down registrations. Original sheets 3..7 were viewed side by side
# at 276 x 613. s/l are railway coordinates measured on the plan, u/v
# are the read-off location in each panel. Some streets have since moved.
MAPS={
  3:[(9600.69,-49.56,116,384),(9569.31,-33.61,157,411),(9635.5,-64.14,74,359),
     (9519.85,-48.86,136,469),(9694.7,-17,90,222),(9540,-8,171,445),
     (9632,-14,129,332),(9679,-15,106,274)],
  4:[(9286.5,5,184,399),(9446,5,123,163),(9226,6,201,489),(9302,-16,147,386),
     (9342,-51,64,314),(9388,-61,45,219),(9299,-99,15,423),(9241,-74,89,487)],
  5:[(9093,6,140,227),(8963,6,190,449),(9130,-37,69,179),(9151,-13,110,156),
     (9119,36,185,182),(9052.5,-51.5,89,318),(8961,-49.4,132,458),(9084.9,-80.1,24,246),
     (9139,-81.2,7,192)],
  6:[(8860.23,-35.72,84,205),(8822.46,64,245,239),(8778.67,-91.68,31,369),
     (8773.09,-40.7,74,365),(8892.3,16,147,132),
     (8840,6,146,225),(8765,6,173,354),(8800,40,205,291)],
  7:[(8530,6,152,286),(8526,73,267,260),
     (8478.8,-8.2,148,378),(8476.7,29.2,209,364),(8548.8,33,190,248),
     (8584,90,267,175),(8396,6,212,509)]
}


def check_camera(row,marks):
    u,v=row['px']
    errors=[]
    assert abs(row['s']-361.158)<.001
    assert row['mode'] in ('fixed','map') and not row['lost']
    for k in TARGETS:
        a,b,depth=row['targets'][k]
        target=((a+1)*u/2,(1-b)*v/2)
        if not (-1<=depth<=1 and 0<=target[0]<=u and 0<=target[1]<=v):
            continue
        errors.append(math.dist(pixel(row,marks[k]),target))
    assert errors and max(errors)<.2,(row['name'],errors)
    return max(errors)


def aligned(marks,row,number,record=None):
    errors=[]
    u,v=row['px']
    for i,(_,_,x,y) in enumerate(MAPS[number]):
        assert 0<x<276 and 0<y<613
        p=pixel(row,marks[f'{number}/{i}'])
        q=[x*u/276,y*v/613]
        if record:record(row['name'],f'{number}/{i}',p,q)
        errors.append(math.dist(p,q)*row['meters']/v)
    return len(errors),sum(errors)/len(errors),max(errors)


def park_vertex(part,u,v,height):
    # JERDE site plan, 1275 x 1529, south up. Look the point up in the
    # shipped GLB; a removed corner invalidates the correspondence.
    u,v=u/2.29-323,v/2.29-335
    return vertex(part,(-226.1-.4*u-.249*v,height,-213.3+.196*u-.502*v))


def vertex(part,p):
    item=min(part['POSITION'],key=lambda q:math.dist(q,p))
    assert math.dist(item,p)<.002,(p,item)
    return item


def report(frames,assembled,parts):
    marks=assembled['marks']
    readings={}
    def placement(key):
        return assembled['parts']['Shell_NM_'+key]
    def geo(key):
        return parts['Shell_NM_'+key]
    def mark(view,key,p,q):
        readings.setdefault(view,[]).append(dict(name=key,model=p,reference=q,delta=math.dist(p,q)))
    def survey(view,key,p,q):
        mark(view,key,p,q)
        print(key,'target',q,'projected',[round(v,2)for v in p],
              'delta',round(math.dist(p,q),2),'px')
    def scan(key,p,q):
        print(key,'target',q,'projected',[round(v,2) for v in p],
              'offsets',[round(b-a,2) for a,b in zip(q,p,strict=True)],'px')
    errors=[check_camera(row,marks)for row in frames.values()]
    print('maximum visible landmark error',round(max(errors),4),'px')
    for j in MAPS:
        n,avg,worst=aligned(marks,frames['map'+str(j)],j,mark)
        print('map',j,n,'initial controls, mean / max',round(avg,2),round(worst,2),'m')
    first=frames['windshield']
    right,=[m for m in placement('Nose')if math.dist(m[12:15],marks['join'])<.002]
    tip=on_model(right,vertex(geo('Nose'),(3.83,1.51,19.24)))
    join=on_model(right,vertex(geo('Nose'),(4.49,1.51,0)))
    survey('windshield','taper',pixel(first,tip),(1082,485))
    # Follow the full-width edge towards Namba for the lower scanline.
    along=on_model(right,(4.49,1.51,-10))
    edge=cross(pixel(first,join),pixel(first,along),643)
    survey('windshield','edge',(edge,643),(1149,643))
    p,=[m for m in placement('Capital')if math.dist(m[12:15],marks['foot'])<.002]
    survey('windshield','column',pixel(first,p[12:15]),(1158,499))


    other=frames['project2']
    for row,y,expect in [(first,700,(880,998)),(other,698,(900,1017))]:
        points=sorted(x for line in assembled['rails']for x in section(row,line,y)if 780<x<1080)
        assert len(points)==2,points
        scan(row['name']+' rail centres',points,expect)
        for i,x in enumerate(points):
            mark(row['name'],'rail '+str(i),(x,y),(expect[i],y))
    levels=[]
    for matrix in placement('Portal'):
        p,q=[on_model(matrix,(x,.55,0))for x in (-5,5)]
        if max(camera_vector(other,v)[2]for v in [p,q])>=-1:
            continue
        a,b=pixel(other,p),pixel(other,q)
        if (a[0]>1024)!=(b[0]>1024):
            y=cross(a[::-1],b[::-1],1024)
            if y>0:
                levels.append(y)
    assert len(levels)>=4
    beams=(225,314,351,371)
    scan('beam centres at x=1024',sorted(levels)[:4],beams)
    for i,y in enumerate(sorted(levels)[:4]):
        mark('project2','beam '+str(i),(1024,y),(1024,beams[i]))
    movie=frames['cinemaphoto']
    assert movie['px']==[540,720]
    def corner(key,u,v,h):
        matrix,=placement(key)
        return on_model(matrix,park_vertex(geo(key),u,v,h))
    for t,expect in [(325,(70,139)),(156,(295,6))]:
        x,y=pixel(movie,corner('Parks',t,172,44.3))
        survey('cinemaphoto','cinema '+str(t),(x*377/540,y*503/720),expect)
    for key,u,v,h,expect in [
      ('ParkTower',759,959,149.12,(579,34)),('ParkTower',826,959,149.12,(647,34)),
      ('ParkTower',759,959,16.45,(581,562)),('ParkTower',826,959,16.45,(642,562)),
      ('ParkTower',660,748,149.12,(523,19)),('ParkTower',660,748,16.45,(525,456)),
      ('Parks',156,402,44.3,(294,260)),('Parks',325,402,44.3,(384,260))]:
        survey('museum',key,pixel(frames['museum'],corner(key,u,v,h)),expect)
    return {key:dict(sha256=frames[key]['sha256'],points=values,
        size=[377,503] if key=='cinemaphoto' else frames[key]['px']) for key,values in readings.items()}


def landmarks():
    return {**TARGETS,'join':(9788,12,0),'foot':(9780,14.52,1.51),
            **{f'{j}/{i}':(s,l,0) for j,rows in MAPS.items()
               for i,(s,l,_,_) in enumerate(rows)}}


def load(root):
    result={}
    for case,want in [
      ('record-downshortfixed',['windshield']),
      ('record-downshorteveningfixed',['project2']),
      ('brick-downshortfixed',['cinemaphoto']),
      ('museum-downshortfixed',['museum']),
      ('map-downshortfixed',['map'+str(i) for i in MAPS])]:
        data=json.loads((root/case/'stats.json').read_text())
        meta=data['meta']
        assert meta['route']=='namba-izumisano' and meta['service']=='southern'
        assert not data['errors']
        for k in want:
            row,=[r for r in data['stats']if r['name']==k]
            row['sha256']=hashlib.sha256((root/case/(k+'.png')).read_bytes()).hexdigest()
            result[k]=row
    return result


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('captures',type=Path)
    ap.add_argument('out',type=Path)
    args=ap.parse_args()
    shots=load(args.captures)
    points=report(shots,data(args.out,landmarks()),gltf('namba-city-lite'))
    (args.out/'points.json').write_text(json.dumps(points,ensure_ascii=False,indent=1,allow_nan=False)+'\n')
