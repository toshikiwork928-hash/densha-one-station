"""Shin-Imamiya: three platform roofs, two open railway slots.

The photograph from platform 4 shows a folded steel knee above the
edge girder, not a continuous hall over the main and Koya tracks.
Heights are relative to track.at(...,0), not to the balcony floor.
"""
def platformCover():
    # width 6.0 m, length 10.4 m; centre drain. Model both faces, the
    # rain gutter, pale flashing and the lit underside on either quality.
    for sign in [-1,1]:
        y=5.2
        def slope(x):return 5.18+.133*x
        if not fine:
            a=sign*3.0
            for m in [0,1]:
                x1,x2=1.5*m,1.5*(m+1)
                A=[(sign*x1,-y,slope(x1)),(sign*x2,-y,slope(x2)),
                   (sign*x2,y,slope(x2)),(sign*x1,y,slope(x1))]
                if sign<0:A=A[::-1]
                # The Hamadera atlas already has standing seams with
                # colour and normal mips in cell 5. Do not add subpixel
                # metal strips over it in the close-up layer.
                face(A,randomizer.choice([0x898988,0x908c81,0x8e8981]),5)
                face([(x,q,z-.13) for x,q,z in A[::-1]],0x747776,5)
            box(a,0,5.37,.13,10.4,.48,0xc8c8c0,10)
            box(sign*2.95,0,5.58,.23,10.4,.122,0xe1ded0,10)
            for x in [.91,2.12]:
                box(x*sign,0,slope(x)-.226,.13,10.4,.21,0x63686b,10)
            for q in [-5.1,0]:
                beam((0,q,4.92),(a,q,5.32),.145,.24,0x9b9d96)
            # Diffuse cassettes use the existing warm window cell at dusk.
            box(sign*1.72,0,4.76,.31,10.4,.18,0x67696b,10)
            for q in [-2.55,2.55]:
                box(sign*1.72,q,4.635,.211,4.81,.082,0xfff5d9,7)
        else:
            for q in [-4.8,-2.44,-.24,2.22,4.74]:
                box(sign*1.72,q,5.04,.067,.079,.54,0xbababa)
            for x in [2.49,2.59]:
                box(x*sign,0,5.017,.052,10.38,.055,0xaeb3b3)
            for q in [2.6,-2.6]:
                beam((sign*.1,q,4.96),(sign*2.93,q,5.33),.064,.084,0x808685)
    if not fine:
        box(0,0,5.15,.34,10.4,.159,0x696c6d,10)
        box(0,0,4.859,.27,10.4,.429,0x565e61,8)

def platformPost():
    if not fine:
        box(0,0,1.594,.32,.344,.168,0xbaafa0,3)
        box(0,0,3.087,.155,.167,2.85,0x636a71,10)
        for x in [-.088,.088]:box(x,0,3.103,.044,.221,2.864,0x828789,10)
        box(0,0,4.578,.335,.46,.152,0x454f58,10)
        for d in [-1,1]:
            beam((0,d*.05,3.96),(0,d*1.16,4.65),.112,.131,0x8a8d88)
    else:
        box(0,0,1.718,.278,.31,.082,0x898475,10)
        for i in [-1,1]:
            for j in [-1,1]:
                box(i*.119,j*.133,1.773,.028,.028,.048,0x666969)
            box(i*.118,0,3.61,.016,.202,.233,0xe7e3cd,0)

def stationKnee():
    # Pair over the two tracks. The inner edge leaves the existing
    # staggered contact and messenger wires, and portal beams, clear.
    g=3.858
    # House both flange lips (±.2415 m) inside the end fittings. The
    # earlier .39 m block left the lips exposed across its outer face.
    fitting=.56
    for d in [-1,1]:
        a,b=(d*g,0,6.91),(0,0,8.68)
        if not fine:
            box(d*g,0,6.27,.205,.255,1.399,0xc0c0b7,10)
            box(d*g,0,5.885,.487,.366,.389,0xbfc0b3,10)
            beam(a,b,.193,.356,0xbdbfb5)
            for y in [-.204,.204]:
                beam((a[0],y,a[2]),(0,y,b[2]),.075,.08,0x98988e)
            box(d*g,0,6.99,.38,fitting,.38,0xc6c6bd,10)
            box(d*1.58,0,8.76,.119,.14,1.644,0x93998f,10)
        else:
            for k in range(1,4):
                p=lerp(a,b,k/4)
                box(*p,.121,.416,.171,0x98a098)
            for h in [6.08,6.42]:box(d*g,0,h,.275,.293,.083,0x878b83,10)
    if not fine:
        box(0,0,8.68,.38,fitting,.36,0x969c9c)
        box(0,0,9.61,3.36,.147,.142,0x9fa59e)

def platformBack():
    # Solid lower return and translucent band, open up to the eaves.
    if not fine:
        box(0,0,3.01,.124,10.4,.402,0xb9b4a8,3)
        for j in range(4):
            y=-3.9+j*2.6
            box(0,y,3.759,.096,2.592,1.11,0xaec7d0,14)
            box(0,y-1.29,3.696,.152,.071,1.22,0x6f7779,10)
        box(0,0,4.37,.151,10.397,.138,0xc8b899,10)
        for y in [-5.097,0]:
            box(0,y,4.87,.142,.105,1.071,0x7d8688,10)
    else:
        for y in [-3.52,-2.22,2.68,3.98]:
            box(0,y,3.746,.112,.036,1.072,0x747c7f)

def shin():
    for name,make in [('Cover',platformCover),('Post',platformPost),
                      ('Knee',stationKnee),('Glazing',platformBack),
                      ('Fascia',fascia),('Arm',cantilever)]:
        part(name);make()

def fascia():
    if not fine:
        for side in [-1,1]:
            beam((0,-.036,5.03),(side*3,-.036,5.44),.174,.39,0xb8b5a8)
            beam((0,-.128,5.15),(side*3,-.128,5.56),.052,.066,0xe2dfcf)
            for j in [0.76,1.88,2.65]:
                box(side*j,-.14,5+.133*j,.107,.018,.153,0x605e58)
        box(0,-.089,4.95,.42,.21,.55,0x8c8c87,10)

def cantilever():
    if not fine:
        box(2.03,0,4.673,4.39,.195,.139,0xa2a39f,10)
        beam((0,0,3.97),(2.04,0,4.602),.123,.22,0x8d918e)
        box(.013,0,5.005,.194,.19,.639,0x98a0a4)
    else:
        for j in [1.06,3.39]:
            box(j,0,4.934,.083,.11,.409,0x8f9291)

def ebisuShelter():
    # Separate 10.8 m sections of the cream gabled shelter. The paired
    # columns have rolled arches overhead and shorter knees out to the eaves.
    part('Gable')
    for d in [-1,1]:
        x=d*2.607
        if not fine:
            deck=[(0,-5.4,4.91),(x,-5.4,4.47),(x,5.4,4.47),(0,5.4,4.91)]
            if d<0:deck.reverse()
            face(deck,0xacada6,5)
            face([(u,v,z-.126) for u,v,z in deck[::-1]],0xe1d9c4,5)
            box(x,0,4.36,.14,10.8,.256,0xd4c9b3,10)
            box(x,0,4.208,.171,10.8,.074,0x8c8071,10)
            for t in [.63,1.33,2.35]:
                box(d*t,0,4.704-.158*t,.11,10.8,.17,0xb8ad99,10)
            box(d*1.835,0,4.264,.207,10.8,.134,0xafa48e)
            for y in [-3.57,0,3.57]:
                box(d*1.835,y,4.165,.143,2.94,.07,0xfff7da,7)
        else:
            for i in range(-4,5):
                y=i*1.2
                beam((0,y,4.791),(x,y,4.35),.057,.097,0xd9d1bb)
                beam((0,y,4.938),(x,y,4.498),.031,.061,0xbdbeb0)
            for y in [-4.88,-1.81,1.81,4.88]:
                box(d*1.833,y,4.337,.039,.041,.256,0x957f66)
            box(d*2.463,0,4.273,.06,10.8,.08,0x958c7e,10)
    if not fine:
        box(0,0,4.92,.206,10.8,.086,0x797674,10)
        box(0,0,4.618,.204,10.8,.344,0xcdbfa7,10)
    part('Arch')
    for d in [-1,1]:
        x=d*1.315
        if not fine:
            box(x,0,1.674,.288,.308,.328,0x967158,3,True)
            box(x,0,2.061,.19,.2,.47,0x71544a,10,True)
            box(x,0,3.212,.121,.128,1.864,0xdfd0b7,10,True)
            for sign in [-1,1]:box(x+.074*sign,0,3.289,.038,.208,2.116,0xd6c6ab,10)
            box(x,0,3.575,.208,.246,.116,0xb3a588,10)
            for k in [-1,1]:
                extent=1.313 if k<0 else 1.288
                curve=[(x+d*k*extent*(1-cos(j*pi/16)),0,3.54+(.824 if k<0 else .607)*sin(j*pi/16)) for j in range(9)]
                for p,q in zip(curve,curve[1:]):beam(p,q,.133,.116,0xcfc3ac)
            beam((0,0,4.488),(x,0,4.488),.175,.168,0xd4c6ad)
            beam((x,0,4.488),(2.581*d,0,4.233),.152,.193,0xd3c4ab)
            for k in [-1,1]:beam((x,k*.018,3.736),(x,k*.977,4.443),.143,.092,0xc8bba2)
        else:
            for k in [-1,1]:
                box(x,k*.111,3.778,.153,.036,.482,0xb9ae94,10)
                for j in range(4):
                    box(x+.025*d,k*.135,3.622+j*.101,.062,.028,.061,0x786852,10)
                for j in range(5):
                    box(x+.097*d*k,0,2.54+j*.181,.029,.048,.055,0xa49475,10)
    if not fine:box(0,0,4.346,.369,.23,.274,0xa6967e)
