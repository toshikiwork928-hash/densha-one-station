"""Shin-Imamiya lower line and connection.

Track coordinates in the west-gate part are local to the lower crossing.
x goes east and y faces the north side of the JR deck. In the Nankai
building use the main line instead (centre s=8501). Units are metres.
"""

def lowerShelter(red):
    # Thin pitched panels on a riveted Y column. One ten-metre bay.
    part('Russet' if red else 'Pearl')
    for d in [-1,1]:
        if not fine:
            pts=[(-5,0,11.31),(5,0,11.31),(5,2.554*d,11.69),(-5,2.554*d,11.69)]
            if d<0:pts=pts[::-1]
            face(pts,0xce886f if red else 0xedece4,5)
            face([(x,y,z-.128) for x,y,z in pts[::-1]],0xb9b2a7,1)
            box(0,2.533*d,11.556,10,.103,.293,0xe9dfc7,10)
            box(0,1.63*d,11.16,10,.19,.361,0x6b7275,10)
            beam((0,0,10.62),(0,d*2.51,11.37),.17,.16,0x929795)
            beam((0,.075*d,9.87),(0,d*1.43,11.04),.116,.146,0x71787a)
        else:
            for y in [.7,1.4,2.1]:
                box(0,y*d,11.34+.148*y,9.99,.046,.056,0xe8bba0 if red else 0xbfbab3)
            for x in [-4.91,-2.52,2.52]:
                beam((x,0,11.18),(x,d*2.51,11.55),.084,.094,0xc7c4bc)
    if not fine:
        box(0,0,11.24,10,.31,.2,0x798287,10)
        box(0,0,9.593,.236,.254,3.246,0x798080,10,True)
        box(0,0,8.119,.452,.49,.3,0x8d8e89,0,True)
        box(0,0,10.912,.38,.5,.32,0x5f605d,10)

def gateStairs(y):
    # West end of each island. Clear of all four tracks and the power
    # lines. Enclosed stair hood slopes to meet the first roof bay.
    x=49
    if not fine:
        box(54.5,y,7.435,11,4.48,1.07,0xa9a395,1)
        beam((x,y,13.49),(60,y,7.77),4.08,.41,0x9c9d93)
        for d in [-1,1]:
            v=y+2.04*d
            face([(49,v,13.56),(60,v,7.89),(60,v,11.3),(49,v,16.97)][::-d],0xd7d4cd,1)
            beam((49,v,13.56),(60,v,7.89),.19,.38,0x949788)
            beam((49,v,16.97),(60,v,11.3),.22,.27,0xe0e1d8)
            bands((60,y+d*2.35),(70,y+d*2.35),11.06,11.44,0xd8d6c8,10)
            box(69,y+d*2.18,9.56,.138,.144,3.18,0x999c96)
        beam((49,y,17.01),(60,y,11.34),4.43,.235,0xcb8266,5)
        box(65,y,11.3,10,4.69,.29,0xcc836b,5)
    else:
        for i in range(33):
            box(49+(i+.5)/3,y,13.66-(i+1)*5.69/33-.088,.332,3.91,.176,0xbab7ad)
        for d in [-1,1]:
            for x in [50,52.3,54.6,56.9,59.2]:
                box(x,y+d*2.066,15.22-.516*(x-49),.081,.076,3.34,0x94968d)
            beam((48.95,y+d*1.85,14.61),(60.28,y+d*1.85,8.86),.064,.059,0xe1d8c6)

def returnPassage():
    # Keep a clear longitudinal opening at l=25.5 (Nankai back wall).
    # The landing turns *south* before it descends, outside that wall.
    a,b=26.76,31
    if not fine:
        box((a+b)/2,-11.17,13.46,b-a,5.76,.4,0x9c9c8c)
        box((a+b)/2,-11.17,17.1,b-a,6.26,.4,0x7e807c,5)
        room((31,-8.28),(a,-8.28),13.66,16.9)
        room((a,-8.28),(a,-14.06),13.66,16.9,.85,.65,0xc9c2b0)
        # A fully enclosed stair with glass at the intermediate landing.
        for x,d in [(a,-1),(b,1)]:
            p,q=(x,-14.06),(x,-22.3)
            for z,h,c,i in [(13.34,14.73,0xbcb8a9,1),(14.73,15.94,0x808e8c,6),(15.94,16.97,0xe2dec8,1)]:
                face([(*p,z),(*q,z-4.3),(*q,h-4.3),(*p,h)][::-d],c,i)
            beam((*p,13.42),(*q,9.12),.25,.43,0x535f5c)
        for h,c in [(13.46,0x8c8e81),(17.03,0x858879)]:
            beam(((a+b)/2,-14.03,h),((a+b)/2,-22.4,h-4.3),4.37,.351,c,5)
        box((a+b)/2,-24.61,9.12,b-a,4.68,.4,0xa8a99e)
        box(28,-24.61,12.77,6.37,4.92,.32,0x70746f,5)
        # The low end meets the Nankai building around s=8504.
        box(25.01,-24.61,9.12,3.5,4.71,.4,0xada99a)
        room((b,-26.96),(b,-22.28),9.32,12.61,.82,.4)
        room((24,-26.96),(b,-26.96),9.32,12.61)
        room((a,-22.28),(24,-22.28),9.32,12.61)
        box(25.32,-24.61,4.52,.89,1.2,9.09,0xb5af9d,1,True)
    else:
        for x in [a-.03,b+.03]:
            for j in range(6):
                box(x,-14.26-1.53*j,15.01-.795*j,.107,.117,3.56,0x757d70)
        for j in range(25):
            box(28.88,-14.2-.331*j,13.66-.173*(j+.5),4.12,.33,.176,0xbcb5a5)

def westEntry():
    # West entrance is tucked under the platforms. The old 26-m booth
    # would have extended through the lower railway and the stair hood.
    ink=0x486562
    if not fine:
        p=[(-13.28,-5.1),(-7.56,-5.1),(-7.56,9.34),(-13.28,9.34)]
        cap(p,12.94,0xa0a198,5)
        for i in [0,2,3]:
            a,b=sides(p)[i]
            room(a,b,-.14,4.1,.42,.59,0xbcbdb3,0x909797,2.49,False)
            wall([a,b],4.1,5.94,0xc8c9c5,1)
            for z in [5.94,9.76]:
                room(a,b,z,min(12.94,z+3.71),.49,1.09,0xc8cdcb,0xa2b4b1,2.62,False)
            wall([a,b],9.65,9.76,0x969e9b,10)
            beam((*a,-.06),(*a,12.94),.53,.43,0xcccbc1,1)
        # recessed entrance, central mullions, bright fascia
        box(-13.36,4.97,1.86,.24,10.24,3.66,0x485758,14,True)
        for k in [0,2.5,5,7.5,10]:
            box(-13.52,k,1.86,.22,.14,3.69,0x777e7e,10,True)
        box(-13.424,4.98,4.72,.494,10.19,1.79,0xe5e7e0,10)
        box(-13.698,4.98,3.96,.085,10.18,.142,0xc84231)
        box(-14.48,4.98,3.74,2.61,11.14,.21,0x90928b,10)
        box(-10.19,4.28,.043,13.94,19.69,.136,0xb2ad9f,11,True)
        # The highway crossing rests on dark green riveted plate girders.
        for x,d in [(-7.49,-1),(25.89,1)]:
            box(x,-33,13.63,.24,41.75,1.64,ink,10)
            for h in [12.81,14.45]:
                box(x,-33,h,.46,41.77,.119,0x5c716c,10)
            for j in range(16):
                y=-12.46-j*2.73
                box(x+.158*d,y,13.62,.156,.12,1.51,ink)
            for y in [-53,-12.71,-7.3]:
                box(x,y,6.37,.72,.81,12.84,ink,10,True)
                box(x,y,.76,1.12,1.2,1.52,0x95948f,3,True)
            for z in [2,7.65]:
                for k in [0,1]:
                    beam((x,-12.69,z+5.32*k),(x,-7.36,z+5.32*(1-k)),.25,.28,0x586d65,10)
    else:
        for x,d in [(-7.49,-1),(25.89,1)]:
            for k in range(21):
                y=-12.41-2.02*k
                beam((x+.16*d,y,14.45),(x+.62*d,y,14.93),.089,.114,0x3e5551)
                box(x+.38*d,y,14.9,.67,.128,.11,0x5b6867)
            box(x+.38*d,-32.61,14.53,.106,40.41,.106,0xbabdb5)
            for y in [-12.78,-7.3]:
                box(x+.57*d,y,6.5,.21,.22,12.94,0x5c706d)
                for h in [2.03,5.81,9.58,12.27]:box(x+.49*d,y,h,.48,.28,.119,0x84918d,10)
        for j in range(10):
            box(-13.337,-4.18+1.81*j,9.63,.093,.112,7.5,0xb1b3ae,10)
        for j in [1,4,7,9]:
            box(-14.4,j,3.589,1.83,.18,.074,0xf6f3d7,7)

def westConnection():
    part('WestGate')
    if not fine:
        # Third floor over the JR wires. The centre post lines land in
        # the median and in the two islands, never on the rails.
        box(40,0,13.434,18,28.2,.452,0x96958e,3)
        box(40,0,17.1,18.6,28.83,.41,0x70736d,5)
        for x in [32.3,40,47.7]:
            for y in [-6.85,0,6.85]:
                box(x,y,10.054,.65,.64,6.314,0x92928b,0,True)
            box(x,0,13.05,.78,27.7,.32,0x515b52,10)
        for d in [-1,1]:
            y=d*14.1
            p,q=(31,y),(49,y)
            room(*( (q,p) if d>0 else (p,q)),13.65,16.9,.96,.43,0xc6c5bb)
            box(40,y,16.57,18.23,.31,.28,0xad6549)
            box(40,y,13.49,18.1,.4,.49,0x69786e,10)
        for a,b in [(-14.1,-8.99),(-4.71,4.71),(8.99,14.1)]:
            room((49,a),(49,b),13.64,16.896,.8,.64,0xb2a699)
        room((31,14.1),(31,-8.3),13.65,16.896,.97,.36,0xbebab0)
        # The connecting floor stays above the eastern side road. Its
        # southern leg turns west into the Nankai building.
        for y in [2,-2]:
            rooftop(42,y,17.305,3.03,2.88,1.35)
    else:
        for d in [-1,1]:
            for i in range(9):
                box(32+2*i,d*14.16,15.48,.074,.123,2.88,0x6d7279)
            for x in [31.4,48.4]:
                box(x,d*14.35,15.04,.151,.173,3.951,0xb8b7ab)
        for y in range(-13,14,2):box(40,y,17.32,18.56,.061,.065,0x93948b,10)
    returnPassage()
    for d in [-1,1]:gateStairs(d*6.85)

def nankaiFrontage():
    part('Concourse')
    westEntry()
    # Mezzanine and ticket hall beneath the platforms. Low frontage and
    # recessed bays towards the divided road on the south side.
    ring=[(-7.52,-12.85),(24.79,-12.85),(25.9,-12.21),(25.9,9.24),(-7.52,9.24)]
    if not fine:
        # The actual four columns and the cap beam pass through this
        # bay. The low ceiling terminates on both sides of that beam.
        cap([ring[0],ring[1],ring[2],(25.9,-12.08),(-7.52,-12.08)],12.79,0x978e80,1)
        cap([(-7.52,-9.92),(25.9,-9.92),ring[3],ring[4]],12.79,0x978e80,1)
        for i,(p,q) in enumerate(sides(ring)):
            room(p,q,.19,4.46,.49,.84,0xc8bca3,0xc6cdd4,2.58)
            bands(p,q,4.46,7.22,0xc2bfae,1)
            room(p,q,7.22,10.86,1.15,.83,0xb8b3a3,0xb5c3c3,3.91)
            bands(p,q,10.86,12.94,0xaeafa8,1)
            w=2.18 if i in [0,4] else 1.19
            strip([offset(p,q,w*.42),offset(q,p,-w*.42)],w,3.81,4.08,0xb4bab9,10,True)
        box(9,-.21,.096,33.26,27.74,.192,0x98958b,11,True)
        box(7.7,-13.064,5.4,27,.39,.74,0x405b67,10)
        box(7.7,-13.218,5.19,27,.24,.159,0xde843d,15)
        for x in [-5.9,-1.28,3.34,7.96,12.58,17.20,21.82]:
            box(x,-13.06,2.12,.63,.85,3.863,0x8d8377,3,True)
        for x in [-3.74,1.05,14.87,19.51]:
            box(x,-12.906,1.87,3.63,.18,3.41,0xb9b4a6,8,True)
    else:
        for i,(p,q) in enumerate(sides(ring)):
            n=math.ceil(length(p,q)/3.2)
            a,b=offset(p,q,.075),offset(q,p,-.075)
            for j in range(n):
                v=lerp(a,b,j/n)
                box(*v,6.74,.26,.26,12.27,0xd5d0bc,10)
            strip([a,b],.31,7.1,7.37,0x8b887c,10,True)
            strip([a,b],.32,10.72,10.92,0xc6c6ba,10,True)
        for x in [4.95,7.9,10.85]:
            box(x,-13.88,3.755,2.57,.529,.125,0xffedc2,7)
        for x in [-4.4,1.9,15.6,20.4]:
            box(x,-14.01,1.74,1.03,.426,1.71,0x40566d,14)
            box(x,-14.26,1.93,.92,.07,1.18,0xe4c689,7)

def interchange():
    lowerShelter(False);lowerShelter(True)
    westConnection();nankaiFrontage()
