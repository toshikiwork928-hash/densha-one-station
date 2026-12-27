"""The three 2023 buildings on the south side of Parks.

Local axes match the main garden. OSM supplies the three centre marks but
not the roof layouts. The narrow tower, porous car decks and white bands
follow Nankai's overview (231129, p.37) and the user's overhead view 3.
"""
def rect(x,y,w,d,angle=0):
    return [(x+i*w*.5*cos(angle)-j*d*.5*sin(angle),
             y+j*d*.5*cos(angle)+i*w*.5*sin(angle)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]

def stageRail(pts,z,paint=0xc9c9b8):
    # Steel balustrade at the top of an elevated street.
    if not fine:
        strip(pts,.12,z,z+.823,0x8ba1a1,14)
        strip(pts,.15,z+.82,z+.98,paint,10)
    else:
        for p,q in zip(pts,pts[1:]):
            n=math.ceil(length(p,q)/2.63)
            for j in range(n):
                beam((*lerp(p,q,j/n),z),(*lerp(p,q,j/n),z+1),.096,.092,0x686d68)

def shops(pts,n,z=0):
    # Brick retail podium with setback window bays. Extra relief on the
    # side of the hotel seen by the approaching driver on the curve.
    for k,(a,b) in enumerate(sides(pts)):
        bays=max(1,round(length(a,b)/4.25))
        if not fine:
            for j in range(n):
                h=z+5.44*j
                room(a,b,h,h+5.44,.49,1.06,0x947a68,0xb1c9cc,4.25)
                beam((*a,h+4.61),(*b,h+4.61),.314,.265,0x695f58)
            for i in range(bays):
                p=lerp(a,b,i/bays)
                beam((*p,z+.03),(*p,z+n*5.44),.355,.36,0x978274,2)
        else:
            p,q=offset(a,b,.42),offset(b,a,-.42)
            for j in range(n):
                h=z+5.44*j
                beam((*p,h+3.88),(*q,h+3.88),1.11,.23,0x766f5d)
                for i in range(0,bays,2):
                    u,v=lerp(p,q,(i+.12)/bays),lerp(p,q,(i+.88)/bays)
                    beam((*u,h+3.61),(*v,h+3.61),.21,.39,[0xd2ac69,0xe7d1bc,0x89b6ae,0xe0b98f][(i//2+k)%4],7)
    if not fine:cap(pts,z+5.44*n,0xa6a39a,1)

def lightwell():
    # The roof at 140.76 m carries a 0.80 m raised rim. The northern
    # square and marker are shown on the recent overhead, not on GSI 2017.
    grey=0x485c63
    z=140.76
    if not fine:
        box(0,7.8,z+.138,19.2,19.5,.276,0xbab3a1,0,True)
        box(0,7.8,z+.291,17.42,17.42,.046,0xddd8b8,0,True)
        strip(rect(0,7.8,16.72,16.72),.203,z+.315,z+.36,0xc48450,15,loop=True)
        strip(ellipse(0,7.8,3.44,3.44),.248,z+.319,z+.394,0xc4804d,15,loop=True)
        for x in [-1.19,1.19]:box(x,7.8,z+.371,.462,4.03,.093,0xc4804d,15,True)
        box(0,7.8,z+.371,1.96,.483,.093,0xc4804d,15,True)
        for x in [-8,-5.3,-2.6,.1,2.8,5.5,8.2]:
            box(x,-10.42,z+.331,2.12,14.22,.662,grey,8,True)
            for y in [-16.1,-10.41,-4.72]:
                box(x,y,z+.674,2.13,.106,.046,0x839093,10,True)
        for x in [-9.58,9.58]:
            for y in [-17.82,17.82]:
                box(x,y,z+.357,.28,.31,.708,0xc05940,10,True)

def ribs(a,b,z,h,pitch,paint,wide):
    # Separate projected fins. No baked logo or downloaded picture.
    n=max(2,round(length(a,b)/pitch))
    for j in range(n):
        p=lerp(a,b,j/n)
        q=lerp(a,b,(j+wide/pitch)/n)
        outer=[offset(p,q,.342),offset(q,p,-.342)]
        wall(outer,z,h,paint,1)
        wall([p,outer[0]],z,h,0xcecabf,0)
        wall([outer[1],q],z,h,0xcbc8bd,0)
        cap([p,*outer,q],h,0xf0ebe0)

def centara():
    part('Centara')
    # The plinth is a skew quadrilateral on the north of both other lots.
    podium=[(-88,65.44),(-32.18,75.81),(-42.51,112.42),(-80.18,96.85),(-91.54,84.97)]
    shops(podium,3)
    shaft=rect(-60.35,85.82,23.67,38.73,.287)
    if not fine:
        for index,(a,b) in enumerate(sides(shaft)):
            num=8 if index%2==0 else 13
            for f in range(27):
                h=16.32+4.019*f
                wall([a,b],h,h+.58,0x8bacc1 if f%3 else 0xacc5d4,14)
                bands(a,b,h+.58,h+3.61,0xc1e9fc if f%4 else 0xb2d8ea,
                      lambda k:7 if randomizer.random()<.23 else 14,num)
                wall([a,b],h+3.61,h+4.019,0xa2a9a6,10)
            z=16.32+27*4.019
            # Glazed restaurant crown with the projecting lantern uprights.
            for j in range(4):
                y=z+j*(140.76-z)/4
                room(a,b,y,y+(140.76-z)/4,.37,.291,0x768e94,0xbfe7ee,2.94,False)
            # Recesses occur in pairs. The Hotel's white fins turn back
            # in section, and reach different heights in the lantern.
            for i in range(num):
                end=140.71 if i in (0,num-1) else z+8.1 if i%4==1 else z+.94
                c,d=lerp(a,b,i/num),lerp(a,b,(i+(.43 if i%3 else .51))/num)
                u,v=offset(c,d,.45),offset(d,c,-.45)
                wall([u,v],16.32,end,0xf3f5f2,15)
                wall([c,u],16.32,end,0xe0e5e3,1)
                wall([v,d],16.32,end,0xe0dfd6,1)
                cap([c,u,v,d],end,0xfaf9ee)
                p=lerp(u,v,.54)
                beam((*p,16.46),(*p,end),.167,.24,0xeaeae4,10)
                p=offset(lerp(a,b,(i+.71)/num),b,.146)
                beam((*p,z),(*p,140.73),.125,.177,0x7e979f,10)
            p=offset(a,b,.151)
            beam((*p,z),(*p,140.72),.29,.21,0x374c54)
            if index in (0,2):
                for t,u in [(.38,.65),(.986,.848)]:
                    beam((*offset(lerp(a,b,t),b,.826),140.67),
                         (*offset(lerp(a,b,u),b,.826),z+.183),.624,.517,0xe2e8e9,15)
            beam((*a,140.63),(*b,140.63),.74,.52,0x91a8b3,10)
        cap(shaft,140.76,0x757e7b,5)
        strip(shaft,.211,140.76,141.56,0x64747a,10,loop=True)
        rotateSite(-60.35,85.82,.287,lightwell)
        # Low parapet and a small row of rooftop mechanical housings.
        strip(podium,.21,16.32,17.23,0x8e7864,2,loop=True)
        for x,y in [(-83.1,76.7),(-82.6,83.9)]:
            rooftop(x,y,16.32,5.63,5.29,2.26)
    else:
        for a,b in sides(shaft):
            for k in [0,1,2,3,4,5]:
                z=16.8+k*4.019
                beam((*a,z),(*b,z),.193,.123,0xb4b7b3)
        for a,b in sides(podium)[:2]:
            for j in [.16,.51,.85]:
                p=offset(lerp(a,b,j),b,.188)
                beam((*p,.07),(*p,16.64),.31,.31,0xb29579,2)

def southSquare():
    # Dark, open parking floors crowned by the white office blade.
    pts=[(-85.94,23.4),(-56.12,28.27),(-61.49,66.52),(-92.04,60.86)]
    shops(pts,1)
    z=5.44+3*3.39
    for a,b in sides(pts):
        if not fine:
            for j in range(3):
                h=5.44+j*3.39
                u,v=offset(a,b,-1.09),offset(b,a,1.09)
                wall([u,v],h,h+3.39,0x666461,8)
                strip([a,b],1.26,h,h+.41,0x88847c,1,True)
                strip([a,b],.81,h+.41,h+.83,0x758653,9)
                for k in range(5):
                    p=lerp(a,b,k/5)
                    beam((*p,h+.37),(*p,h+3.41),.414,.41,0x767977)
            for j in range(10):
                h=z+j*4.118
                bands(a,b,h,h+3.52,0xc3dfed,
                      lambda k:7 if randomizer.random()<.258 else 14,max(3,round(length(a,b)/3)))
                wall([a,b],h+3.52,h+4.118,0x8f9ca2,10)
            ribs(a,b,z,z+41.18,3.14,0xf1f0e9,1.011)
            beam((*a,z),(*b,z),.97,.37,0x979387)
            wall([a,b],z+41.18,57.31,0xd7d9d3,1)
        else:
            for j in range(3):
                for h in [.14,.71]:
                    beam((*offset(a,b,.671),5.44+j*3.39+h),(*offset(b,a,-.671),5.44+j*3.39+h),
                         .128,.116,0x767c6c)
    if not fine:
        cap(pts,57.31,0xc6c6bd,1)
        strip(pts,.328,57.31,58.35,0xdeddd4,10,loop=True)
        for p in [(-79,35.18),(-77.1,52.22)]:
            box(*p,57.81,9.74,9.02,1.0,0x848686,8,True)
        for j in range(4):box(-66.11-j,38.83+4.53*j,57.73,3.29,3.29,.79,0x92958f,10,True)

def keihan():
    pts=[(-48.78,30.89),(-15.98,34.26),(-23.9,71.69),(-55.64,67.13)]
    shops(pts,2)
    for a,b in sides(pts):
        if not fine:
            for i in range(7):
                z=10.88+i*3.72
                wall([a,b],z,z+1.12,0xf0ebe0,1)
                bands(a,b,z+1.12,z+3.15,0xbacece,lambda k:7 if randomizer.random()<.3 else 6,10)
                wall([a,b],z+3.15,z+3.72,0xebe9de,0)
                beam((*a,z+.32),(*b,z+.32),.44,.37,0xe3dfd6)
            for j in [1,3,6,8]:
                p=lerp(a,b,j/10)
                beam((*p,10.6),(*p,36.89),.311,.317,0xb4b7af)
        else:
            for k in range(7):
                z=12.01+k*3.72
                beam((*a,z),(*b,z),.155,.094,0xbcbab4)
    if not fine:
        cap(pts,36.92,0xc0c1b9,5)
        strip(pts,.382,36.92,37.74,0xddd7c7,1,loop=True)
        for x,y in [(-38.42,42.79),(-41.07,57.49),(-28.41,46.26)]:
            rooftop(x,y,36.92,7.11,8.69,2.1)

def departmentShop():
    # The large western store has a broad parking roof, vent slots and
    # a separate column of lift lobbies. The land narrows to the southwest.
    ring=[(-173.07,14.12),(-99.84,22.34),(-102.52,82.19),(-124,73.8),(-181.21,50.52)]
    if not fine:
        for a,b in sides(ring):
            room(a,b,.09,5.47,.89,1.4,0xcbbeab,0x92afc4,5.49)
            for f in range(3):
                z=5.47+f*5.079
                bands(a,b,z,z+4.43,0xe0dace,1,math.ceil(length(a,b)/6.73))
                wall([a,b],z+4.43,z+5.079,0x818b93,10)
            for f in range(4):
                z=20.707+f*3.15
                room(a,b,z,z+3.15,1.19,.51,0xb5bcb8,0x8b9c9f,5.2,False)
            wall([a,b],33.307,34.7,0xb2aaa0,10)
        cap(ring,34.7,0x969ea2,1)
        strip(ring,.28,34.69,35.62,0xb4ae9f,10,loop=True)
        for x,y in [(-119.67,66.78),(-164.67,25.69)]:
            rooftop(x,y,34.7,12.77,10.73,4.32)
        for j in range(15):
            x=-163.9+j*3.39
            box(x,42.71,34.732,.118,5.23,.034,0xd6d7cc,15,True)
        for i in range(9):
            x=-154.1+4.23*i
            box(x,29.91,34.948,3.59,5.53,.259,0x475b6d,14,True)
    else:
        for p,q in sides(ring):
            beam((*p,6.43),(*q,6.43),.421,.322,0xb19e89)
            for j in range(6):
                m=lerp(p,q,(j+.38)/6)
                beam((*m,19.77),(*m,34.95),.172,.22,0xaeb7b2)

def southBlocks():
    centara()
    part('Square')
    southSquare();keihan();departmentShop()
    site=[(-14.71,30.95),(-28.4,74.91),(-93.14,63.57),(-88.31,21.83)]
    if not fine:
        solid(site,-.08,.123,0xa3937e,3,0xb7a995,True)
        link=[(-54.1,29.8),(-58.51,65.04),(-60.41,70.66)]
        strip(link,5.71,5.49,6.07,0xb7afa1,11,True)
        for d in [-1,1]:stageRail(rim(link,d*2.73),6.07)
        for p in link[:-1]:box(*p,2.804,.991,1.14,5.51,0xa7ac9f,1,True)
        # Upper link crosses the east-west street at the two podiums.
        outer=[(-79.79,95.68),(-84.98,107.96),parkXY(466,149)]
        strip(outer,4.77,5.6,6.1,0xd7ccba,11,True)
        for d in [-1,1]:stageRail(rim(outer,d*2.23),6.1)
        for x,y in [(-49,28.5),(-64,25.7),(-72.17,24.94),(-83.78,22.71)]:
            solid(ellipse(x,y,1.16,1.32,8),.089,.31,0xb2ada2,3,0x667550,True)
            foliage('Square',x,y,.305,4.28,1.89)
        # Paved approach on the rail-facing side. Planter boxes are
        # clear of the east hotel wall and the edge of the elevated line.
        walk=[(-11.4,32.08),(-18.41,71.88),(-33.32,110.27)]
        strip(walk,6.5,-.12,.168,0xbbafa1,11)
        plants('Square',rim(walk,1.84),.16,6.84,1.72,5.25)
