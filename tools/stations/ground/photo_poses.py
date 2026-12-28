"""Fit comparison angles to hand-picked locations. Read local output, never source images.

Model landmarks are approximate, especially where an eave hides a corner.
See docs/station-architecture/ground-1a/survey.md for the reference links.
The first parameter tuple in each entry is a starting guess, not a game pose.
"""
import argparse
import json
from math import sin,cos,atan2,atan,tan,pi,sqrt,hypot
from pathlib import Path

DEG=pi/180
# (X, Q, height, image x from left, image y from top). Interior and
# exterior photos have different viewpoints. Use only the three facades.
PLAN={'ta':(800,600,(-9.91,121.88,1.638,-12.652,111.641,2.25,42),[
 (-16.586,111.622,3.503,99,226),(-8.679,111.566,3.482,701,185),
 (-16.586,111.622,.243,91,482),(-8.679,111.566,.243,700,518),
 (-16.919,112.655,3.844,23,214),(-8.484,112.655,3.842,783,156),
 (-14.694,111.572,3.501,239,224),(-14.694,111.572,.243,233,501),
 (-12.274,110.957,.243,412,475),(-9.054,111.566,.243,661,512)]),
 'io':(480,360,(-14.014,139.216,1.656,-14.231,112.63,4.277,26),[
 (-19.747,112.637,8.375,69,73),(-8.646,112.637,8.375,386,72),
 (-19.747,112.637,3.96,68,206),(-8.646,112.637,3.96,385,204),
 (-17.9195,112.695,6.903,122,121),(-15.0025,112.695,6.903,206,121),
 (-12.7355,112.695,6.903,272,120),(-10.8965,112.695,6.903,325,120),
 (-19.421,112.074,1.01,68,291),(-8.968,112.074,1.01,380,286),
 (-18.273580,118.073735,2.993,70,220),(-15.976,119.049,2.993,150,218)]),
 'ky':(960,720,(-23.83,-68.892,.835,-13.118,-66.049,2.046,58),[
 (-13.996,-68.404,5.232,341,144),(-13.996,-58.003,5.232,873,237),
 (-13.228,-67.47,4.922,381,209),(-13.201,-59.076,4.914,806,271),
 (-13.228,-67.247,4.071,393,266),(-13.201,-63.701,4.071,590,289),
 (-13.228,-67.47,1.51,377,428),(-13.201,-59.076,1.51,812,413),
 (-13.211,-62.988,3.806,645,315),(-13.211,-61.5,3.806,717,321),
 (-13.227,-65.498,4.423,491,250)])}

def fit(frame):
    w,h,initial,samples=frame
    x,q,z,a,b,y,f=initial
    best=[x,q,z,atan2(b-q,a-x),atan((y-z)/hypot(b-q,a-x)),f*DEG]

    def error(pose):
        X,Q,Z,yaw,tilt,fov=pose
        if Z<.64 or Z>2.3 or fov<.24 or fov>1.35:return 1e9
        squared=0
        for x,q,z,u0,v0 in samples:
            x-=X
            q-=Q
            z-=Z
            a=x*cos(yaw)+q*sin(yaw)
            depth=a*cos(tilt)+z*sin(tilt)
            if depth<2:return 1e9
            scale=.5*h/tan(fov*.5)/depth
            u=.5*w+scale*(q*cos(yaw)-x*sin(yaw))
            v=.5*h-scale*(z*cos(tilt)-a*sin(tilt))
            squared+=(u-u0)**2+(v-v0)**2
        return sqrt(squared/len(samples))

    # Six coordinates, decreasing steps. A local fit, not a calibration of
    # real focal length, roll, lens distortion or surveying coordinates.
    score=error(best)
    for i in range(24):
        for _ in range(300):
            changed=False
            for j,weight in enumerate([.54,.63,.091,.041,.017,.043]):
                for sign in [-1,1]:
                    trial=best[:]
                    trial[j]+=weight*.67**i*sign
                    attempt=error(trial)
                    if attempt<score:
                        best,score=trial,attempt
                        changed=True
            if not changed:break
    X,Q,Z,yaw,tilt,fov=best
    distance=hypot(X-a,Q-b)
    return dict(eye=[round(t,3) for t in [X,Q,Z]],
                aim=[round(t,3) for t in [X+distance*cos(yaw),Q+distance*sin(yaw),Z+distance*tan(tilt)]],
                fov=round(fov/DEG,3),localRmsPx=round(score,3),photoPixels=[w,h],pairs=len(samples))

def observed(frame,view):
    """Apply the captured matrices, including any track-induced change of aim."""
    def apply(matrix,point):
        return [sum(matrix[4*j+i]*v for j,v in enumerate(point)) for i in range(4)]
    w,h,_,samples=frame
    width,height=view['pixels']
    squared=0
    projected=[]
    for x,q,z,u0,v0 in samples:
        point=(x,z,q,1)
        for key in ('modelMatrix','viewMatrix','projection'):
            point=apply(view[key],point)
        # Use a centred 4:3 portion at the full frame's height.
        u=w/2+h*.5*width/height*point[0]/point[3]
        v=h*.5*(1-point[1]/point[3])
        projected.append([u0,v0,round(u,2),round(v,2)])
        squared+=(u-u0)**2+(v-v0)**2
    return dict(projected=projected,rmsPx=round(sqrt(squared/len(samples)),3))

# Exclude all measured features from the independent fit. Indices refer to
# ordered pairs of corresponding points in PLAN (left and right endpoints).
WITHHELD={
    'ta':[(8,9,'窓口横の開口')],
    'io':[(4,5,'左4連窓'),(6,7,'右2連窓'),(10,11,'斜めのタクシー案内板')],
    'ky':[(0,1,'庇の先端'),(4,5,'開口上端')],
}
WALL={'ta':(0,1),'io':(0,1),'ky':(2,3)}

def independent(station,frame,record):
    exclude={i for a,b,_ in WITHHELD[station] for i in (a,b)}
    remaining=[p for i,p in enumerate(frame[3]) if i not in exclude]
    base=(*frame[:3],remaining)
    pose=fit(base)
    if record is None:return pose
    for col in ['eye','aim','fov']:assert record[col]==pose[col],(station,col)
    measured=observed(frame,record)
    rows=measured['projected']
    l,r=WALL[station]
    def span(i,j,k):
        return rows[j][k]-rows[i][k]
    labels=[]
    for a,b,label in WITHHELD[station]:
        observed_ratio=100*span(a,b,0)/span(l,r,0)
        projected_ratio=100*span(a,b,2)/span(l,r,2)
        labels.append(dict(feature=label,ends=[a,b],
            photoPercent=round(observed_ratio,2),screenPercent=round(projected_ratio,2),
            deltaPoints=round(projected_ratio-observed_ratio,2)))
    return dict(**pose,controls=observed(base,record)['rmsPx'],
                withheld=observed((*frame[:3],[frame[3][i] for i in sorted(exclude)]),record)['rmsPx'],
                comparisons=labels,**measured)

def compare(root):
    views=json.loads((root/'final/views.json').read_text()) if root else None
    anchors=root/'anchors/views.json' if root else None
    tests=json.loads(anchors.read_text()) if anchors and anchors.exists() else {}
    result={}
    for station,other in [('ta','ta-window'),('io','io-face'),('ky','ky-street-close')]:
        frame=PLAN[station]
        item=fit(frame)
        item['independent']=independent(station,frame,tests.get(station+'-anchors'))
        if views:
            key='ta-refit' if station=='ta' else station+'-trace'
            view=views[key]
            assert all(item[k]==view[k] for k in ['eye','aim','fov'])
            item[key]=observed(frame,view)
            item[other]=observed(frame,views[other])
            if station=='io' and 'io-anchors' in tests:
                previous=root/'taxi-early/views.json'
                if previous.exists():
                    before=json.loads(previous.read_text())['io-anchors']
                    for k in ('eye','aim','fov','projection','viewMatrix','modelMatrix'):
                        assert before[k]==tests['io-anchors'][k]
                    # The two outer post tops before turning the rank marker.
                    old=[*frame[3][:-2],(-18.584,119.055,3.367,70,220),
                         (-16.088,119.055,3.367,150,218)]
                    item['previous']=independent('io',(*frame[:3],old),before)
            if station=='ta':
                # The original camera is repeated after moving the ticket machine
                # and the gate line. Keep camera and geometry changes separable.
                item['ta-trace']=observed(frame,views['ta-trace'])
                previous=root/'west/views.json'
                if previous.exists():
                    before=json.loads(previous.read_text())['ta-trace']
                    for k in ('eye','aim','fov','projection','viewMatrix','modelMatrix'):
                        assert before[k]==views['ta-trace'][k]
                    old=[*frame[3][:-2],(-12.383,110.957,.243,412,475),
                         (-8.845,111.566,.243,661,512)]
                    item['previous']=observed((*frame[:3],old),before)
        result[station]=item
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path,nargs='?')
    args=parser.parse_args()
    print(json.dumps(compare(args.directory),indent=2))
