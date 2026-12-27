"""Narrow fronts and an eight-storey red roof north-west of Shin-Imamiya.
Coordinates in the straight at s=8600. See docs/namba/decisions.md K4.
"""

def lineSideRow():
    # Fronts are turned to face the local road. Rear façades share a
    # service alley with the two existing tall office blocks.
    part('Honmachi')
    def frontage(pts,levels,top,colour,roof,workshop=False):
        if not fine:
            assert outline(pts)>0
            cap(pts,top,roof,11)
            strip(pts,.139,top-.12,top+.379,colour,10,loop=True)
        for k,(a,b) in enumerate(sides(pts)):
            front=b[1]-a[1]>1
            if not fine:
                if front and workshop:
                    wall([a,b],.13,3.174,0x908c84,8)
                    ribs(a,b,.134,3.42,4.15,0x656962,.152)
                    wall([a,b],3.174,3.51,colour,10)
                else:
                    room(a,b,.126,3.51,.35 if front else .731,.516,colour,0xacbabe,2.79)
                for j in range(1,levels):
                    z=3.51+(j-1)*(top-3.51)/(levels-1)
                    h=z+(top-3.51)/(levels-1)
                    room(a,b,z,h,.92,.384,colour,0x9bacb7,2.84)
                    if front:
                        u,v=rim([a,b],.252)
                        beam((*u,z-.04),(*v,z-.04),.62,.172,0xcac2b1)
            if front:
                if not fine:
                    u,v=rim([a,b],.47)
                    beam((*u,3.056),(*v,3.056),1.182,.194,0xc8b496 if workshop else 0x7f6558,1)
                else:
                    for w in [.171,.761]:
                        x,y=offset(lerp(a,b,w),b,.19)
                        box(x,y,1.59,.245,.231,2.919,0xacaa9b,10,True)
                    for i in range(levels-1):
                        u,v=rim([a,b],.467)
                        z=4.279+i*(top-3.51)/(levels-1)
                        beam((*u,z),(*v,z),.078,.079,0x777a73)
                    x,y=lerp(a,b,.931)
                    box(x+.111,y,top*.49,.127,.133,top*.978,0x908f85)
    # The chamfer is visible both from the viaduct and down the side street.
    corner=[(-35.33,-44.57),(-27.96,-44.21),(-25.935,-42.45),
            (-25.88,-36.87),(-35.93,-37.58)]
    frontage(corner,3,9.96,0xd6c49f,0x966251)
    if not fine:
        slope=rim(corner,.316,True)
        top=rect(-30.702,-40.96,6.137,3.77,.068)
        # Fold the eastern corner into a hip instead of stretching a quad.
        for k,(a,b) in enumerate(sides(slope)):
            p,q=[(0,1),(1,1),(1,2),(2,3),(3,0)][k]
            pts=[(*a,10.427),(*b,10.427),(*top[q],11.518)]
            if p!=q:pts.append((*top[p],11.518))
            face(pts,0x965943,4)
        cap(top,11.518,0x985e4a,4)
        strip(slope,.124,10.05,10.432,0x6f5345,10,loop=True)
    frontage([(-35.739,-36.84),(-25.85,-36.13),(-25.33,-32.509),(-35.868,-33.24)],
             2,7.47,0xb7b1a8,0x747882,True)
    frontage([(-36.899,-26.42),(-24.95,-25.54),(-24.66,-14.669),(-37.054,-15.49)],
             4,14.94,0x9d886d,0xb9b4aa)
    rooftop(-32.72,-23.47,14.94,4.18,3.24,1.438)
    if not fine:
        box(-27.27,-18.05,15.547,1.75,3.23,1.21,0x9b9c8d,8,True)
        for i in range(4):
            y=-25.48+2.3*i
            box(-24.532,y,9.19,.492,.212,11.71,0xb7a897,3,True)
    frontage([(-32.64,-14.66),(-24.62,-13.93),(-24.48,-8.18),(-32.74,-8.83)],
             3,10.082,0xaaa397,0x676e73)
    frontage([(-32.914,-8.177),(-24.209,-7.58),(-23.31,.568),(-33.381,-.551)],
             3,11.342,0xa28a7c,0x9d9e96,True)
    rooftop(-28.52,-4.44,11.342,3.147,3.732,1.273)
    # Neighbours on the other side of the cross street.
    frontage([(-30.916,11.628),(-25.274,12.449),(-25.941,20.134),(-31.428,19.843)],
             3,10.238,0xc2b4a4,0xd2d0c8,True)
    frontage([(-33.188,27.218),(-22.829,29.304),(-24.208,34.692),(-34.281,32.49)],
             3,8.581,0xd8c3a5,0x82776a)
    if not fine:
        # Forecourt and cut corners. Keep concrete outside the actual
        # roadway and leave a gap at each intersecting road.
        for polygon in [
          [(-36.67,-46.032),(-24.15,-45.989),(-22.156,-43.46),(-19.96,1.976),
           (-21.97,3.651),(-37.731,2.044)],
          [(-48.61,9.14),(-21.145,11.14),(-19.056,13.465),(-17.913,35.31),
           (-37.686,33.831),(-49.022,31.48)]]:
            solid(polygon,.02,.133,0x949186,10,0xafa89c,True)
        for y0,y1 in [(-43.46,-33.01),(-27.36,-7.92),(-4.85,1.75),(14.02,21.92),(25.02,35.11)]:
            edge=[(-19.949+.05*y,y) for y in [y0,y1]]
            strip(edge,.185,.12,.224,0xc8c1b2,10)
            strip(rim(edge,-1.24),2.217,.12,.154,0xbeb8a9,11)
        for j,(x,y) in enumerate([(-23.839,-38.4),(-21.97,-13.33),(-21.447,-8.92),
                     (-21.163,16),(-20.967,18.86),(-20.119,32.64)]):
            box(x,y,.209,1.428,1.757,.153,0x645740,9,True)
            foliage('Honmachi',x,y,.2855,3.874 if j in [0,1,3] else 2.16,1.047)
    else:
        for x,y in [(-22.916,-30.03),(-21.923,-1.634),(-20.56,22.1)]:
            for t in [-.709,.709]:
                box(x,y+t,.617,.14,.148,.943,0x7b7b71,10,True)
                box(x,y+t,.969,.153,.155,.168,0xe3d499)

def redApartment():
    # Eight levels. Tile-clad service core and projecting galleries;
    # the oxide-coloured roof turns down to the southern corner.
    part('RedRoof')
    core=[(-48.434,29.742),(-46.182,13.278),(-44.587,11.759),
          (-34.987,13.267),(-37.243,28.257),(-40.015,27.82),(-40.774,31.08)]
    terraceWing(core,26.241,[(1,4,1.066,False)],7,3.728,0xae765a,0x9b9994)
    capOutline=[(-48.392,29.81),(-46.114,13.299),(-44.598,11.789),(-34.93,13.174),
                (-35.76,19.11),(-39.894,18.539),(-41.476,30.858)]
    if not fine:
        solid(capOutline,26.23,27.11,0xb66c59,1,0xb65345)
        strip(capOutline,.121,27.055,27.246,0x8d4b40,10,loop=True)
        for j in range(9):
            x=-45.652+j*.577
            y=13.457+j*.085
            beam((x,y,27.137),(x-2.295,y+16.041,27.137),.04,.063,0xa4493d,10)
        shed=rect(-43.68,23.91,3.5,4.18,.142)
        solid(shed,27.1,29.149,0x9f725f,1,0xa64b3c,True)
        for j in range(2):
            box(-36.784-.45*j,21.162+2.86*j,26.852,1.066,1.887,1.22,0x817e75,8,True)
        # The recessed entrance is separate from the balcony above it.
        beam((-46.885,10.901,3.415),(-42.853,11.48,3.415),1.601,.194,0x854e38,2)
    else:
        for j in range(6):
            x=-43.72+j*.72
            beam((x,15.28,27.149),(x-.219,16.815,27.149),.044,.077,0x893e32)
        for i in range(7):
            z=4.902+i*(26.241-3.728)/7
            for k in [1,2,3]:
                a,b=rim([core[k],core[k+1]],1.073)
                beam((*a,z),(*b,z),.106,.096,0x674538,10)
        for x in [-46.45,-43.2]:
            box(x,11.25+.14*(x+46.45),1.731,.341,.284,3.281,0x9a654d,2,True)
