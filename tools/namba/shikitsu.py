"""West side of the elevated tracks at Shikitsuhigashi. Y=0 is s=9200.

The forecourt, auditorium and tower are separate solids. The latter two
turn to face the street while the office ribs follow the railway.
"""
def lip(pts,z,h,c,i=10):
    for p,q in sides(pts):wall([p,q],z,h,c,i)

def balconyTower():
    # 33 occupied floors, with a taller plinth. The narrower inner walls
    # show through between the projecting continuous balcony slabs.
    core=rect(0,0,37.2,30.1)
    edge=rect(0,0,40.2,33.1)
    sill=rect(0,0,39.95,32.85)
    n=31
    dz=3.07;z0=7.65;high=z0+n*dz
    if not fine:
        solid(core,.19,z0,0x615f58,3,0xaca9a0,True)
        for j in range(n):
            z=z0+j*dz
            for k,(p,q) in enumerate(sides(core)):
                a,b=sides(edge)[k]
                u,v=sides(sill)[k]
                bands(p,q,z+.188,z+dz,0xa6b6b8,
                      lambda m:7 if randomizer.random()<.18 else 6,5)
                cap([p,a,b,q],z,0x4c5154,1,True)
                wall([a,b],z,z+.19,0xbcb9af,10)
                cap([p,a,b,q],z+.19,0x757673,1)
                # Turquoise corners and dark blue central banks.
                for w,x,c in [(0,.23,0x74a6a4),(.23,.77,0x516781),(.77,1,0x86afb1)]:
                    wall([lerp(u,v,w),lerp(u,v,x)],z+.19,z+1.33,c,14)
                wall([u,v],z+1.33,z+1.408,0x44454a)
        for p,q in sides(edge):
            for t in [.23,.5,.77]:
                a=lerp(p,q,t)
                box(*a,(high+z0)*.5,.22,.22,high-z0,0xece2d5,10)
        solid(edge,high,high+.52,0x64676b,10,0xafaaa1)
        strip(edge,.26,high+.52,high+1.42,0xc5b7a4,10,False,True)
        # The red and off-white service core is visible from Namba.
        for a in [-1,1]:
            box(0,16.62*a,53.35,7.82,1.3,106.32,0xa76051,2,True)
            box(0,17.31*a,53.21,4.72,.32,106.04,0xdcb3a0)
            box(0,17.56*a,53.13,2.59,.33,105.88,0x7a7e86,8)
            box(0,17.82*a,53.08,.27,.34,105.78,0xdbc6b7)
        # Double-height lobby on the street side.
        hall=rect(-11,-15,18,9)
        for p,q in sides(hall):
            room(p,q,.19,6.74,.29,.43,0x987d64,0x9badae,3.3)
            ribs(p,q,.19,6.69,2.39,0xe1ddd1,.36)
        solid(rim(hall,.66,True),6.74,7.1,0xe0d8c8,1,0x989486)
        box(0,.5,104.86,15,19,3,0xa89d94,1,True)
    else:
        for j in range(0,n):
            z=z0+j*dz
            for x in [-19.97,19.97]:
                for y in [-11.94,11.94,-4.9,4.9]:
                    box(x,y,z+.77,.124,.092,1.14,0x373e45,10,True)
        for x in [-19.21,-15,-10,-5]:
            box(x,-20,3.62,.19,.22,6.86,0xc4bbad,10,True)
    for side in [-1,1]:rooftop(12*side,4,high+.52,5,9,1.84)

def office():
    # Contrasting dark end walls with a recessed service joint. Twelve
    # rows of glass sit behind a projecting concrete brise-soleil.
    w,d=21.6,59.6
    outline=rect(0,0,w,d)
    if not fine:
        for k,(p,q) in enumerate(sides(outline)):
            if k%2==0:
                wall([p,q],.183,49.65,0x474646,1)
                a,b=lerp(p,q,.55),lerp(p,q,.57)
                solid([a,offset(a,b,.175),offset(b,a,-.175),b],.183,49.65,0x25282a,10)
                for j in range(1,6):
                    h=j*8
                    beam((*p,h),(*q,h),.06,.084,0x625e5b)
            else:
                for j in range(12):
                    z=.19+j*4.08
                    room(p,q,z,z+4.08,.68,.49,0x9fa29c,0xadc1cb,3.8)
                    a,b=offset(p,q,.47),offset(q,p,-.47)
                    beam((*a,z+3.72),(*b,z+3.72),1.14,.219,0xbabbbb)
                ribs(*[offset(p,q,.73),offset(q,p,-.73)],.2,49.65,1.972,0xc3c5c0,.16)
                wall([p,q],49.15,49.65,0xa3a49e,1)
        cap(outline,49.65,0xacaeab,8)
        strip(outline,.31,49.65,50.5,0x888a88,1,False,True)
        box(-.46,3.5,51.05,9,26,2.8,0x787970,8,True)
        # Green walls and lobby porch toward the shared court.
        for y in [-21,17.5]:
            box(-12.17,y,6.55,.46,8.41,12.75,0x677845,13,True)
        box(-13.26,-4.1,5.73,6.7,22,.48,0xc1b9ab,1)
        for y in [-13,-6,1,4.85]:box(-16.28,y,2.88,.38,.36,5.4,0x797a78,10,True)
    else:
        for side in [-1,1]:
            for j in range(30):box(11.04*side,-29.62+j*1.987,24.76,.71,.109,49,0x9da19d,10,True)
        for j in range(7):
            box(-12.47,17+j*.51,6.86,.26,.224,10.66,0x8a9a5a,13,True)
    for y in [-22,-13,22]:rooftop(4.65,y,49.65,5.61,5.24,2.03,0x888580)

def theatre():
    # A shallow barrel over the auditorium, kept in silhouette at low LOD.
    if not fine:
        pts=rect(0,0,32.7,55.2)
        solid(pts,.17,16.7,0x545a59,8,0x5a605f,True)
        prof=[(-16.89+i*2.815,17.2+2.57*sin(i*pi/12)) for i in range(13)]
        for side in [-1,1]:
            y=side*28.26
            for (a,b),(c,d) in zip(prof,prof[1:]):
                panel=[(a,y,16.23),(c,y,16.23),(c,y,d),(a,y,b)]
                face(panel[::-1] if side>0 else panel,0x393c41,10)
            box(16.87*side,0,16.39,.284,56.58,1.64,0x454748,10)
            box(16.96*side,0,17.27,.34,56.7,.14,0x898c8b)
            for z in [5.6,11.28,15.78]:
                box(16.43*side,0,z,.43,55.43,.26,0x8a8f90,10)
            for j in range(9):
                box(-14.95+j*3.73,27.9*side,10.84,3.52,.73,9.42,0x838b8c,8,True)
        for j,((a,b),(c,d)) in enumerate(zip(prof,prof[1:])):
            face([(a,-28.3,b),(c,-28.3,d),(c,28.3,d),(a,28.3,b)],0x4a5054 if j%3 else 0x484d51,10)
        box(0,28.18,5.06,31.7,2.48,.29,0x646669,10)
        room((-15.9,27.69),(15.9,27.69),.2,4.89,.18,.68,0x525757,0xe5d6c9)
        box(0,27.745,2.55,31.8,.076,4.69,0x67716f,6,True)
        for j in [-1,1]:
            box(16.58,j*11.96,6.89,.743,10.48,13.41,0x526640,13,True)
    else:
        for dy in [-1,1]:
            for j in range(15):
                box(0,dy*28.39,6.56+.624*j,32.5,.12,.075,0x9c9f9c,10,True)
            for j in range(13):
                box(dy*16.48,25.8-4.29*j,8.45,.37,.171,16.48,0x616969,10,True)
        for j in range(12):
            x,z=-16.89+j*2.815,17.2+2.57*sin(j*pi/12)
            box(x,0,z+.05,.094,56.54,.1,0x777876,10,True)

def shikitsu():
    part('Shikitsu')
    ground=[(-73,-53.6),(-18.7,-41.47),(-11.45,16),(-10.28,79),
            (-58,76.14),(-117.6,66.4),(-115,57.7),(-98,23),(-77,-35.7)]
    if not fine:
        solid(ground,.03,.18,0xb2ad9d,1,0xb2aa98,True)
        strip([(-61,73.62),(-51,58.62),(-47,38.27),(-48,16),(-54,-6)],5,.181,.203,0xc6beab,4)
        strip([(-14.68,77),(-14.89,10),(-20,-39)],4.11,.186,.201,0xada79e,1)
        strip([(-18.7,3),(-58,2),(-82.9,-7)],5.26,.181,.206,0x777b76,10)
        strip([(-108,59),(-103,50),(-92.5,29),(-82,6)],1.55,.185,.475,0x637442,9)
        plants('Shikitsu',[(-108,59),(-103,50),(-92.5,29),(-82,6)],.48,4.1,2.4,6.1)
        for x,y,w,d in [(-49.64,33.8,2.86,17.2),(-50.5,56,5,11),(-57,66,8.6,5),(-39.5,-44,9,1.6)]:
            # Integrated planter edges and ground-level crown roots.
            a=rect(x,y,w,d)
            solid(a,.18,.56,0xaea395,3,0x738247,True)
            plants('Shikitsu',[(x,y-d*.46),(x,y+d*.41)],.56,3.62,2.21,6.28)
        plants('Shikitsu',[(-14.8,72),(-14.8,14)],.20,5.9,1.89,5.62)
        plants('Shikitsu',[(-70,-40),(-73,-22),(-76,-3)],.18,4.08,2.97,7.1)
        for x,y in [(-64,70),(-55,71),(-51,51),(-49,34),(-44,19)]:
            box(x,y,.55,.55,.61,.72,0xbfb6a5,3,True)
            box(x,y,2.37,.078,.078,3.28,0x575c58,10,True)
            box(x,y,4.06,.41,.42,.25,0xffedbb,7)
    rotateSite(-29.43,41.5,0,office)
    rotateSite(-74,37,.332,theatre)
    rotateSite(-45,-25,.2967,balconyTower)
