"""The north and south shoulders of the elevated loop, local s=9100.

The L plan is the west-side hotel, not the accommodation beneath Nankai.
Facade proportions use the 11-storey building in Shinwa's exterior photo.
"""
def rise():
    mass=[(-62,38.21),(-26,46.4),(-18.9,15.1),(-30.1,12.58),(-34.59,32.63),(-59.39,26.8)]
    h=35.9
    area=[(-67,39),(-20.2,49.6),(-18.25,13.1),(-33,10.3),(-68.7,23.6)]
    if not fine:
        solid(area,.024,.169,0xa2a199,3,0x908e86,True)
        cap(mass,h,0xa4a79d,10)
        strip(mass,.17,h,h+.77,0x5c6268,1,loop=True)
    for k,(p,q) in enumerate(sides(mass)):
        d=length(p,q)
        if d<14:
            if not fine:
                wall([p,q],.169,4.7,0xc1ad99,3)
                wall([p,q],4.7,h,0x686b70,1)
            continue
        front=k>=3
        def at(t,b=0):return lerp(offset(p,q,b),offset(q,p,-b),t/d)
        if not fine:
            if k==4: # the vehicular entrance cut in the pale plinth
                for u,v,c,i in [(0,10,0xc2b29c,3),(10,15.3,0x383d42,15),
                                (15.3,19,0xc2b29c,3),(19,35,0xadbdb7,6),(35,d,0xc2b29c,3)]:
                    wall([at(u),at(v)],.169,4.02,c,i)
                wall([p,q],4.02,4.7,0xc4b79e,3)
                strip([at(23,.75),at(33,.75)],1.77,3.51,3.94,0x6b5146,10,True)
                strip([at(23,1.642),at(33,1.642)],.06,3.56,3.9,0xffe2bb,7)
            elif front:
                wall([p,q],.169,4.7,0xb9aa93,3)
            else:room(p,q,.169,4.7,.44,1.01,0xc0b09a)
        bays=round(d/2.8)
        for j in range(10):
            z=4.7+j*3.12
            if not fine:
                # Narrow, recessed single windows. A shared sill and
                # lintel avoid re-emitting two walls for every little bay.
                wall([p,q],z,z+.88,0x6a6968,1)
                wall([p,q],z+2.47,z+3.12,0x706f6e,1)
                for t in range(bays):
                    a,b=d*t/bays,d*(t+1)/bays
                    u,v=at(a),at(b-.99)
                    wall([u,v],z+.88,z+2.47,0x64666a,1)
                    wall([v,at(b)],z+.88,z+2.47,0xbacacc,7 if randomizer.random()<.23 else 6)
            if not front:continue
            if not fine:
                strip([at(0,.48),at(d,.48)],1.02,z-.15,z+.035,0xb5b3ac,10,True)
                wall([at(0,.99),at(d,.99)],z+.035,z+.99,0x7f898b,14)
            else:
                for y in [.246,.5,.78,1.016]:
                    beam((*at(.06,.99),z+y),(*at(d-.06,.99),z+y),.038,.048,0xb3b7b4)
                for t in range(bays+1):
                    a=t*d/bays
                    beam((*at(a,.99),z),(*at(a,.99),z+1.02),.062,.061,0x989792)
            if j<2:continue
            # Unequal groups of upright bronze fins break up the dark
            # recessed galleries. Keep the coarse rhythm in the low GLB.
            for t in range(0,bays,2):
                m=t*d/bays+.17
                count=1+(t*7+j*3+j//3)%4
                u=min(m+count*.21,d-.07)
                if not fine:
                    strip([at(m,1.082),at(u,1.082)],.14,z-.15,z+2.97,0x896554,10)
                else:
                    for i in range(count):
                        a=m+(u-m)*(i+.5)/count
                        beam((*at(a,1.22),z-.14),(*at(a,1.22),z+2.96),.092,.145,0xd3a47c)
        if not fine and front:strip([at(0,.46),at(d,.46)],1.1,h-.15,h+.76,0x8c9394,1,True)
    # Roof mechanical enclosure, rail-side stair spine, planted court.
    rotateSite(-44,35.7,.222,rooftop,0,0,h,26,6.3,1.94,0x53575d)
    rotateSite(-27.9,28.2,.222,rooftop,0,0,h,5.56,14,2.33,0x64645e)
    if not fine:
        solid(rect(-29.8,19.2,3.9,4.9,.222),h,h+3.23,0xa0a096,1)
        bed=[(-58.7,22.5),(-40.7,17.9),(-40.4,19),(-58.3,23.5)]
        solid(bed,.169,.58,0x939389,3,0x716043,True)
        plants('Junction',[(-57.9,22.9),(-41.2,18.63)],.58,2.98,1.28,3.8)

def playground():
    # The green L touches the NORTH and WEST of the small sand yard.
    mass=[(0,3),(6.6,3),(6.6,23.2),(15.7,23.2),(15.7,30.4),(0,30.4)]
    yard=[(0,0),(16.1,0),(16.1,30.5),(-.4,30.5),(-.4,5.2)]
    if not fine:
        solid(yard,.016,.17,0xc2b39c,1,0xd1b88c,True)
        for p,q in sides(mass):
            for z in [.17,3.69]:room(p,q,z,z+3.52,.87,.77,0xd4d2af,0x8ea3a3,2.3)
        cap(mass,7.21,0x81b997,10)
        strip(mass,.155,7.2,7.87,0x53876c,1,loop=True)
        box(7.3,26.45,7.31,12.16,5.16,.2,0x96968e,10,True)
        for j in [4,9,14,19]:
            strip([(6.74,j),(6.74,j+3.14)],.29,.17,7.2,0xf3e4d1,1)
        bed=[(1,.06),(15.85,.06),(15.85,1.35),(1,1.35)]
        solid(bed,.17,.35,0x8d8e82,0,0x8c744b,True)
        for x in [1.85,5.16,7.76,12.96,15.18]:
            foliage('Junction',33.96+x*cos(.075)-.64*sin(.075),3.93+.64*cos(.075)+x*sin(.075),.35,4.27,1.47)
    else:
        for x in range(2,14):
            beam((x,23.85,7.44),(x,29,7.44),.053,.076,0xa9aa9c)
    fencePath([(0,2.83),(0,0),(16.1,0),(16.1,23.2)],1.61,3.4,0x7f9088,.17)

def roseRoof():
    # Paired shallow pitches facing the avenue, gable vents on the ends.
    base=rect(0,0,15.7,27.2)
    if not fine:
        solid(rect(0,0,17.8,28.7),.032,.17,0xadaba0,10,0x93928b,True)
        for p,q in sides(base):
            for z in [.17,3.73,7.29]:
                room(p,q,z,z+3.56,.93,.94,0xdfd7bd,0xa4b3ae,3.2,False)
        for x in [-4.1,4.1]:
            for sign in [-1,1]:
                ridge=[(x,14.02*sign,11.93),(x,-14.02*sign,11.93)]
                eave=[(x+sign*4.1,-14.02*sign,10.85),(x+sign*4.1,14.02*sign,10.85)]
                face(ridge+eave,0xd49182,4)
                face([(x-sign*4.1,-13.6*sign,10.85),(x+sign*4.1,-13.6*sign,10.85),
                     (x,-13.6*sign,11.93)],0xd3b5a4,1)
    else:
        for x in [-4.1,4.1]:
            beam((x,-14.02,11.96),(x,14.02,11.96),.166,.123,0x986159)
            for j in range(-13,14):
                for a in [-4.1,4.1]:
                    beam((x,j,11.96),(x+a,j,10.88),.046,.047,0xc07b6c)
        for k in [-8.1,8.1]:
            beam((k,-14,10.69),(k,14,10.69),.223,.304,0xe2c5aa)

def parkingStrip(n,seed):
    # Perpendicular bays within the small triangle under the flyover.
    rng=random.Random(seed)
    paint=[0xd8d3c9,0xcec6ad,0xefefe4,0xacb0b0,0x737b82,0x343e49,0xdae2e4,0xedeee7]
    for k in range(n+1):
        y=2.56*(k-n*.5)
        if not fine:cap(rect(0,y,5.04,.094),.181,0xe3ddce)
        if k==n:continue
        if rng.random()<.8:
            car(rng.uniform(-.11,.11),y+1.29,.168,1 if seed%2 else -1,rng.choice(paint),rng.random()<.4)
        if fine:box((1 if seed%2 else -1)*-1.9,y+1.29,.233,.185,1.36,.13,0xc4bbab,3,True)

def junction():
    part('Junction')
    rise()
    rotateSite(33.96,3.93,.075,playground)
    rotateSite(-51.5,-47.5,.262,roseRoof)
    if not fine:
        north=[(-66.4,-10.75),(-20.3,-9.27),(-20.3,-2.6),(-44.6,3.4),(-65,11.8)]
        south=[(-64.5,-25.6),(-20.8,-23.7),(-20.8,-18.66),(-64.5,-19.2)]
        solid(north,.034,.168,0xa6a79b,0,0x858783,True)
        solid(south,.034,.168,0x999888,0,0x8a8985,True)
        for x,y in [(-63.9,-20),(-24,-4),(-61.6,8.3)]:
            box(x,y,.81,.9,.66,1.31,0xc7c2b5,1,True)
            box(x,y,1.61,1.28,.96,.32,0x43676b,10)
    rotateSite(-44,-6.6,pi*.5+.027,parkingStrip,16,215)
    rotateSite(-51.6,-.39,pi*.5-.212,parkingStrip,10,94)
    rotateSite(-42.6,-21.8,pi*.5+.023,parkingStrip,16,41)
