"""Details traced in the upper garden, seen from the station roof.

The roof and its levels live in parks.py. This uses exactly the same case
of each floor outline for its path and the staggered planting against it.
"""
def between(v,f,east=True):
    a=next(i for i in range(len(garden)-1) if garden[i][0]<=v<=garden[i+1][0])
    r,t=garden[a],garden[a+1]
    u=lerp(r,t,(v-r[0])/(t[0]-r[0]))
    return parkXY((1-f)*u[1 if east else 4]+f*u[2 if east else 3],v)

def gardenPaths():
    if fine:return
    # Join the successive flights, widening towards both round terraces.
    for east,vv,ff,z in [
        (True,[418,466,524,608,644,668],[.524,.616,.574,.609,.582,.562],33.1),
        (True,[670,688,707,724,749,774,784],[.576,.584,.578,.506,.471,.542,.541],27.9),
        (True,[787,804,830,861,883],[.53,.48,.521,.579,.533],23.1),
        (True,[886,906,921,946,965,975],[.537,.524,.565,.577,.656,.774],18.8),
        (True,[977,995,1008,1027,1051,1062],[.811,.747,.726,.78,.755,.788],14.6),
        (True,[1065,1089,1115,1140,1163,1183],[.807,.721,.68,.725,.758,.77],10.3),
        (False,[406,433,459,497,531],[.828,.849,.767,.834,.799],32.1),
        (False,[672,702,748,771,784],[.79,.801,.821,.742,.84],23.4),
        (False,[787,825,883,933,975],[.814,.806,.83,.752,.628],18.8),
        (False,[978,1002,1054,1084,1104],[.641,.627,.666,.656,.596],10.9)]:
        line=[between(v,f,east) for v,f in zip(vv,ff)]
        w=2.23 if east else 1.88
        strip(line,w,z+.009,z+.044,0xefe3c7,11)
        for side in [-1,1]:
            strip(rim(line,side*w*.47),.126,z+.045,z+.053,0xc48f60,1)

def shadedTable(x,y,z):
    # Small white parasols above four chairs.
    if not fine:
        box(x,y,z+1.1,.094,.096,2.2,0x715a44,10,True)
        solid(ellipse(x,y,.823,.819,10),z+.79,z+.91,0x685a46,2,0xe8dbc3,True)
        turned(x,y,[(z+2.08,1.462,1.462,0xefe7d3,1),
                    (z+2.21,1.48,1.48,0xe4dccb,1),
                    (z+2.68,.127,.127,0xf8f6e8,1)],8)
        cap(ellipse(x,y,.126,.126,8),z+2.68,0xe9ded0)
    else:
        for a,b in ellipse(x,y,1.218,1.218,4):
            box(a,b,z+.251,.18,.19,.505,0x797568,10,True)
            box(a,b,z+.505,.56,.542,.11,0xc9af8c,2)

def rotunda(u,v,z):
    # The upper court is a shallow amphitheatre with concentric steps.
    # The next one down is a dining terrace. The enclosing parapets
    # return to the adjoining path rather than forming closed circles.
    if not fine:
        for j in range(4 if v==707 else 1):
            r=27.4-j*1.94
            a=path(*arc(u,v,r,r,.43*pi,1.732*pi,16))
            strip(a,.493,z+.34,z+.89+.346*j,0xdcbd92 if j else 0xbd946f,2)
            strip(a,.571,z+.872+.346*j,z+.956+.346*j,0xf3e6cc,11)
        if v==707:
            cap(oval(u,v,10,8),z+.376,0xe4bc7c,11)
        else:
            for angle in [.1,2.18,4.24]:
                shadedTable(*parkXY(u+11*cos(angle),v+10*sin(angle)),z+.35)

def gardenScreen():
    if fine:return
    # The front of the lower projecting roof carries a continuous hedge.
    # Face the service side of the tower rather than growing new trees
    # in the open slot or on the pedestrian bridges.
    rows=[r for r in garden if 785<=r[0]<=976]
    inner=path(*[(r[3]+4,r[0]) for r in rows])
    edge=inner+path((675,978),(693,976),(715,971),(732,961),(740,948))
    strip(edge,1.12,17.8,19.936,0x396635,9)
    strip(edge,.994,19.93,20.035,0x669039,9)
    profile=edge[-6:]
    strip(profile,.88,10.94,17.84,0x406e3e,9)
    for j in range(4):
        a=[lerp(p,q,i/10) for p,q in zip(profile,profile[1:]) for i in range(10)]
        for k,p in enumerate(a):
            if (k+j)%3==0:
                box(*p,12.2+1.84*j+.25*sin(k),1.19,1.14,2.16,0x3e652d if j%2==0 else 0x456f31,9)
    # Hanging vines and light-coloured trims over the lower store.
    for p,q in zip(inner,inner[1:]):
        beam((*p,20.069),(*q,20.069),.186,.117,0xe8decf,10)
    lip=path((602,780),(626,787),(662,791))
    strip(lip,.59,22.56,23.95,0x395a34,9)
    strip(lip,.72,23.95,24.07,0x5c772e,9)

def courtTree(u,v,z,r,h):
    if not fine:
        x,y=parkXY(u,v)
        solid(ellipse(x,y,r,r*.911,10),z,z+.687,0x726548,3,0x4e7432,True)
        foliage('Parks',x,y,z+.687,h,r*1.47,'Tree' if h>=3 else 'Bush')

def gardenCourts():
    gardenPaths()
    gardenScreen()
    # Clear landings by the cinema. Stepped roof, lawn and shallow
    # performance platform take the place of the open stone apron.
    if not fine:
        strip(path((302,641),(289,617),(272,597),(245,605)),2.46,33.1,33.17,0xc59473,11)
        strip(path((220,655),(250,659),(278,653),(301,644)),1.31,33.1,33.43,0xb8a079,2)
        # Upper round garden on the western bank, with painted grille.
        solid(oval(590,722,22,24),23.4,23.686,0xb9ad96,1,0xdddccf,True)
        cap(oval(590,722,14.31,14.61),23.706,0xedebe2,11)
        strip(oval(590,722,17,18),.17,23.681,23.83,0xd1e0db,10,True,True)
        courtTree(590,722,23.706,1.36,1.82)
        for u,v,r,h in [(280,595,2.04,4.07),(276,621,2.22,5.2),
            (290,635,2.85,5.9),(279,643,1.78,3.34),(310,649,1.91,3.67),
            (330,634,1.88,2.78),(351,658,2.24,4.49),(416,625,1.98,4.07)]:
            courtTree(u,v,33.1,r,h)
        for u,v,r in [(326,739,1.73),(334,771,2.65),(388,756,1.81)]:
            courtTree(u,v,27.9,r,4.81)
        for u,v in [(329,810),(345,827),(367,846),(390,858),(463,862)]:
            courtTree(u,v,23.1,1.64,2.1)
        # Trees and low planting on the garden side of the tower.
        for u,v,r in [(580,835,2.91),(571,873,2.71),(583,885,2.82),(617,907,2.9),
                      (643,923,3.05),(674,945,3.05),(705,957,2.46)]:
            courtTree(u,v,18.8,r,6.23)
        # Rounded, protruding lower lobby. A three-sided recess and
        # three tapered bands give the entry its profile from the train.
        rimwalk=path(*arc(625,1066,41,33,.035*pi,.989*pi,15))
        for j in range(3):
            strip(rimwalk,.87,11.434+j*.583,12.032+j*.583,0xe3c298 if j%2==0 else 0xd5ac89,1,True)
        strip(rimwalk,1.32,13.19,13.61,0xebdfc3,10,True)
        for p in rimwalk[::5]:
            solid(ellipse(*p,.281,.291,8),plaza,11.48,0xc2b197,1,False,True)
        for u,v,r,h in [(640,1058,2.61,5.56),(654,1073,1.94,4.42),(620,1088,1.15,2.71),
                          (653,1123,1.51,3.88),(675,1163,1.37,3.74)]:
            courtTree(u,v,plaza,r,h)

def matchPlanters():
    # A curved flower bed may cross a straight raised bed. Seat the
    # original roots on the higher soil, skipping the clipped hedge.
    # Only test horizontal soil and hedge faces; do not snap to roofs.
    vertices,faces,paint=data['Shell_NM_Parks']
    n=stages['NM_Parks']
    soil={0x597441,0x4e7432}
    hedge={0x669039,0x396635}
    pick=[i for i,(c,_) in enumerate(paint) if c in soil|hedge and
          max(vertices[j][2] for j in faces[i])-min(vertices[j][2] for j in faces[i])<.002]
    bvh=BVHTree.FromPolygons(vertices,[faces[i] for i in pick])
    keep=[]
    for root in roots['Parks']:
        x,y,z=root[:3]
        point,_,idx,_=bvh.ray_cast(Vector((x+n%6*480,y+n//6*480,z+.87)),Vector((0,0,-1)),.872)
        if point and point.z>z+.022:
            if paint[pick[idx]][0] in hedge:continue
            root[2]=round(point.z,3)
        keep.append(root)
    roots['Parks']=keep
