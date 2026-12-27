"""Terminal roof. Three pairs of circular fan rows and service galleries.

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
    # South end of the three fan banks. The walkway spans the first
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
