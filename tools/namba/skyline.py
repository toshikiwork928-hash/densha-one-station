"""North end of the terminal. Ground datum. Y=0 corresponds to s=10000.

Plan controls: white skylights, offset of the west access, paired hotel
crown viewed from the south. Floors of the podium below the hotel keep
clear of the independently simulated concourse and platform ends.
"""
def skyOffice():
    part('SkyO')
    steel,slate,pearl=0x647488,0x394354,0xc5c7c5
    # The office slab overhangs the light stone shopping base on the
    # south. Recessed brown service spine on the station side.
    a,b=-65.3,-33.15
    core=[(a,3),(a+9,-.8),(-39.4,-.8),(b,4.8),(b,85.35),(a,85.35)]
    pts=rect(-49.51,39.5,33.94,87.3)
    if not fine:
        for j,(p,q) in enumerate(sides(core)):
            if j==3:
                room(p,q,0,5.7,.31,.92,0x968674,0xb6b8ac,3.91)
                for k in range(5):
                    z=5.7+4.89*k
                    room(p,q,z,z+4.89,2.36,.774,0xaba18e,0x8a9394,4.82)
            elif j==5:
                # The western street has two glazed shop floors, a
                # pale stone screen and long, low window slots.
                for k in range(2):
                    room(p,q,k*5.22,(k+1)*5.22,.62,.56,0x444749,0x769099,3.49)
                for z,h,c in [(10.44,13.1,0xddd1bc),(13.1,14.35,0x596977),
                              (14.35,23.93,0xe6dac2),(23.93,25.21,0x48545c),
                              (25.21,30.15,0xd9cbb9)]:
                    if c in (0x596977,0x48545c):
                        for u,v in [(0,.19),(.19,.56),(.56,.61),(.61,.92),(.92,1)]:
                            slot=u==.19 or u==.61
                            bands(lerp(p,q,u),lerp(p,q,v),z,h,c if slot else 0xdcd2bd,
                                  6 if slot else 1,8 if slot else 1)
                    else:wall([p,q],z,h,c,1)
                for y in [12.5,40.41,64.19]:
                    box(a-.38,y,17.61,.91,1.41,25.08,0x46494a,8,True)
            elif j==1:
                room(p,q,0,6.71,.32,.41,0x686260,0x9fafb1,2.84)
                bands(p,q,6.71,10.59,0x434849,6,7)
                wall([p,(-42.52,-.8)],10.59,30.15,0xe8d7b9,1)
                wall([(-42.52,-.8),q],10.59,30.15,0x575655,8)
            elif j in (0,2):
                room(p,q,0,10.59,.44,.6,0x585658,0x97a7aa,3.58)
                if j==2:
                    for i in range(4):
                        z=10.59+i*4.89
                        bands(p,q,z,z+1.38,0x60737b,6,3)
                        wall([p,q],z+1.38,z+4.89,0x505253,1)
                else:wall([p,q],10.59,30.15,0xbab2a1,1)
            else:wall([p,q],0,30.15,0xb5a993,1)
        cap(core,30.15,0x868582,10)
        solid(rect(-46.45,41.45,26,78.9),30.15,36.61,0x707173,8)
        solid(pts,36.6,37.74,slate,10)
        for i in range(7):
            ring=rect(-49.51,39.5,33.1,86.5)
            z=37.74+1.07*i
            for u,v in sides(ring):wall([u,v],z,z+1.07,0x495265,8)
            strip(ring,.76,z+.65,z+1.02,0x65717e if i==6 else 0x35404d,10,True,True)
        solid(pts,45.23,46.28,0x445166,10)
        for j,(p,q) in enumerate(sides(pts)):
            # Different blind positions on the horizontal blue east
            # and south bands. Thin aluminium caps align at corners.
            for k in range(20):
                z=46.28+4.36*k
                bands(p,q,z,z+1.3,0x596477,14)
                n=16 if j%2 else 7
                bands(p,q,z+1.3,z+4.17,
                      lambda i:randomizer.choice([0x7f9dad,0x8a9fa7,0x91b0b7,0x7697a6]),
                      lambda i:7 if randomizer.random()<.205 else 6,n)
                wall([p,q],z+4.17,z+4.36,0xa1a8aa,10)
            wall([p,q],133.48,136,0x445367,1)
            room(p,q,136,142,.42,.73,steel,0x889eaa,4.33)
            wall([p,q],142,147.75,0x5a6a7f,14)
            ribs(p,q,46.29,147.8,10.75,0x667589,.23)
        cap(pts,147.75,0x898f90,10)
        strip(pts,.24,147.75,148,pearl,10,loop=True)
        strip([(-33.1,19.7),(-33.1,74.4)],1.93,5.79,133.47,0x958f85,1)
        for i in range(4):
            rooftop(-49.6,9.4+19.5*i,147.76,18.4,11.4,.94,0x777e7d)
        # Enclosed connection from shops to the station wall.
        box(-29.95,16.3,14.32,6.14,14.81,4.63,0x968f86,1)
        for y in [8.87,23.73]:
            box(-29.95,y,14.37,6.14,.121,2.47,0x78909a,6)
        for z in [12.11,16.6]:box(-29.95,16.3,z,6.21,15.89,.44,pearl,10)
        # The entrance cornice spans *above* the new 2F walkway.
        strip(core[:4],2.2,10.62,11.09,0xdacdbf,10,under=True)
        for z in [15.25,19.89,24.53]:
            strip(core[:2],2.13,z,z+1.21,0xcfc7b7,1,under=True)
        # The underside of the office slab projects beyond the stone
        # service core. A dark mechanical floor separates the two.
        box(-39.03,-.43,21.17,1.82,1.42,20.34,0x343941,8,True)
        for x in [-65.89,-33.13]:
            box(x,-3.73,92.06,1.28,1.29,110.78,0x44495a,10,True)
        box(-49.51,-3.88,39.29,32.77,.84,3.27,0x363a42,8)
    else:
        for j,(p,q) in enumerate(sides(pts)):
            ribs(p,q,46.28,147.76,2.01,0x647488,.058)
        for j in range(10):
            box(-49.42,-.858,12.04+1.926*j,13.74,.128,.047,0xb7aa96,10)
            box(-65.61,6.18+8.21*j,5.35,.71,.44,10.7,0x505454,10,True)
        for x in [-55.6,-52.62,-49.64,-46.66,-43.68]:
            box(x,-.866,20.43,.051,.136,18.87,0xcbbca5,1)
        for i in range(7):
            box(-49.51,-4.281,38.17+i*.371,30.47,.204,.089,0x595f6b,10)

def hotelCrown():
    part('Swiss')
    sand=0xd7d2c2
    white=0xe9e3d7
    iron=0x717677
    blue=0x88a7b1
    # Ante-room above the existing platform end and concourse. Keep
    # the original platform doors, fascia, clearance and traveller paths.
    if not fine:
        base=[(-30.41,75.03),(80.96,75.03),(80.96,115.3),(-30.41,115.3)]
        for j,(p,q) in enumerate(sides(base)):
            if j==0:
                wall([p,q],0,20.54,0xbbaf9e,1)
            elif j==2:
                wall([p,q],0,29.25,0xd8cebc,1)
            else:
                room(p,q,0,5.9,.42,.78,0x9b917c,0xc7bab0,3.8)
                room(p,q,5.9,11,.47,1.09,0xbab198,0x8b9695,3.74)
                wall([p,q],11,20.54,0xc8bba7,1)
                wall([p,q],20.54,29.25,0xd6cbb6,1)
        box(25.27,65.75,24.89,111.33,18.62,8.69,sand,1)
        cap(base,29.25,0x938f87)
        for y in [56.27]:
            box(25.27,y,23.85,109.4,.33,4.26,iron,6)
            for z in [21.72,26.2]:
                box(25.27,y-.18,z,110.4,.74,.426,white,10)
        box(25.27,86.1,30.12,112.03,60.82,1.81,white,1)
        box(12.3,84.6,34.31,83.64,44.63,6.62,0xb9ae99,1)
        box(12.3,61.98,33.65,83.37,.93,3.74,0x9aa6a2,8)
        box(12.3,84.6,37.9,84.74,45.23,.63,sand,1)
        for j in range(3):rooftop(67.83,69+j*15.5,31.03,9.58,11.84,2.9)
        # Guest rooms are narrow, paired bays in a pale stone grid.
        body=rect(12.3,84.6,76.2,30.38)
        for j,(p,q) in enumerate(sides(body)):
            n=7 if j%2 else 20
            if j%2:
                inner=[lerp(p,q,t) for t in [0,.15,.85,1]]
                wall(inner[:2],38.215,121.475,sand,1)
                wall(inner[2:],38.215,121.475,sand,1)
                p,q=inner[1:3]
            for k in range(23):
                z=38.215+3.62*k
                wall([p,q],z,z+1.21,0xc5bdad,1)
                bands(p,q,z+1.21,z+3.29,
                      lambda i:randomizer.choice([0x798483,0x979e9c,0x829599,0x717f83]),
                      lambda i:7 if randomizer.random()<.18 else 6,n)
                wall([p,q],z+3.29,z+3.62,white,10)
            ribs(p,q,38.24,121.77,length(p,q)/n,white,.88)
            if j%2==0:
                # Raised piers change the rhythm every two rooms.
                ribs(offset(p,q,.243),offset(q,p,-.243),37.74,123.09,7.62,white,1.41)
        cap(body,121.475,0xa89f90)
        strip(body,.65,121.49,122.41,white,10,loop=True)
        # Two white end piers and two set-back blue fins either side of
        # the stepped central opening. Their crowns are visibly separate.
        for side in [-1,1]:
            x=12.3+side*29.06
            box(x,84.6,133.85,11.8,29.5,24.75,sand,1,True)
            box(x,84.6,146.55,11.98,29.68,.84,white,1,True)
            ring=rect(x-side*10.49,84.6,10.62,26.1)
            solid(ring,121.475,146.91,blue,14,0x8e9590,True)
            for p,q in sides(ring):ribs(p,q,121.69,146.87,2.12,0xb8c0bc,.29)
            for y in [69.66,99.54]:
                box(x,y,127.72,5.7,.54,12.18,0xd3c8af,1)
                box(x,y-.08,127.72,2.34,.84,10.15,0x687173,6)
            for j in range(5):
                y=74.8+4.9*j
                box(12.3+side*35.08,y,130.25,.49,2.3,14.36,0x7f8790,8)
        box(12.3,84.6,125.95,49.42,29.32,8.95,white,1,True)
        for z in [122.34,126.6]:
            for y in [69.68,99.52]:box(12.3,y,z+1.54,43.8,1.11,3.11,0x82959b,6)
        box(12.3,84.6,134.74,17.9,18.51,8.64,0x798b92,14,True)
        box(12.3,84.6,133.91,18.14,19.32,.63,0xdad8c9,10)
        box(12.3,84.6,139.49,18.37,19.72,.89,0xdad8c9,10,True)
    else:
        for side in [-1,1]:
            for j in range(22):
                box(-27.38+j*3.64,84.6+side*15.49,80.26,.071,.167,83.94,0x9a988c,10)
            for j in range(23):
                box(12.3,84.6+side*15.42,41.55+3.62*j,75.95,.2,.104,white,10)

def nankaiBays(p,q,n,stone,glass):
    # The piers on the round corners and the two end bays are flat.
    # Give the windows their actual narrow proportions instead of
    # stretching one continuous line of shop glass across the drums.
    bands(p,q,6.13,9.64,stone,1)
    for j in range(n):
        a,b=lerp(p,q,j/n),lerp(p,q,(j+1)/n)
        u,v=lerp(a,b,.26),lerp(a,b,.74)
        wall([a,u],9.64,33.1,stone,1)
        wall([v,b],9.64,33.1,stone,1)
        for k in range(4):
            z=9.64+k*4.53
            room(u,v,z,z+4.53,.74,.84,stone,glass,5)
        room(u,v,27.76,33.1,1.67,1.08,stone,glass,5,False)

clockBay=-7.45  # The live clock and station board share this X in ebisu.ts.
displayBay=61.75

def nankaiColonnade(stone,glass):
    # Between the two poster recesses. Nine arches, with paired
    # Corinthian columns on the eight intermediate jambs (Osaka City).
    y=188.25
    left,right=clockBay+4.71,displayBay-4.71
    pitch=(right-left)/9
    if not fine:
        for a,b,n in [(66.1,right,2),(left,-13.67,3)]:
            nankaiBays((a,y),(b,y),n,stone,glass)
        wall([(right,y),(left,y)],6.13,8.48,stone,1)
        for j in range(9):
            x=right-j*pitch
            a,b=(x,y),(x-pitch,y)
            # Low service windows, three mullions and the arch head.
            for k in range(3):
                u,v=lerp(a,b,k/3),lerp(a,b,(k+1)/3)
                room(u,v,8.48,10.24,.25,.31,stone,glass,3,False)
                for f in range(3):
                    z=10.24+f*4.83
                    room(u,v,z,z+4.83,.79,.8,stone,glass,3)
                bands(u,v,24.73,27.48,glass,6)
                strip([u,lerp(u,v,.154)],.31,8.53,24.92,stone,1)
            wall([a,b],27.48,29.13,stone,1)
            for k in range(2):
                u,v=lerp(a,b,k/2),lerp(a,b,(k+1)/2)
                mid=lerp(u,v,.57)
                room(u,mid,29.13,33.1,.57,.93,stone,glass,3,False)
                wall([mid,v],29.13,33.1,stone,1)
            prev=None
            for k in range(11):
                theta=k*pi/10
                pt=(x-.5*pitch+.465*pitch*cos(theta),y+.24,24.71+2.81*sin(theta))
                if prev is not None:
                    beam(prev,pt,.24,.38,0xe7ddca,1)
                    # Fill above each arch on a second, slightly
                    # forward plane. The window turns into a lunette.
                    face([prev,pt,(pt[0],pt[1],27.97),(prev[0],pt[1],27.97)],stone,1)
                prev=pt
            for k in [1,2]:
                box(x-k*pitch/3+.123,y+.168,25.61,.184,.22,2.54,stone,1)
            if j:
                for delta in [-.282,.282]:
                    x0=x+delta
                    box(x0,y+.38,10.61,.55,.78,.87,0xd0c3af,1,True)
                    solid(ellipse(x0,y+.384,.216,.216,7),11.04,23.91,stone,1,False,True)
                    turned(x0,y+.384,[(23.91,.216,.216,stone,1),(24.43,.32,.32,stone,1),
                                   (24.61,.278,.278,0xd0c6b3,1),(24.79,.393,.393,stone,1)],7)
                box(x,y+.47,24.85,1.14,.87,.18,0xe5d7bc,1)
        for z,d,h in [(8.43,.86,.27),(10.24,1.05,.44),(28.27,.55,.5)]:
            box((left+right)/2,y+.33,z,right-left+.7,d,h,stone,1)
    else:
        for j in range(1,9):
            x=right-j*pitch
            for d in [-1,1]:
                for k in [-1,1]:
                    q=x+d*.282+k*.155
                    beam((q,y+.586,23.94),(q+k*.085,y+.81,24.58),.129,.14,0xccc2ad,1)
                box(x+d*.37,y+.81,24.57,.31,.13,.248,stone,1,True)
        for j in range(9):
            x=right-(j+.5)*pitch
            box(x,y+.38,27.59,.38,.3,.65,0xf1e6d1,1,True)

def nankaiBeacons():
    # Blue roof advertising globe, perforated support skirt and the
    # narrow stone lantern over the existing working clock. The banner
    # colours are modelled without an advertisement or a logo.
    x,y=-20.26,175.4
    if not fine:
        turned(x,y,[(33.1,6.34,6.34,0x8c8a86,10),(37.68,2.41,2.41,0xb3afaa,8)],12)
        ball=[]
        for j in range(13):
            a=-1.51+3.02*j/12
            r=4.85*cos(a)
            ball.append((41.97+4.85*sin(a),r,r,(0x254372,0x31538d,0x4779ab)[min(j//5,2)],10))
        turned(x,y,ball,18)
        cap(ellipse(x,y,ball[-1][1],ball[-1][1],18),ball[-1][0],0x455c84)
        box(clockBay,185.13,37.02,4.6,3.37,6.5,0x837b6b,8,True)
        for d in [-1.98,-1.4,1.4,1.98]:
            box(clockBay+d,187.12,38.43,.39,.68,4.22,0xe6ddcc,1,True)
        box(clockBay,185.44,40.58,5.63,4.75,.67,0xeaddc5,1)
        box(clockBay,185.44,41.07,5.06,4.31,.34,0xcabfa8,1)
    else:
        for j in range(12):
            a=j*pi/6
            beam((x+6.37*cos(a),y+6.37*sin(a),33.18),
                 (x+2.44*cos(a),y+2.44*sin(a),37.68),.095,.13,0xdad8cf)

def nankaiBuilding():
    part('Nankai')
    stone=0xe5ddcc;shade=0xbfb6a8;glass=0xb7bab2
    ring=[(-30.47,115.62),(81.06,115.62),(84.1,119.6)]
    ring+=arc(66.1,170.25,18,18,0,math.pi/2,4)
    ring+=arc(-13.67,170.25,16.8,18,math.pi/2,math.pi,4)
    nankaiColonnade(stone,glass)
    nankaiBeacons()
    if not fine:
        for i,(p,q) in enumerate(sides(ring)):
            if i<2:
                wall([p,q],0,33.1,shade,1)
                continue
            room(p,q,0,6.13,.41,.77,0x96826d,0xa59b91,3.24)
            if i!=7:
                nankaiBays(p,q,max(2,round(length(p,q)/3.57)),stone,glass)
        cap(ring,33.1,0x918e85)
        for z,w,h,c in [(6.48,2.8,.6,ironPaint),(9.31,.91,.32,stone),
                         (28.79,1.46,.48,shade),(32.98,1.31,.64,stone),
                         (33.51,1.91,.36,shade),(33.89,.66,1.14,stone)]:
            strip(ring[2:]+[ring[0]],w,z,z+h,c,1,True)
        # Roof additions are set back. The shop canopies turn separately.
        box(25.4,143.71,35.38,93.45,47.64,4.56,0xc3b9a8,1,True)
        box(25.4,146.78,40.71,88.8,34.36,6.11,0x97afa9,14,True)
        box(25.4,146.78,43.97,89.91,34.82,.46,0xabb4a5,10,True)
        for j in range(8):
            x=-14.33+11.26*j
            box(x,146.78,44.21,.17,34.76,.39,0x748a81,10)
        for x in [-19.9,70.7]:
            box(x,143.6,42.17,3.17,33.97,8.93,0x99928a,8)
            box(x,144.04,46.68,3.42,34.9,.46,shade,1,True)
        for x in [-6.43,16.7,39.83]:rooftop(x,128.2,37.66,14.09,6.71,2.01)
        for x in [clockBay,displayBay]:
            box(x,187.93,15.1,4.38,1.65,30.28,0xc9b89c,1,True)
            box(x,188.61,18.15,2.45,.6,16.46,0x76877b,8)
            box(x,188.84,10.51,12.01,2.96,1.21,0x6a766e,10)
        for x in [-15,23.1,61.06]:
            box(x,189.71,6.51,18.54,5.79,.711,0x656767,10)

ironPaint=0x575c5b
def skyline():
    skyOffice()
    hotelCrown()
    nankaiBuilding()
    northFront()
