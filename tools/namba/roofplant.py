"""Terminal roof. Long and transverse rows of circular fans and service galleries.

The equipment is at the platform side of the deck. The car park lies
between the transverse gallery and the ridged concourse roof. Origin on
the concrete roof slab, the datum of the existing parking modules.
"""
def cooler():
    part('Cooler')
    case=0xbcbaa9
    if not fine:
        # Pairs of pipes on a continuous raised service curb.
        box(0,0,.29,8.49,21.68,.58,0x989891,1,True)
        box(0,0,1.92,6.44,21.05,2.73,case,8,True)
        box(0,0,3.389,6.71,21.27,.21,0xcfcfc0,10)
        for side in [-1,1]:
            for z in [1.652,2.354]:
                box(side*3.59,0,z,.334,21.75,.36,0xc9ac82,10)
            for j in range(4):
                y=7.68-j*5.13
                box(side*3.64,y,1.818,.65,.245,2.66,0x9a988d,10)
                box(side*3.326,y,3.02,.94,.426,.4,0xbdb3a0,10)
    for side in [-1,1]:
        x=side*1.516
        for i in range(7):
            y=(i-3)*2.96
            if not fine:
                throat=ellipse(x,y,1.113,1.113,12)
                wall(throat+[throat[0]],3.495,3.986,0x61645d,8,True)
                cap(throat,3.502,0x414849)
                turned(x,y,[(3.48,1.436,1.436,0x979582,1),
                            (3.906,1.203,1.203,0xc6c6b8,10),
                            (3.986,1.218,1.218,0xdcdbce,10)],12)
                ribbon(throat,ellipse(x,y,1.218,1.218,12),3.986,0xe4e0d1)
            else:
                for j in range(5):
                    a=.4*j*pi+i*.242
                    pts=[(x+r*cos(a+t),y+r*sin(a+t))for r,t in [(.12,-.23),(.99,.14),(.99,.35),(.12,.71)]]
                    cap(pts,3.593,0x69706a,10)
                solid(ellipse(x,y,.28,.28,6),3.533,3.69,0x85847a,10,None,True)
                box(x,y,4.014,2.38,.037,.056,0xbfc0b2,10)
                box(x,y,4.021,.037,2.38,.056,0xbfc0b2,10)

def plantEnd():
    part('PlantEnd')
    # North end of the fan banks. The walkway spans the first
    # aisle over the shops, not a bridge over the actual station tracks.
    if not fine:
        box(0,0,3.45,91.63,4.48,.31,0xbdbfb6,10)
        for side in [-1,1]:
            box(0,side*2.02,3.23,91.75,.22,.55,0xe1dfd4,10)
            box(0,side*2.07,4.75,91.66,.087,.094,0xcdd2c9,10)
            for i in range(24):
                box(-45.34+i*3.943,side*2.07,4.17,.122,.097,1.14,0xe5e4d9,10)
            for i in range(12):
                x=-44.87+i*8.142
                box(x,side*2.02,1.535,.248,.295,3.07,0xe1ddd3,10,True)
                box(x,side*2.02,.21,.661,.712,.422,0x9a9990,1,True)
        for x in [-16.3,12.3,37.5]:
            box(x,0,5.13,9.12,4.37,3.14,0xb5b1a3,8)
            box(x,0,6.74,9.29,4.45,.344,0xd2d0c2,5)
        for x in [-34.23,25.16]:
            for dx in [-1.8,1.8]:
                beam((x+dx,2.63,.137),(x+dx,8.98,3.47),.267,.26,0xcbc7b9,10)
            for j in range(18):
                box(x,2.82+j*.343,.21+.19*j,3.51,.38,.19,0xcac8b6,10)
    else:
        for i in range(46):
            for side in [-1,1]:
                box(-45+i*2,side*2.07,4.27,.038,.095,.99,0x7c8581,10)
        for x in [-34.23,25.16]:
            for dx in [-1.8,1.8]:
                beam((x+dx,2.63,1.113),(x+dx,8.98,4.46),.087,.097,0xd7d2c4)
                for j in range(6):
                    box(x+dx,2.83+j*1.19,.72+j*.624,.069,.08,.99,0xc9d0c2,10)

def plantRoof():
    cooler()
    plantEnd()

def hood():
    # Repeating pale covers with a horizontal opening, along the outer
    # parapet in the architect's aerial. The equipment type is uncertain.
    part('Hood')
    case=0xe4e5dd
    if not fine:
        box(0,0,.213,5.37,3.22,.426,0x8d918b,10,True)
        box(.06,0,.85,4.79,2.895,1.037,0xa4aaa9,8,True)
        path=[(-2.49,1.08),(-2.31,1.49),(-1.92,1.78),(-1.42,1.89),(1.49,1.89),
              (2.08,1.75),(2.53,1.38)]
        for i,((a,h),(b,z)) in enumerate(zip(path,path[1:])):
            for m,n in ([(-1.48,-.437),(.437,1.48)] if i==3 else [(-1.48,1.48)]):
                face([(a,m,h),(b,m,z),(b,n,z),(a,n,h)],case,10)
            for sign in [-1,1]:
                points=[(a,1.48*sign,.918),(b,1.48*sign,.918),(b,1.48*sign,z),(a,1.48*sign,h)]
                face(points if sign<0 else points[::-1],0xcccdc6,10)
        for x,z in (path[0],path[-1]):
            box(x,0,(z+.913)/2,.021,2.962,z-.913,0xd9dad1,10,True)
        wall([(-1.42,-.437),(-1.42,.437),(1.49,.437),(1.49,-.437),
              (-1.42,-.437)],1.64,1.89,0x676f70,10)
        cap(rect(.035,0,2.91,.874),1.64,0x333b42,15)
        for d in [-1,1]:
            box(2.641,d*.75,.92,.397,.77,1.47,0xb1b8b5,10,True)
    else:
        for k in range(8):
            box(-1.259+k*.37,0,1.693,.053,.87,.051,0x91969a,10)
        for d in [-1,1]:
            box(-2.494,d*.639,.91,.18,.18,1.337,0x8e8d83,10)
            beam((-2.471,d*.64,1.562),(-1.847,d*.64,1.827),.12,.099,0xd3d4d0)

def pipeway():
    """Only the long banks have room for the two flanking galleries."""
    part('Pipeway')
    for sign in (-1,1):
        x=4.85*sign
        if not fine:
            box(x,0,2.694,1.72,21.727,.303,0xab9b81,10)
            for t in [-.42,.27]:
                box(x+t,0,2.971,.591,21.754,.421,0xc1a578,10)
                for k in range(7):
                    y=(k-3)*3.10
                    box(x+t,y,3.04,.634,.393,.59,0xbca286,10)
            for j in range(4):
                y=(j-1.5)*6.91
                box(x,y,1.299,.314,.396,2.612,0x877c67,10,True)
                beam((sign*3.63,y,1.21),(sign*5.46,y,2.64),.213,.196,0xb09b75,10)
            for y in [-10.24,10.24]:
                box(x-.622*sign,y,2.2,1.743,.455,.472,0xa39076,10)
                box(x,y,2.41,.471,.46,.843,0xc3a674,10)
        else:
            for j in range(8):
                box(5.618*sign,(j-3.5)*3.06,3.261,.072,.077,.971,0x948570,10)
            for z in [3.312,3.726]:
                box(5.618*sign,0,z,.063,21.617,.062,0xc7baa1,10)
