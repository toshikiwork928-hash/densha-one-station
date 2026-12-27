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

def hanazonoWest():
    part('HanazonoWest')
    # s=8450. The south side of the avenue is split by a service lane.
    # The nominal OSM rectangles overlap one another or the pavement.
    # Preserve the stamped levels and follow the bends of the frontage.
    site=[(-79.38,-52.45),(-37.36,-41.55),(-37.41,6.91),
          (-94.84,10.98),(-88.71,-22.17)]
    if not fine:
        solid(site,.01,.142,0x86857d,3,0x9e9a90,True)
        cap([(-88.09,-23.522),(-37.57,-26.48),(-37.55,-24.31),(-88.86,-19.93)],.165,0x726e6b,1)
        strip(site[2:4],.38,.142,.228,0xa5a69f,3)
        # Gaps facing the divided street and the open strip west of
        # Chisun. Keep the yard rather than invent another building.
        cap(rect(-47.74,2.986,17.76,7.53,-.06),.165,0x807f78,3)
        for i in range(6):
            x=-55.47+i*2.68
            cap(rect(x,2.83,.092,5.036),.179,0xf6f0e1)
        for i in [0,1,4]:
            rotateSite(-54.13+i*2.68,2.24,pi*.5,car,0,0,.175,-1,[0x959897,0x434651,0,0,0xdddacc][i],True)
        for i in range(6):
            foliage('HanazonoWest',-38.22,-21.6+i*4.56,.145,3.135+.37*sin(i),.748)
    hotel=[(-55.52,-21.41),(-39.83,-22.54),(-39.82,-1.42),(-43.16,-.38),(-55.51,.07)]
    h=wedgeFlats(hotel,8,0x9e9384,0xd2d3cc,{0,1,3})
    rooftop(-49.2,-16.23,h,8.83,6.58,2.028)
    if not fine:
        # Ribbed light-coloured upper floor and the west stair tower.
        box(-55.84,-14.66,h/2,1.646,8.424,h+.5,0xd4cabb,1,True)
        for j in range(8):
            box(-56.714,-14.6,2.448+j*2.927,.148,6.94,1.043,0x869190,6)
        for i in range(4):
            box(-42.54,-18.1+i*4.42,h+.746,1.328,2.677,1.493,0xb7b1a6,8,True)
    front=[(-64.89,-16.31),(-58.45,-17.64),(-58.42,5.581),(-71.471,6.28)]
    corner=[(-92.13,2.412),(-86.66,-16.27),(-75.36,-13.49),(-76.996,-4.692),(-74.89,6.17),(-90.67,7.04)]
    rear=[(-79.32,-49.98),(-68.43,-47.11),(-72.856,-25.75),(-86.44,-26.64)]
    service=[(-60.421,-40.67),(-44.12,-36.56),(-44.081,-28.43),(-65.39,-27.18)]
    for i,(pts,n,paint,glass) in enumerate([(front,3,0xe1dcca,0x929891),(corner,4,0xb4a799,0x96989a),
                                             (rear,5,0xc5c6ba,0x7c848e),(service,5,0xaca79f,0x7f7c7a)]):
        h=n*3.074+1.119
        for j,(a,b) in enumerate(sides(pts)):
            if not fine:
                if j==2 or i==1 and j==4:
                    room(a,b,.145,4.193,.446,.651,0x7f7971,0xa9ada4,2.66)
                    beam((*a,3.312),(*b,3.312),.426,.247,0xbfb8a7)
                else:wall([a,b],.145,4.193,paint,8 if j%2 else 1)
                beam((*a,.16),(*a,h),.171,.202,paint,1)
                for l in range(n-1):
                    z=4.193+l*3.074
                    if j==0 and i!=2:wall([a,b],z,z+3.074,paint,2)
                    else:room(a,b,z,z+3.074,.897,.518,paint,glass,2.413)
            elif j==2:
                ribs(a,b,4.173,h,2.469,0x796b60,.147)
                for z in [4.346,5.43]:
                    beam((*a,z),(*b,z),.231,.186,0xb0ada3)
        if not fine:
            cap(pts,h,[0xb2b6b3,0x948b7b,0xaab1b3,0x827b74][i],5)
            strip(pts,.156,h,h+.456,paint,1,loop=True)
        x,y=[(-63.14,-2.51),(-82.28,-7.33),(-77.6,-35.1),(-52.773,-32.771)][i]
        rooftop(x,y,h,5.786,4.671,1.97,0xa5a19b)
    # The five-storey corner across the diagonal. The 21.4 by 23.5 m
    # OSM envelope touches both roads, so bevel the northwest corner.
    partLot=[(-132.52,-5.24),(-117.16,-8.381),(-105.86,-6.545),(-108.23,8.247),
             (-125.382,9.094),(-132.76,4.162)]
    if not fine:
        solid([(-134.74,-6.398),(-116.56,-9.031),(-104.535,-7.113),(-107.896,11.76),
               (-134.631,13.27)],0,.144,0x999589,3,0x9f9a88,True)
    h=wedgeFlats(partLot,5,0x9b8673,0xb8b2a1,{0,2,3})
    rooftop(-119.12,4.561,h,8.16,4.34,1.662)
