"""The school edge and the two wedges west of Shin-Imamiya (view 7).
Keep the stamped apartment floor counts but cut corners back to the
narrow diagonal street. The older aerial shows an open hotel lot.
"""

def southCourt():
    part('SouthCourt')
    # Site origin 8390. This is the northern part visible on the approach.
    north=[(-134,-19.23),(-68,-2.02),(-27.21,8.21),(-20.16,9.33)]
    if not fine:
        plot=[(-135,-52.14),(-74.85,-54.46),(-21.14,-44.74),(-19.73,9.42)]+north[-2::-1]
        solid(plot,.018,.132,0x9a998b,3,0xc6b99e,True)
        court=[(-133,-49.81),(-73.97,-51.23),(-57.68,-47.92),(-66.27,-6.34),(-130.12,-22.43)]
        cap(court,.162,0xe6c99c,9)
        strip(north,.35,.091,.596,0xa3a398,3)
        strip([(-21.85,-42.45),(-20.41,-10),(-20.16,9.49)],.31,.01,.453,0x9ca19a,3)
        strip([(-134.1,-19.01),(-65.29,-1.01),(-27.29,8.76)],.48,.011,.141,0x58897c,1)
        for i in range(11):
            x=-130.3+i*6.14
            y=-21.16+.259*(x+130.3)
            foliage('SouthCourt',x,y,.13,3.87+sin(x),1.46)
        # A low connecting gallery facing the side lane, at the small
        # footprint beside the hall rather than on the dirt pitch.
        for h in [.17,2.97]:
            room((-31.42,6.39),(-31.42,-2.88),h,h+2.8,.88,.62,0xe1d6b9,0xafb6b3,4.25,False)
            room((-24.24,-2.88),(-24.24,6.39),h,h+2.8,1.26,.62,0xc7c5ba,0xc4d2d7,2.54,False)
            for p in [((-31.42,-2.88),(-24.24,-2.88)),((-24.24,6.39),(-31.42,6.39))]:
                wall(p,h,h+2.8,0xcac3b2,1)
        box(-27.83,1.77,5.778,7.61,9.62,.245,0xc5c5bc,5)
    fencePath(north[:2],4.85,6.36,0x496b62,.6)
    fencePath(north[1:],1.68,3.37,0x487763,.6)
    rotateSite(-40.9,-21.2,.20944,gymHall,11.83,21.96,0x855d50,0xa47a70)

def wedgeFlats(pts,n,skin,top,balconies):
    ring=pts if outline(pts)>0 else pts[::-1]
    h=4.12+2.934*(n-1)
    for i,(p,q) in enumerate(sides(ring)):
        if not fine:
            if i in balconies:room(p,q,.144,4.12,.31,.846,0x877e70,0x9e9893,2.63)
            else:wall([p,q],.144,4.12,skin,2)
            for j in range(n-1):
                z=4.12+2.934*j
                if i in balconies:
                    room(p,q,z,z+2.934,.13,.578,skin,0x9d9fa3,2.95)
                    a1,b1=offset(p,q,.79),offset(q,p,-.79)
                    solid([p,q,b1,a1],z,z+.162,0x98958c,10,0xb8b9ac)
                    strip([a1,b1],.152,z+.151,z+.947,skin,3)
                    beam((*a1,z+1.062),(*b1,z+1.062),.093,.082,0x696e71)
                elif length(p,q)<6.5:
                    wall([p,q],z,z+2.934,skin,1)
                else:
                    a,b=lerp(p,q,.35),lerp(p,q,.48)
                    wall([p,a],z,z+2.934,skin,3)
                    room(a,b,z,z+2.934,.84,.64,skin,0x7c7771,3)
                    wall([b,q],z,z+2.934,skin,3)
            beam((*p,.144),(*p,h+.22),.24,.26,0xd5cfbd)
        elif i in balconies:
            u,v=offset(p,q,.38),offset(q,p,-.38)
            m=max(1,round(length(p,q)/4.37))
            for k in range(m):
                a=lerp(u,v,k/m)
                beam((*a,4.12),(*a,h),.23,.41,0xb0a393,1)
            for j in range(4):
                p1=lerp(u,v,(j+.22)/4)
                box(*p1,1.78,.221,.242,3.54,0xb8ae9d,10)
    if not fine:
        cap(ring,h,top,1)
        strip(ring,.203,h,h+.389,0xc9c8bf,10,loop=True)
    return h

def westSquare():
    part('WestSquare')
    # Origin 8500. A diagonal access lane divides the two buildings;
    # there is no space for two full rectangular OSM envelopes here.
    green=[(-66.49,-8.08),(-49.71,-9.45),(-50.13,1.6),(-55.68,12.72),(-66.33,4.94)]
    second=[(-89.12,5.34),(-74.88,10.54),(-74.61,17.46),(-89.61,18.19)]
    if not fine:
        solid([(-86.62,-6.79),(-46.71,-10.24),(-55.08,14.4),(-68.61,5.07),(-85.22,-2.17)],0,.141,
              0x828787,3,0xb4afa5,True)
        solid([(-89.91,4.61),(-74.07,10.07),(-73.87,17.78),(-90.21,18.86)],0,.137,
              0x8d8c85,3,0xafa69a,True)
        # Retain the two taxi positions and existing station pedestrians
        # to the east. The former OSM parking polygon crossed their row.
        wedge=[(-36.31,-10.45),(-35.31,-10.46),(-35.33,15.91),(-46.28,16.13)]
        solid(wedge,0,.153,0x86857e,3,0x626668,True)
        for j in range(4):
            t=7.52+2.47*j
            cap(rect(-38.43,t,5.19,.117),.168,0xe2dfd2)
            if j in [0,2]:car(-38.28,t+1.23,.164,1,0xd3d1bd if j==0 else 0x474846,True)
        box(-37.41,1.74,.641,1.86,.71,1.03,0xb2ad85,8,True)
        box(-37.42,1.64,2.16,.128,.118,3.923,0x596065,10,True)
        box(-37.4,1.64,3.98,1.673,.243,1.21,0xf0bb4c,10)
        # Pavement continues to the station's original taxi slab; sit
        # below it only where the two partly meet above the ground.
        apron=[(-35.12,-15.41),(-17.76,-16.58),(-9.54,-16.96),(-9.78,-4.16),
               (-17.46,-4.2),(-17.46,15.82),(-34.96,15.82)]
        solid(apron,0,.064,0x8a8a7e,1,0x98958e,True)
        strip([(-34.89,-13.93),(-18.34,-15.17),(-9.24,-15.84)],.21,.073,.203,0xa5a9a3,10)
        # Small service premises on the narrowing tail.
        tail=[(-83.24,-6.37),(-68.58,-7.77),(-68.77,3.27),(-78.37,-.72),(-83.17,-3.32)]
        for a,b in sides(tail):
            wall([a,b],.143,4.76,0xc1b6a1,2)
            room(a,b,4.76,7.5,.63,.73,0xc6c0af)
        box(-74.33,-7.311,2.1,7.91,.303,3.74,0x777775,8,True)
        cap(tail,7.5,0xa19d99,5)
        strip(tail,.16,7.5,7.72,0x838784,10,loop=True)
    first=wedgeFlats(green,12,0xcbbfaa,0x8eb493,{0,2})
    rear=wedgeFlats(second,14,0xbaac96,0xb5ac9e,{0})
    rooftop(-61.95,-2.36,first,5.22,8.65,1.325)
    rooftop(-85.47,13.04,rear,4.76,5.56,1.722)
    rooftop(-71.96,-3.64,7.5,3.16,2.98,.81)
