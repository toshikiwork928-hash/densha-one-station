"""Kizu junior high and the two Ebisu greens, in local s=8800 metres.

Retain the corners of the existing OSM uses, inset from the adjusted
pavement at the track. Internal features follow reference 6. The colours
of the pool surround and the tennis clay separate them in a distant view.
"""
def rotateSite(x,y,theta,draw,*args):
    global P
    prev=P
    P=lambda a,b,h:prev(x+a*cos(theta)-b*sin(theta),y+b*cos(theta)+a*sin(theta),h)
    draw(*args)
    P=prev

def fencePath(points,h,step=5,green=0x526658,z=.145):
    for p,q in zip(points,points[1:]):
        count=math.ceil(length(p,q)/step)
        if not fine:
            for j in range(count):
                a=lerp(p,q,j/count)
                box(*a,z+h*.5,.132,.14,h,green,10,True)
                if h>3.5:
                    box(*a,z+.21,.295,.308,.42,0x989787,3,True)
            beam((*p,z+h-.075),(*q,z+h-.075),.104,.089,green)
            beam((*p,z+.21),(*q,z+.21),.16,.32,0x8a9287)
        else:
            for j in range(count):
                if h>=3.5 and j%3==0:
                    a,b=lerp(p,q,j/count),lerp(p,q,(j+1)/count)
                    beam((*a,z+h-.24),(*b,z+.34),.052,.056,green)
            for i in range(1,4):
                y=z+h*i/4
                beam((*p,y),(*q,y),.028,.031,green)

def schoolPool():
    if not fine:
        # Low plant and raised pool, non-coplanar coping and lane floats.
        box(0,0,1.33,20.42,32.47,2.63,0xd2cab6,1,True)
        box(0,0,2.69,20.5,32.5,.17,0x83c7f2,0,True)
        box(1,0,2.793,13,25.45,.077,0xd5e5db,0,True)
        box(1,0,2.854,12.5,25,.054,0x3a8c7e,14,True)
        for i in range(1,6):
            box(1-6.25+12.5*i/6,0,2.897,.078,24.94,.038,0xa7cfb3,10,True)
        for d in [-1,1]:
            box(d*10.13,0,3.07,.24,32.51,.59,0xd3d5cb,1,True)
            box(0,d*16.13,3.07,20.24,.24,.59,0xd3d5cb,1,True)
            box(-8.616,d*10.32,4,3.14,9.88,2.446,0xc4bdab,8,True)
            box(-8.616,d*10.32,5.28,3.38,10.08,.16,0xd1cabb,5)
        box(1.13,-14.6,2.834,6.16,2.23,.124,0x539c94,14,True)
    else:
        for i in range(6):
            x=1-6.25+(i+.5)*12.5/6
            for d in [-1,1]:
                box(x,d*12.84,3.053,.54,.51,.462,0xebe8cc,0,True)
                box(x,d*11.46,2.901,.88,.098,.041,0x437764,10,True)
        for x in (-9.638,9.638):
            for y in (-14,0,14):
                box(x,y,3.63,.075,.076,1.71,0x6d8579)
            box(x,0,4.455,.08,28.13,.101,0x89a09c,10)

def schoolWing(w,d,n):
    h=n*3.65+.24
    pts=[(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]
    if not fine:
        for a,b in sides(pts):
            for k in range(n):
                z=.24+3.65*k
                room(a,b,z,z+3.65,1.014,.56,0xd4d1c5,0xb8d7dc,3.08,False)
            num=max(2,round(length(a,b)/6.3))
            for i in range(num):
                p=lerp(a,b,i/num)
                beam((*p,.167),(*p,h+.45),.353,.384,0xd6cdb7,1)
            for k in range(n):
                z=.38+3.65*k
                beam((*a,z),(*b,z),.338,.34,0xd9dbd4,0)
        cap(pts,h,0xd3d1c4,5)
        strip(pts,.29,h,h+.82,0xc5c4bd,1,loop=True)
        rooftop(-w*.263,d*.184,h,5.75,5.14,2.73)
        if w>30:
            box(w*.248,0,h+1.78,4.27,3.28,3.56,0xbec1b7,0,True)
            box(w*.248,0,h+3.692,4.41,3.58,.27,0x9a9487,10)
        else:
            for k in range(8):
                box(w*.275,-17.73+k*4.44,h+.326,6.82,4.09,.164,0x41586e,14,True)
    else:
        for a,b in sides(pts):
            for k in range(n):
                z=.23+3.65*k+1.01
                beam((*a,z),(*b,z),.192,.112,0x9ca095)
            for t in [.061,.548,.967]:
                p=offset(lerp(a,b,t),b,.238)
                beam((*p,.19),(*p,h+.61),.13,.13,0x928c82)
        if d>30:
            for y in [-17.73+k*4.44 for k in range(8)]:
                for j in [-1,0,1]:box(w*.275+2.11*j,y,h+.416,.052,4.116,.061,0xbfc1bf)

def gymHall(w=13.3,d=15.87,tile=0xdca18e,ridge=0xe6b4a6):
    span=d/15.87
    if not fine:
        for m in [-1,1]:
            box(w*m,0,5.1,.34,d*2,10.04,0xd3c8b4,1,True)
            box(0,d*m,5.1,2*w,.33,10.04,0xcebda8,3,True)
            for j in range(7):
                box((w+.19)*m,(-12.45+j*4.15)*span,7.71,.09,3.42*span,2.83,0xb4cfd5,6,True)
            face([(.0,-d-.48,11.6),(m*(w+.53),-d-.48,10.21),(m*(w+.53),d+.48,10.21),(0,d+.48,11.6)][::m],tile,5)
            face([(-w,m*d,10.12),(w,m*d,10.12),(0,m*d,11.59)][::-m],0xc3c0af,1)
            box(w*m,0,10.23,.88,d*2+.892,.28,0xe4ddce,10)
        box(0,0,11.62,.36,2*d+1,.26,ridge,10)
    else:
        for d0 in [-1,1]:
            for j in range(9):
                y=(-14+j*3.5)*span
                beam((.025,y,11.63),(d0*(w+.3),y,10.26),.058,.074,0xb77465)
                box(d0*(w+.21),y,5.22,.238,.245,10.13,0xbfb4a3)

def schoolGround():
    ring=[(-40.7,-26.91),(-104.9,-43.1),(-122.9,23.8),(-126.1,41.4),(-117.6,62.5),
          (-27.1,79.02),(-22.5,76.5),(-21.3,-20.7),(-24.7,-22.68)]
    if not fine:
        solid(ring,-.138,.124,0xa9a399,1,0xd8c8a6,True)
        # Irregular sweep of pale earth, then faint athletics lines.
        play=[(-93.7,52.4),(-56.1,57.2),(-52.2,40),(-34.3,43.2),(-31.8,29.5),
              (-31.4,-6),(-53.9,-23.9),(-63.8,-26.3),(-75.1,-23),(-84.3,9.5),(-99.3,8.4)]
        cap(play,.156,0xeddbb1,9)
        for j in [0,1]:
            a=22.5+j*.87
            border=arc(-57,24,a,a,0,pi,18)+arc(-57,4,a,a,pi,2*pi,18)
            strip(border,.135,.164,.188,0xe9d8b6,15,loop=True)
        for y in [-14.5,41.7]:
            for x in [-60,-54]:
                box(x,y,1.453,.126,.124,2.58,0xe5ddd0,10,True)
                beam((x,y,2.708),(x,y+(-1.73 if y<0 else 1.73),.176),.094,.094,0xc6c1bd)
            box(-57,y,2.68,6.12,.156,.159,0xe2ddca,10)
        # Track-side stores with individual shutter bays and tiny sunshades.
        for y in [-3.91,5.31,31.7]:
            box(-24.74,y,1.73,5.27,8.84,3.21,0xbabcb3,1,True)
            box(-24.74,y,3.41,5.61,9.15,.221,0xd7dbd4,5)
            for j in [-1,1]:box(-27.44,y+j*2,1.54,.16,3.52,2.77,0xacae9d,8,True)
        for x,y in [(-24.3,-19.5),(-24.6,-14.3),(-24.8,-10.2),(-24.3,12),(-24.3,24),
                    (-30.5,35.2),(-37.4,-24),(-46,-27.05),(-58.2,-29.84)]:
            foliage('Grounds',x,y,.124,4.8,2.12)
        # Narrow verandas connect the wings over a covered walkway.
        strip([(-83,48),(-81.6,54)],4.17,3.46,4.16,0xb5bbb3,10,True)
    fencePath(ring+[ring[0]],2.35,4.5)
    fencePath([(-30.81,-7),(-31.19,38)],7.18,6.6,0x4d7164)
    rotateSite(-35.72,60.23,.216,schoolPool)
    rotateSite(-86.7,57.56,.199,schoolWing,54.6,14.15,5)
    rotateSite(-104.3,17.41,.239,schoolWing,20.19,46.7,4)
    rotateSite(-91.68,-21.33,.238,gymHall)

def tennisCourt(x,y):
    if not fine:
        box(x,y,.17,17.41,31,.11,0xbf995b,9,True)
        mark=0xf0dfbd
        for i in [-1,1]:
            box(x,y+11.88*i,.247,10.97,.087,.047,mark,15,True)
            box(x,y+6.4*i,.247,8.23,.087,.047,mark,15,True)
        for j in [-5.485,-4.115,4.115,5.485,0]:
            box(x+j,y,.251,.089,12.8 if j==0 else 23.77,.049,mark,15,True)
        for i in [-6.4,6.4]:
            box(x+i,y,.769,.139,.135,1.09,0x416255,10,True)
            beam((x+i,y,1.31),(x,y,1.146),.063,.049,0xebdecc)
        box(x,y,.645,12.78,.049,.838,0x796b50,10,True)
    fencePath([(x-9.15,y-15.93),(x+9.16,y-15.93),(x+9.16,y+15.94),
               (x-9.15,y+15.94),(x-9.15,y-15.93)],3.97,4)

def greens():
    part('Grounds')
    schoolGround()
    sand=[(30.39,39.8),(30.77,81.64),(32.96,85.14),(92.04,101.7),(98.8,42.49),(75.5,39.61)]
    park=[(27.69,3.79),(31.41,.44),(78.8,3.11),(77.9,39.63),(27.46,39.94)]
    south=[(-69.5,-95.5),(-24.8,-81.8),(-20.8,-84.8),(-21.4,-111.5),
           (-36.3,-116.3),(-39,-106),(-76.8,-118.1),(-80.7,-101.9)]
    if not fine:
        solid(park,-.13,.12,0x949a81,3,0xd4bd95,True)
        solid(sand,-.11,.135,0x909577,3,0x9c9e5e,True)
        # Worn ball field. The stepped boundary leaves grass along the
        # eastern fence. Foliage never turns the centre into a forest.
        worn=[(31.04,82.13),(33.36,84.88),(57.01,91.67),(65.44,88.81),
              (61.31,83.21),(64.02,75.17),(60.49,68.36),(65.87,61.2),
              (59.6,54.13),(47.62,53.22),(39.3,49.8),(38.12,56.63),(32.31,56.45)]
        cap(worn,.176,0xe5d4ae,9)
        for i in range(49):
            x=randomizer.uniform(43,88);y=randomizer.uniform(44,86)
            if x<61 and y>54:continue
            n=9;a=randomizer.uniform(1.7,4.32)
            cap([(x+a*randomizer.uniform(.45,1.27)*cos(j*2*pi/n),y+a*sin(j*2*pi/n)) for j in range(n)],
                .183+.0007*i,randomizer.choice([0xb7a977,0xa7a56e,0x79844b]),9)
        solid(south,-.151,.128,0xb5af9e,3,0x899850,True)
        cap([(-65,-98),(-30,-87.66),(-26,-99.4),(-42,-105.68),(-67,-111.2)],.158,0xe4cb9a,9)
        box(39.44,35.51,2.57,18.78,7.42,4.9,0xc2c8b2,1,True)
        box(39.44,35.51,5.06,19.02,7.81,.41,0x939799,5)
        for m in range(5):box(32.2+3.61*m,31.707,3,2.87,.18,1.96,0x91bac5,6,True)
        for ps,z,rad in [
            ([(29.81,5.86),(29.32,30.73)],.12,2.3),
            ([(33.42,4.07),(76.43,5)],.12,2.7),
            ([(51.87,8.24),(51.91,36.97)],.12,2.07),
            ([(76.27,8.47),(76.68,36.16)],.12,2.17),
            ([(-24.01,-108.5),(-23.38,-86.6),(-67,-99.74)],.128,2.21),
            ([(-35.55,-107.37),(-37.66,-111.08)],.128,2.31)]:
            plants('Grounds',ps,z,3.96,rad,6.82)
        for x,y in [(37.66,14.74),(-46.2,-97.81)]:
            for d in [-1,1]:
                box(x+1.61*d,y,1.39,.13,.151,2.576,0x527e78,10,True)
                for v in [-1,1]:
                    beam((x+1.61*d,y+v, .14),(x+1.61*d,y,2.62),.084,.074,0x426861)
                box(x+.86*d,y,.76,1.01,.424,.116,0xa77149,2)
                for w in [-.428,.428]:box(x+.86*d+w,y,1.7,.055,.065,1.85,0x655a41)
            box(x,y,2.69,3.61,.173,.137,0xebb746)
    fencePath(sand+[sand[0]],6.81,5.14)
    fencePath(park+[park[0]],1.45,5)
    fencePath(south+[south[0]],1.49,4.1)
    tennisCourt(64,22.46)
