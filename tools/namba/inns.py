"""The north side of the cross street, immediately east of the railway.

Metric datum +8450. Keep one sloping front throughout the block. In
particular the recessed loggias face the street, not the railway. OSM
gives the centres of this row but leaves houses between it and the road.
"""
def innPavement():
    # Street setback, covered passage, and the small white wing under JR.
    if not fine:
        flags=[(26.76,33.51),(34.04,33.17),(97,29.37),(97,55.53),(35.11,59.43),
               (35.11,53.16),(26.76,53.16)]
        solid(flags,0,.177,0xa7a8a0,3,0xb3afa2,True)
        # Approximate the public pavement and slot drains with masonry.
        for i in range(12):
            x=36.1+5.37*i;y=32.59-.0598*(x-44)
            cap(rect(x,y,1.16,.32,-.06),.192,0x707876,8)
        for x in [33.15,49.41,63.44,76.84,81.48,93.06]:
            y=33.77-.0598*(x-44)
            solid(rect(x,y,1.69,1.31,-.06),.177,.27,0x8f897b,3,0x756e5b,True)
            foliage('Inns',x,y,.27,4.37+.82*sin(x*32),1.61)
        # A crosswalk to the station leads straight into the sheltered
        # entrance. Leave its tactile return empty of stands and planting.
        strip([(40.13,36.89),(40.01,35.56),(38.63,34.42),(38.52,33.03)],.29,.178,.196,0xdbb959,11)
        strip([(26.81,35.77),(33.62,35.77),(38.81,35.34),(94.52,31.98)],.29,.179,.191,0xc6a757,11)
    # Keep the west jamb clear of the girder upright and the far edge
    # short of the glazed return at the bottom of the connecting stairs.
    wing=rect(31.1,44.35,6.4,11.75,-.0598)
    if not fine:
        for k,(p,q) in enumerate(sides(wing)):
            for n in range(3):
                z=[.176,4.92,8.84][n]
                room(p,q,z,[4.92,8.84,12.62][n],.31 if not n else 1.09,
                     1.44 if not n else 1.21,0xe2e0d7,0x839598,3.1,False)
            beam((*p,.18),(*p,12.71),.375,.36,0xc2c4bd)
        cap(wing,12.62,0x828587,1)
        strip(wing,.21,12.62,12.94,0xdddcd5,1,loop=True)
        box(31.04,37.53,3.715,5.47,2.38,.34,0x63676b,10)
        box(31.04,36.363,3.73,5.54,.063,.15,0x957162,10)
    else:
        for i in range(5):
            box(29.51+i*.73,37.46,3.53,.45,1.55,.1,0xe9deca,7)
        for a,b in [(27.71,31.79),(43.86,46.47),(50.85,60.39),(64.92,75.41),(82.77,91.32)]:
            # Low pedestrian rail with vertical posts. Avoid the tactile
            # approach and both entrances.
            def pt(x,z):return x,32.96-.06*(x-44),z
            for z in [.38,1.11]:beam(pt(a,z),pt(b,z),.068,.071,0xb2b4b0)
            n=math.ceil((b-a)/.78)
            for i in range(n+1):
                x=a+(b-a)*i/n
                beam(pt(x,.162),pt(x,1.14),.066,.069,0x737773)
    rooftop(30.47,47.37,12.62,3.09,4.34,1.14)

def innBody(a,b,front,back,n,h,plaster,roof):
    pts=rect((a+b)/2,(front+back)/2,b-a,back-front)
    # The street facade is built independently in each case.
    if not fine:
        for i,(p,q) in enumerate(sides(pts)):
            if i==0:continue
            if i==2:
                wall([p,q],.177,4.1,plaster,2)
                high=(h-4.1)/n
                for j in range(n):
                    z=4.1+j*high
                    room(p,q,z,z+high,1.13,.73,plaster,0x7a8389,3.21)
            else:
                wall([p,q],.176,h,plaster,0)
                for x in [.066,.87]:
                    u,v=lerp(p,q,x),lerp(p,q,x+.062)
                    for j in range(n):
                        z=4.1+(h-4.1)*j/n
                        u1,v1=offset(u,v,.026),offset(v,u,-.026)
                        wall([u1,v1],z+.75,z+2.32,0x6b7271,7 if randomizer.random()<.22 else 6)
            beam((*p,.176),(*p,h),.23,.24,roof,3)
        cap(pts,h,0x92918a,3)
        strip(pts,.235,h,h+.47,roof,10,loop=True)
        # Shop door, dark fascia, and separate awning above the glass.
        room((a,front),(b,front),.177,4.1,.2,.91,0x625c57,0x9b9693,2.62)
        box((a+b)/2,front-.64,3.42,b-a+.086,1.413,.183,0x42474b,10)
        for side in [a+.155,b-.155]:
            box(side,front-.68,2.11,.345,.387,3.87,roof,3,True)
    else:
        for j in range(math.floor((b-a)/1.47)):
            box(a+j*1.47+.32,front,1.79,.121,.151,3.21,0x303237)
        for j in range(max(1,round((b-a)/4.18))):
            box(a+1.5+j*4.18,front-.61,3.285,1.62,.41,.102,0xe9e6da,7)

def sunFront():
    a,b=-8.49,8.49
    pale,plaster,iron=0xadaba4,0x80817e,0x575751
    innBody(a,b,1.47,19.47,9,31.4,plaster,pale)
    if not fine:
        # Nine rows of four dark punched windows, aligned with the
        # white band above each bay. The little balconies on both flanks
        # are recessed behind the projected centre.
        cap(rect(0,.735,8.29,1.47),4.1,plaster,10,True)
        for d in [-1,1]:
            face([(d*4.143,0,4.1),(d*4.143,1.47,4.1),(d*4.143,1.47,31.45),(d*4.143,0,31.45)][::d],plaster,0)
            box(d*8.35,.51,18.48,.275,1.98,29.19,0x888984,0)
            box(d*6.23,-.313,32.88,4.42,.23,.25,pale,10)
        box(0,-.328,3.796,8.44,.39,.604,0x343339,10)
    for j in range(9):
        z=4.1+3.03*j
        if not fine:
            p,q=(-4.143,0),(4.143,0)
            for lo,hi,paint in [(0,.66,plaster),(.66,1.16,pale),(2.48,3.03,plaster)]:
                wall([p,q],z+lo,z+hi,paint,3)
            for k in range(4):
                i,u,v,w=[lerp(p,q,(k+t)*.25)for t in [0,.271,.735,1]]
                for s,t,col,cell in [(i,u,plaster,3),(u,v,0x596573,7 if randomizer.random()<.24 else 6),(v,w,plaster,3)]:
                    wall([s,t],z+1.16,z+2.48,col,cell)
            for d in [-1,1]:
                x=6.26*d
                box(x,1.48,z+1.51,4.29,.12,3.02,0x424347,8)
                box(x,1.361,z+1.038,2.93,.15,2.07,0x777f81,7 if j%3==d+1 else 6)
                # Slightly chamfered slab below the stair recess.
                rail=[(d*u,v) for u,v in [(4.11,0),(4.54,-.303),(7.92,-.303),(8.38,.124),(8.38,1.48)]]
                solid(rail+[(d*4.143,1.48)],z,z+.133,iron,10)
                strip(rail,.126,z+.133,z+.914,plaster,0)
                strip(rail,.102,z+.922,z+1.013,pale,10)
        else:
            for d in [-1,1]:
                for k in range(4):
                    box(d*(4.62+k*1.061),-.33,z+1.05,.048,.055,.3,0x797c7b)
                for k in range(2):
                    box(d*(1.036+k*2.07),-.045,z+1.826,.043,.065,1.34,0x383e40)
    if not fine:
        box(0,.51,31.831,8.6,1.78,1.35,0xa6a79e,3)
        box(0,-.43,31.87,8.51,.12,1.11,0x686966,10)
        box(-4.4,4.73,33.18,5.17,5.53,3.56,0xababac,1,True)
        # Circular sunrise above the roof service tower.
        for k in range(12):
            a1,a2=k*pi/12,(k+1)*pi/12
            face([(-4.4,1.921,34.96),(-4.4+1.24*cos(a1),1.921,34.96+1.21*sin(a1)),
                  (-4.4+1.24*cos(a2),1.921,34.96+1.21*sin(a2))],0xcfa04b,7)
    rooftop(4.61,9.35,31.4,5.23,7.15,1.32)
    rooftop(-4.96,14.77,31.4,3.14,5.67,1.47)

def secondInn():
    # Pale steel galleries and a nearly black stair core.
    a,b=9.04,25.63
    paint,trim=0xb4b1a5,0xd7d1c2
    innBody(a,b,.83,19.92,9,30.32,paint,trim)
    innBody(b+.34,33.05,1.26,18.8,9,30.63,0x414549,0x5f5e5e)
    for i in range(9):
        z=4.1+2.913*i
        if not fine:
            room((a,.83),(b,.83),z,z+2.913,.802,.87,paint,0xb2b0aa,2.21)
            box(17.33,.236,z+.081,b-a,1.54,.16,0xa39f96,10)
            box(17.33,-.412,z+.492,b-a,.168,.604,trim,3)
            box(17.33,-.46,z+1.103,b-a,.104,.071,0x868785,10)
            box(29.51,1.285,z+1.462,7.01,.092,2.916,0x35373a,8)
            box(29.58,.46,z+.133,4.36,1.84,.265,0x626870,10)
            box(29.58,-.356,z+.596,4.36,.144,.867,0x74777b,1)
            for x in [27.46,31.67]:
                box(x,.46,z+.6,.142,1.74,.887,0x737778,1)
        else:
            for j in range(12):
                box(9.29+1.467*j,-.477,z+.904,.053,.074,.42,0x807a69)
            for t in [0,1]:
                box(a+.129+(b-a-.25)*t,-.576,z+1.411,.089,.106,2.86,0x64655f)
    if not fine:
        for x in [9.45,14.57,20.21,25.11]:
            box(x,.403,2.168,.42,.58,3.99,0xbeb9ac,3,True)
        for x in [26.76,32.51]:
            box(x,.5,17.289,1.12,1.69,26.84,0x414046,1)
        box(17.34,.21,29.36,16.84,1.684,2.93,0xd2ccba,3)
        box(17.34,-.661,30.78,16.98,.239,.183,0x928d80,10)
        box(29.4,1.21,30.61,7.71,2.21,.391,0x565357,10)
        box(30.06,.727,3.68,6.4,1.87,.235,0x2c3033,10)
        box(13.18,-.72,3.265,6.45,.43,.46,0xe4e0d5,3)
    rooftop(22.66,8.89,30.32,3.44,9.25,2.61)
    rooftop(15.17,14.3,30.32,6.23,4.67,.83)
    rooftop(30.19,5.37,30.63,4.41,6.17,1.68)

def stairInn():
    # Half-landings and the two flights face the avenue. The pale
    # green zigzag remains continuous in the distant version.
    a,b=36.56,49.81
    innBody(a,b,1.96,19.21,8,26.57,0xe0d5c3,0xdecbac)
    for j in range(8):
        z=4.1+j*2.805
        if not fine:
            room((a,1.96),(b,1.96),z,z+2.805,1.03,.67,0xe9e0ce,0x909593,2.94)
            for x in [39.72,46.19]:
                box(x,1.12,z+1.403,.935,1.83,2.818,0xe2dbcb,1)
            for d in [-1,1]:
                u,v=(40.02,45.85) if d==1 else (45.85,40.02)
                h=z+(.0 if d==1 else 1.403)
                y=.35 if d==1 else 1.385
                box(v,y,h+1.23,1.959,1.023,.375,0xc2c487,1)
                p,q=u+d*.74,v-d*.74
                beam((p,y,h-.12),(q,y,h+1.261),1.071,.216,0xc7c898,1)
                beam((p,y-.48,h+.525),(q,y-.48,h+1.906),.126,.712,0xcdd197,0)
                beam((p,y-.48,h+.9),(q,y-.48,h+2.281),.113,.106,0x99966b)
        else:
            for d in [-1,1]:
                for k in range(8):
                    x=42.935+d*(k-3.5)*.543
                    h=z+.175*(k+.46)+(.0 if d==1 else 1.403)
                    box(x,.35 if d==1 else 1.385,h,.54,.96,.1,0x908e7e,1)
    rooftop(46.26,11.87,26.57,4.35,6.77,2.51)

def eastInns():
    part('Inns')
    innPavement()
    for draw in [sunFront,secondInn,stairInn]:
        rotateSite(44,37.6,-.06,draw)

def labourBlock():
    # North end visible in reference 7. Six pairs of slender white
    # uprights, open ground floor and a wire enclosure on the roof
    # terrace. Higher hospital wing set back from the intersection.
    concrete,white,stone=0xa69f8d,0xd7d7ce,0xc1b7a6
    core=rect(0,-25.94,26.72,49.28)
    walk=rect(0,-25.8,29.12,51.61)
    if not fine:
        for p,q in sides(core):
            wall([p,q],0,5.68,0x7d786a,8)
        for z in [5.73,9.08,12.43]:
            solid(walk,z-.462,z,0xc7c4b8,3,0x898681)
        for j in range(2):
            z=5.73+3.35*j
            for p,q in sides(walk):
                room(p,q,z,z+2.89,.83,.47,white,0x878785,3.34,False)
        # Ground hand-off under projecting apron.
        for i in range(10):
            x=-14.43+i*3.207
            if i%3==0:
                box(x,-.52,2.73,.59,.71,5.46,0xabaa9e,3,True)
            box(x,.04,8.51,.289,.39,6.51,white,1)
            for j in range(2):
                if i==9:continue
                box(x+1.604,.087,6.88+3.35*j,3.206,.089,.081,0x898981,10)
        for d in [-1,1]:
            for j in range(7):
                box(d*14.14,-1.7-7.74*j,2.73,.66,.69,5.46,concrete,3,True)
                box(d*14.55,-1.7-7.74*j,8.54,.32,.422,6.47,white,1)
        # The fence is open. Do not use a translucent rectangle here.
        fencePath([(-14.18,-13.97),(-14.18,-.48),(14.18,-.48),(14.18,-13.97)],2.04,3.1,0xbbc0bd,12.43)
    else:
        for j in range(54):
            x=-14.18+j*.531
            box(x,-.482,13.43,.027,.031,2,0xcccec7,10)
        for j in range(3):box(0,-.477,12.93+j*.501,28.35,.041,.033,0xbabcb9,10)
    main=rect(0,-32.16,26.79,37.6)
    for index,(p,q) in enumerate(sides(main)):
        if not fine:
            for j in range(4):
                z=12.43+3.11*j
                room(p,q,z,z+3.11,.989,.78,stone,0x849093,3.91,False)
            beam((*p,12.43),(*p,25.28),.69,.5,concrete,3)
            if index==2:
                for i in range(6):
                    x=-13.335+i*5.334
                    box(x,-13.193,18.8,.45,.63,12.77,0xa19a8b,3)
                for z in [18.92,22.09]:
                    box(0,-12.681,z,27.19,1.44,.34,0x8a8073,3)
                    box(0,-12.048,z+.6,27.2,.17,.968,0xaa9b86,3)
                for j in range(11):
                    box(-13.36+2.672*j,-11.961,20.96,.094,.16,5.23,0xb4b0a2,10)
        elif index==2:
            for i in range(4):
                for j in range(5):
                    box(-10.79+j*5.38,-13.339,14.784+i*3.11,4.31,.368,.165,0x9c9589,1)
    if not fine:
        cap(main,24.87,0x8e8a81,3)
        strip(main,.19,24.87,25.36,0x98927f,1,loop=True)
        box(-10.47,-24.6,19.85,4.81,7.03,16.85,0xd9d3bf,1,True)
        box(-10.48,-24.6,28.39,5.16,7.37,.24,white,3)
        # Neutral hoarding around the disused ground-level street bays.
        strip([(-14.74,-38.2),(-14.74,-.47),(-12.67,1.71),(-2.26,1.71)],.15,.171,2.221,0xacaeaa,8)
    rooftop(7.28,-17.69,24.87,7.63,6.82,1.88)
    rooftop(-3.07,-18.64,24.87,5.17,5.61,1.51)
    rooftop(6.31,-5.74,12.43,5.61,3.71,1.74)

def airinApron():
    part('Airin')
    if not fine:
        lot=[(36.92,-59.1),(66.21,-61.21),(70.45,-3.08),(40.74,-1.05)]
        solid(lot,0,.162,0x747872,3,0x868885,True)
        for x in [45.12,51.12,58.61,64.71]:
            y=-3.51-.072*(x-54)
            solid(rect(x,y,1.85,1.53,-.072),.162,.373,0x939287,3,0x6c7847,True)
            foliage('Airin',x,y,.37,5.8+cos(38*x),1.84)
        strip([(40.04,-5.32),(36.67,-51.7)],.217,.023,.379,0x979986,3)
    rotateSite(55.04,-7.09,-.072,labourBlock)
