"""Small lots and connected storefronts. All roof edges fit inside each lot."""
STEEL=0x565451
SLATE=0x535e64
STONE=0x8c8a82
IVORY=0xe8e3d4
MORTAR=0xc6c3b5
WALNUT=0x684739
OCHRE=0xce9163

def panel(side,x,y,z,w,h,c,i=15):
    # +/-1 face +/-Y, +/-2 face +/-X. The outside is backface culled.
    a=x-w/2;b=x+w/2
    if abs(side)==1:u,v=(b,side*y),(a,side*y)
    else:u,v=(side*.5*y,a),(side*.5*y,b)
    if side<0:u,v=v,u
    wall([u,v],z-h/2,z+h/2,c,i)

def trim(side,x,y,z,w,d,h,c,i=15):
    if abs(side)==1:box(x,side*y,z,w,d,h,c,i)
    else:box(side*.5*y,x,z,d,w,h,c,i)

def window(side,x,y,z,w,h,glass=6,frame=STEEL):
    if not fine:
        panel(side,x,y+.023,z,w+.147,h+.138,frame)
        panel(side,x,y+.045,z,w,h,0xf8f9fa,glass)
    else:
        trim(side,x,y+.112,z+h*.5+.075,w+.295,.27,.075,frame,10)
        trim(side,x,y+.062,z-h*.5-.074,w+.201,.147,.085,0x8e877c,10)
        if glass!=8:trim(side,x,y+.061,z,.038,.042,h,frame)

def unit(x,y,z):
    # Condenser and mounting feet. Keep depth inside the balcony.
    for i in [-1,1]:box(x+i*.316,y,z+.061,.08,.36,.124,0x837c72)
    box(x,y,z+.424,.931,.407,.618,0xd6cfc1,1)
    panel(1,x+.05,y+.212,z+.423,.681,.474,0x969795,8)
    box(x-.356,y+.216,z+.384,.104,.025,.417,0xc5bea8)

def pipe(x,y,z,h):
    box(x,y,z+h*.5,.081,.079,h,0x848074,10)
    for level in range(1,int(h),3):
        box(x,y,z+level,.112,.132,.065,0x5e564c)

def roofbox(w,d,z,c,tank=True):
    if not fine:
        box(0,0,z+.038,w+.08,d+.08,.134,0x95958b,11)
        for i in [-1,1]:
            box(i*(w/2-.06),0,z+.24,.13,d,.44,c,0)
            box(0,i*(d/2-.06),z+.24,w-.13,.13,.44,c,0)
        if tank:
            box(-.19*w,-.23*d,z+.91,w*.347,d*.273,1.69,c,1,True)
            box(-.19*w,-.23*d,z+1.80,w*.355,d*.291,.122,SLATE,10)
    else:
        for i in [-1,1]:
            box(i*(w/2-.06),0,z+.49,.185,d,.067,0xcccbc2,10)
            box(0,i*(d/2-.06),z+.49,w-.156,.185,.067,0xcccbc2,10)
        if tank:
            unit(w*.22,-.878,z+.104)
            unit(w*.22,.082,z+.104)
            box(w*.211,-d*.271,z+.184,.162,d*.412,.148,0xb1aba0,10)
            for i in [-1,1]:
                x=-.19*w+i*.42
                box(x,-.23*d,z+2.15,.091,.091,.618,IVORY)
                box(x,-.23*d,z+2.48,.231,.236,.09,STEEL,10)

def gable(x,y,w,d,h,rise,c=SLATE,facing=0,shift=0):
    # A real ridge, verge, end triangles and underside. The roof overhang
    # projects on all four elevations, including the back seen from a cab.
    def pt(a,b,z):return (x-b,y+a,z) if facing else (x+a,y+b,z)
    a,b=(d/2,w/2) if facing else (w/2,d/2)
    u=a*shift
    if not fine:
        for k in [-1,1]:
            v=[pt(u,-b,h+rise),pt(k*a,-b,h),pt(k*a,b,h),pt(u,b,h+rise)]
            face(v if k==1 else v[::-1],c,4)
            r=[pt(-a,k*b,h),pt(a,k*b,h),pt(u,k*b,h+rise)]
            face(r if k==-1 else r[::-1],0xd2c6ab,1)
        box(x,y,h-.058,w,d,.147,c,10)
        box(x,y,h+rise+.031,.11 if not facing else w,d if not facing else .11,.109,c)
    else:
        for k in [-1,1]:
            box(*pt(k*a,0,h-.083),(w if facing else .11),.11 if facing else d,.10,STEEL,10)
            for v in [-1,1]:beam(pt(k*a,v*b,h+.018),pt(u,v*b,h+rise+.023),.131,.103,c)

def veranda(x,y,z,w,d,c,screen=0x979990):
    # Projecting concrete floor and a separate recessed metal handrail.
    if not fine:
        box(x,y+d/2-.03,z,w,d+.06,.175,c,3)
        box(x,y+d-.052,z+.548,w,.095,.925,screen,14)
        for k in [-1,1]:
            box(x+k*(w/2-.06),y+d/2-.016,z+.58,.09,d+.03,1.03,c,1)
        box(x,y+d-.046,z+1.07,w+.059,.136,.078,STEEL,10)
    else:
        for k in range(4):box(x+(k/3-.5)*w*.95,y+d-.013,z+.536,.043,.059,1.043,0x494c50,10)
        if w>3.5:
            unit(x-.31*w,y+.34,z+.088)
            for k in [-1,1]:box(x+w*.125+k*.69,y+d*.67,z+1.23,.045,.043,2.27,0xc9c8c1)
            box(x+w*.125,y+d*.67,z+2.381,1.57,.055,.055,IVORY)

def canopy(x,y,z,w,d,c):
    if not fine:
        v=[(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y+d,z-.426),(x-w/2,y+d,z-.426)]
        face(v,c,5)
        face([(a,b,u-.048) for a,b,u in v[::-1]],0x8f8876,10)
        box(x,y+d,z-.52,w,.091,.224,c,10)
    else:
        for k in [-1,1]:
            a=x+k*(w/2-.075)
            beam((a,y,z-1.051),(a,y+d,z-.505),.045,.048,0x525357)
            beam((a,y,z),(a,y+d,z-.426),.046,.051,0xc8c5b6)

def entrance(x,y,wide,z,wood=WALNUT):
    if not fine:
        box(x,y+.09,z+1.187,wide,.219,2.371,wood,1,True)
        panel(1,x,y+.207,z+1.38,wide*.772,1.627,0xe0ded7,6)
        box(x,y+.342,z+.098,wide+.236,.749,.191,STONE,11,True)
    else:
        for s in [-1,1]:box(x+s*.38*wide,y+.239,z+1.28,.045,.054,1.897,wood)
        box(x+wide*.212,y+.259,z+1.07,.032,.08,.409,0xe1cea9,10)
        box(x-wide*.665,y+.068,z+1.47,.154,.155,.361,IVORY,10)

def mono(w,d,z,roof,c):
    # The northern verge rises above the service side. Clamp all gutters to
    # the surveyed footprint even on the narrowest row of three-storey homes.
    a=w/2;b=d/2;y0=-b+.05;y1=b-.17
    if not fine:
        face([(-a,y0,z),(a,y0,z+1.21),(a,y1,z+1.21),(-a,y1,z)],roof,4)
        face([(-a,y0,z),(a,y0,z),(a,y0,z+1.21)],c,0)
        face([(-a,y1,z),(a,y1,z+1.21),(a,y1,z)],c,0)
        panel(2,(y0+y1)*.5,a,z+.605,y1-y0,1.21,c,0)
        box(0,(y0+y1)*.5,z-.056,w,y1-y0,.116,roof,10)
        for y in (y0,y1):beam((-a,y,z),(a,y,z+1.21),.102,.121,roof)
    else:
        box(-a-.02,(y0+y1)*.5,z-.055,.131,y1-y0,.141,STEEL)
        box(a,(y0+y1)*.5,z+1.21,.142,y1-y0,.124,roof)
        for j in range(1,8):
            y=y0+j*(y1-y0)/8
            beam((-a,y,z+.021),(a,y,z+1.231),.023,.042,0x637381)

def house(name,w,d,f,kind,c,roof):
    part(name)
    shop=kind in ('shop','mart','awning')
    flat=kind in ('deck','mart','machi')
    h=2.922*f+.334
    a=w/2;b=d/2
    front=b-(1.274 if shop else 1.096)
    back=b-.286
    half=a-.317
    door=-.49*half
    if not fine:
        box(0,(front-back)/2,.117,2*half+.134,front+back+.114,.402,STONE,11,True)
        # Small offset volumes introduce a shadow at the shop or carport.
        box(0,(front-back)/2,(h+.268)/2,half*2,front+back,h-.268,c,2 if kind in ('mart','tile') else 1,True)
        if flat:
            for v in [-1,1]:
                box(v*(half-.094),front+.427,h*.493,.18,.923,h*.989,c,1,True)
            box(0,front+.452,h-.112,half*2,.901,.198,c,1)
        if kind=='hip':
            taper(0,-.24,w-.04,d-.49,h,roof)
        if flat:
            box(0,-.065,h+.101,w-.227,d-.384,.234,0x92958c,11)
            for k in [-1,1]:
                box(k*(a-.176),-.066,h+.321,.101,d-.427,.416,c,1)
                box(0,k*(b-.28)-.066,h+.321,w-.377,.12,.416,c,1)
            if kind!='machi':
                box(-a*.41,-b*.53,h+.884,w*.393,d*.24,1.386,c,0,True)
                box(-a*.41,-b*.53,h+1.612,w*.42,d*.266,.128,STEEL,10)
            else:
                # Low open roof terrace and a warm strip of ribbed cladding.
                for v in [-1,1]:
                    box(v*(a-.189),-.072,h+.985,.075,d-.397,.078,STEEL)
                    box(0,v*(b-.284)-.066,h+.985,w-.286,.071,.078,STEEL)
                    panel(2*v,-d*.185,half+.01,h*.524,d*.515,h-.434,0x805d50,1)
                    box(v*(half-.083),front+.917,h*.52,.223,.16,h-.241,0x765e52,1)
                    for j in (-.5,.5):
                        box(v*(a-.189),j*(d-.557)-.07,h+.676,.058,.064,.625,STEEL)
    if kind in ('tile','shop','awning','shed','blue','steps'):
        gable(0,-.29,w,d-.576,h,1.024 if kind=='shed' else 1.227,roof,kind in ('tile','shop'),.12 if kind=='blue' else 0)
    if kind=='slope':mono(w,d,h,roof,c)
    if kind=='shed':
        window(1,.42,front,1.452,w*.653,2.36,8)
        canopy(0,front,3.099,w*.85,.724,roof)
    elif shop:
        entrance(door-.114,front,1.16,.054)
        window(1,.822,front,1.507,w*.466,2.252,8 if kind=='shop' else 6)
        cloth={'shop':0x397675,'mart':0xaa4d36,'awning':0xd59843}[kind]
        canopy(0,front,3.114,w-.54,1.076,cloth)
        if not fine:
            box(a-.628,front+.5,3.718,.244,.911,1.765,0xeee3c4,10)
            box(a-.628,front+.977,3.335,.246,.037,.618,cloth)
        else:
            for k in [-1,1]:box(a-.628+k*.134,front+.486,4.076,.039,.595,.537,cloth)
            for j in range(4):box(door+1.592+j*.389,front+1.126,2.599,.169,.024,.168,IVORY,10)
    else:
        entrance(door,front,1.09,.082)
        window(1,a*.36,front,1.77,w*.36,1.353,7 if kind=='hip' else 6)
        if kind in ('hip','tile','blue'):canopy(door,front,2.895,1.91,.714,roof)
    for k in range(f):
        z=.324+2.922*k
        if k:
            wide=w*(.55 if kind!='tile' else .431)
            window(1,-.132,front,z+1.195,wide,2.079,7 if k%2 else 6)
            if kind=='slope' and k==2:
                canopy(-.113,front,z+2.684,w*.785,.633,roof)
                if not fine:
                    box(-.121,front+.169,z+.094,wide+.49,.386,.149,c)
                    box(-.121,front+.321,z+.614,wide+.44,.077,.884,0x67757a,14)
                    box(-.121,front+.318,z+1.089,wide+.539,.108,.064,STEEL)
            elif kind!='tile':
                veranda(0,front,z+.059,w-.996,.914,c,0x81756b if kind in ('steps','shop') else 0x99a8a4)
            else:
                canopy(0,front,z+2.563,w*.69,.755,roof)
                if not fine:
                    box(0,front+.257,z+.617,wide+.199,.424,.757,0x5b5751,14)
        for side in [-2,2]:
            for j in (-1,1):
                slit=kind in ('machi','slope') and j<0
                shutter=kind in ('awning','steps') and not k and j>0
                window(side,j*d*.218-.396,half,z+(1.234 if slit else 1.724+(j-1)*.077),
                       .745 if slit else 1.362 if j>0 else 1.695,1.791 if slit else 1.045,
                       8 if shutter else [6,7,6,8][(k+side+j)%4])
        if kind in ('slope','machi','shop','hip') and k:
            window(-1,-.061,back,z+1.638,w*.53,1.361,7 if kind=='hip' else 6)
            if not fine and kind in ('machi','slope'):
                box(-.059,-back-.117,z+.926,w*.57,.25,.106,MORTAR)
                box(-.059,-back-.207,z+1.156,w*.57,.059,.393,0x737c7d,14)
        else:
            for j in [-1,1]:
                window(-1,j*w*.187,back,z+1.596,w*.259,1.279,[7,6,8][(k+j)%3])
    if fine:
        for v in [-1,1]:
            pipe(v*(half+.057),-back+.188,.169,h-.23)
        if flat:
            unit(.659,-1.925,h+.218)
            unit(.659,-.774,h+.218)
            beam((-.938,-.73,h+.20),(-.938,-.73,h+1.867),.056,.061,0x959797)
            for k in [0,.179,.39]:
                box(-.938,-.73,h+1.423+k,1.03,.042,.035,STEEL)
            if kind=='machi':
                for v in [-1,1]:
                    for j in [-.26,0,.26]:
                        box(v*(a-.189),j*(d-.557)-.07,h+.676,.052,.056,.625,STEEL)
            for v in [-1,1]:
                pipe(v*(half-.113),-back-.057,.044,h-.09)
            for z in [3.374,6.298]:
                box(0,-back-.072,z,w-.678,.162,.157,MORTAR,3)
        elif kind!='shed':unit(a*.452,front+.34,.012)

def rowhouses():
    part('Pair')
    # Slightly staggered, separate volumes within a single long mapped lot.
    for j,sgn in enumerate([-1,1]):
        x=sgn*2.31;y=3.454+j*.28;z=6.394+j*.412
        c=[0xf1ddbd,0xd5d5cc][j];shade=[0x514544,0x444f57][j]
        if not fine:
            box(x,(y-4)/2,.118,4.543,y+4.09,.402,STONE,11,True)
            box(x,(y-4)/2,z/2+.159,4.458,y+4,z-.318,c,1,True)
        gable(x,(y-4)/2,4.591,y+4.411,z,.98,shade,0)
        entrance(x-.88,y,1.091,.093)
        window(1,x+.781,y,1.94,1.582,1.427,8 if j else 7)
        window(1,x,y,4.658,2.67,1.744,6 if j else 7)
        veranda(x,y,3.344,3.885,.946,c,0x868c88 if j else 0x8f8376)
        for level in [0,1]:
            window(-1,x,4,1.971+3.02*level,2.665,1.303,6+level)
            for k in [-1,1]:window(sgn*2,k*1.778,4.539,1.87+3.02*level,1.516,1.324,6+j)
        if fine:pipe(x+sgn*2.255,y-.31,.031,z-.114)

def neighbourhood():
    house('Tile',5.81,9.245,2,'tile',0xd9c4a5,0x4c4948)
    house('Blue',5.124,8.581,2,'blue',0xe3e6dc,0x334d63)
    house('Hip',6.454,9.811,2,'hip',0xf2e7d6,0x525559)
    house('Steps',5.312,9.67,3,'steps',0xb0937d,0x66524a)
    house('Deck',5.878,9.958,3,'deck',0xdad9d0,0x594747)
    house('Slope',4.821,10.206,3,'slope',0xe5dbbe,0x455566)
    house('Machi',5.862,8.715,3,'machi',0xb2a499,0x676760)
    house('Shop',5.622,8.96,2,'shop',0xe3d5bd,0x55524b)
    house('Awning',5.18,8.664,2,'awning',0xcfccc2,0x484942)
    house('Mart',6.115,10.04,3,'mart',0xdccba8,0x646059)
    house('Shed',6.133,7.53,1,'shed',0xada99e,0x6e8381)
    rowhouses()
