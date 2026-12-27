"""Terminal, throat and the covered through station. All dimensions local metres."""
def railpath(points,h):
    steel=0x838682
    for lo,hi in zip(points,points[1:]):
        length=math.dist(lo,hi)
        n=math.ceil(length/1.38)
        for k in range(n):
            x,y=lerp(lo,hi,k/n)
            if not fine:
                box(x,y,h+.53,.046,.046,1.06,steel)
                box(x,y,h+.035,.115,.114,.07,0x55584f)
        if not fine:
            for z,w in [(1.057,.049),(.617,.029),(.144,.028)]:
                beam((*lo,h+z),(*hi,h+z),w,w,0xadb2af if z>1 else 0x747d7d)
        n=math.ceil(length/(.20 if fine else .40))
        for j in range(n):
            if fine and j%2==0:continue
            x,y=lerp(lo,hi,(j+.5)/n)
            box(x,y,h+.382,.021,.021,.468,0x8e9290)
    if not fine:box(*points[-1],h+.528,.068,.068,1.058,steel)

def nose(side):
    # The end is cut on a slight skew. A continuous concrete nosing,
    # tactile bands, two-tone kerb and a set-back return rail follow it.
    w=4.49 if not side else 3.095
    def across(k):
        # t in [0,1], t=0 at the unmodified full-width pavement.
        a=(-w,0);b=(w,0)
        # At the west end of an island the cut goes much further
        # inwards than at the long, almost straight boarding edge.
        p=(.05,-19.83);q=(3.83,-19.24)
        if side:
            p=(-1.57+.96*side,-19.54);q=(1.57+.96*side,-19.54)
        return lerp(a,p,k),lerp(b,q,k)
    z=1.51
    if not fine:
        (a,b),(p,q)=across(0),across(1)
        edge=[a,p,q,b]
        solid([(x*.959+.086*abs(y)/20*(side or 1),y*.997) for x,y in edge],-.035,1.275,0x89806e,0,False,True)
        solid(edge,1.275,z-.069,0xd8cbb9,10,False)
        for j in range(10):
            l,r=across(j/10);u,v=across((j+1)/10)
            for i in range(4):
                x=i/4;y=(i+1)/4
                cap([lerp(l,r,x),lerp(u,v,x),lerp(u,v,y),lerp(l,r,y)],z,randomizer.choice([0xd9c5ac,0xdecab0,0xd4c5b0]),11)
        wall(edge,z-.069,z,0xb8aa97,10)
        for sign in (-1,1):
            if side and side!=sign:continue
            a,b=across(0)[int(sign>0)],across(1)[int(sign>0)]
            for shift,width,colour in [(.0,.25,0xf2e7d4),(.739,.30,0xf1b817),(1.12,.065,0xefe3c5)]:
                def off(d):return [(x-sign*d,y) for x,y in (a,b)]
                ribbon(off(shift),off(shift+width),z+.012,colour,10 if shift==.739 else 15)
        cap([*across(.964),*across(.98)[::-1]],z+.022,0xf0b926,10)
        for sidewall in (-1,1):
            for k in range(8):
                a,b=across((k+.25)/8)[int(sidewall>0)],across((k+.79)/8)[int(sidewall>0)]
                beam((a[0]*.96+.085*abs(a[1])/20*(side or 1),a[1],.75),(b[0]*.96+.085*abs(b[1])/20*(side or 1),b[1],.75),.069,.064,0x5a584f)
    if side:
        railpath([(-side*2.86,0),(-side*.41,-18.74),(side*2.1,-18.74),(side*2.15,-17.76)],z)
    else:
        railpath([(.224,-17.805),(.35,-19.25),(3.44,-18.82),(3.48,-17.69)],z)
        if not fine:
            # Withdrawn concrete face and cable conduits along the cut.
            for k in range(4):
                a,b=across((k+.13)/4)[0],across((k+.83)/4)[0]
                beam((*a,1.217),(*b,1.217),.11,.087,0xc1b196)
    if fine:
        for sign in (-1,1):
            if side and side!=sign:continue
            for k in range(45):
                a,b=across((k+.15)/47)[int(sign>0)],across((k+.85)/47)[int(sign>0)]
                beam((a[0]-.88*sign,a[1],z+.017),(b[0]-.88*sign,b[1],z+.017),.08,.012,0xfdd250,15)
def column():
    # The stem continues between the gussets. A round cone would hide
    # the rolled edge and the vertical line visible on platform six.
    ivory,steel=0xe9e1cf,0xc6b99b
    if not fine:
        box(0,0,.039,.739,.739,.078,0x797367,10)
        turned(0,0,[(z,r,r,c,i) for z,r,c,i in [
            (.078,.343,0,15),(.173,.343,steel,10),
            (.23,.298,ivory,15),(1.345,.298,ivory,0),
            (1.373,.301,steel,10),(4.446,.298,ivory,15),(4.51,.326,steel,10),
            (7.043,.326,ivory,15)]],16)
        for side in [-1,1]:
            # Pairs of shallow webs and folded diagonal flanges.
            x=.273*side;d=side*1.026
            for j in (-1,1):
                y=.252*j
                plate=[(side*.073,y,4.48),(x,y,4.48),(d,y,7.045),(.073*side,y,7.045)]
                face(plate if side*j<0 else plate[::-1],ivory,15)
            beam((x,0,4.49),(d,0,7.04),.565,.073,0xd7ceb5)
            beam((.041*side,0,4.48),(.281*side,0,4.48),.49,.080,steel)
        box(0,0,7.182,2.15,1.191,.364,0xd8cfb8,10)
        box(0,0,7.371,2.25,1.246,.065,0x827e75,10)
    else:
        for a in (-1,1):
            for b in (-1,1):
                box(a*.311,b*.311,.103,.05,.05,.05,0x655d53)
                box(a*.96,b*.514,7.037,.076,.084,.066,0x796e59)
            box(0,a*.298,2.51,.129,.016,.201,0xbab099,10)
            box(0,a*.31,2.53,.086,.014,.126,0x676155)
            box(0,a*.318,4.538,.21,.057,.062,steel)
            beam((a*.28,.273,4.54),(a*1.015,.273,7.004),.029,.044,steel)

def brace():
    # s=9780, origin along the offset row. Short returns go around each
    # mounting foot, not between the entire column row and the track.
    h=1.51
    for d in [-1,1]:
        x=-.802;y=9.942+d*3.136
        railpath([(x-.57,y+.795),(x+.531,y+.795),(x+.531,y-.795),(x-.57,y-.795)],h)
        if not fine:
            box(x,y,h+.125,.555,.593,.25,0x88806e,3,True)
            box(x,y,h+.264,.494,.547,.088,0xa19780,10)
            beam((x,y,h+.253),(x,9.942+d*.123,8.51),.294,.371,0xe8e0c9,10)
        else:
            for k in [-1,1]:
                beam((x+.154*k,y,h+.281),(x+.154*k,9.942+d*.123,8.516),.053,.411,0xdad3bc)
            for u in (-.201,.201):
                for v in (-.206,.206):box(x+u,y+v,h+.343,.072,.073,.072,0x696256)
    if not fine:
        box(-.802,9.942,8.59,.643,1.162,.305,0xd9d1b7,10)
        box(-.802,9.942,8.851,.495,1.248,.238,0x978c75,10)
        for v in (8.781,9.327):box(-.802,9.942,v,.398,12.148,.099,0x857b67,10)
        # A perforated web. The circular openings are through the steel
        # even on mobile. Divide each side into rings, not dark decals.
        for i in range(12):
            y=4.442+i
            for d in (-1,1):
                x=-.802+d*.079
                hole=ellipse(y,9.054,.152,.152,8)
                out=[(y+.5*dx,9.054+.261*dy)for dx,dy in
                     [(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]]
                for j in range(8):
                    ring=[(x,*out[j-1]),(x,*out[j]),(x,*hole[j]),(x,*hole[j-1])]
                    face(ring if d>0 else ring[::-1],0x7b715f,10)
                    if d==1:
                        u=x-.158
                        face([(x,*hole[j-1]),(x,*hole[j]),(u,*hole[j]),(u,*hole[j-1])],0x534f43,10)

def canopy():
    # Set on the offset last row of columns. A haunched tie reaches
    # the head of the independently supported terminal edge.
    for side in [-1,1]:
        if not fine:
            beam((side*.182,0,5.72),(side*.182,-8.41,8.94),.093,.236,0xd9cfb4)
            beam((side*.182,0,5.73),(side*.182,7.75,8.94),.093,.236,0xd9cfb4)
            box(side*.19,-.33,8.976,.128,16.24,.159,0xafa594,10)
            for y in [-8.42,7.76]:box(side*.189,y,9.014,.212,.486,.246,0xb9ac92,10)
        else:
            for j in range(5):box(side*.213,-1.03-j*1.64,6.113+.627*j,.098,.119,.071,0x72654d)
    if not fine:
        for y in [-8.41,7.75]:box(0,y,9.274,.62,.535,.436,0xcdbea5,10)
        box(0,0,5.76,.77,.52,.162,0xb5aa91,10)

def portal():
    steel=0xb7b4a7
    if not fine:
        for y in [-.34,.34]:
            for z in [.04,1.055]:box(0,y,z,10,.099,.091,steel,10)
            for k in range(4):
                x=-5+k*2.5
                for side in [-1,1]:
                    beam((x,y,.557+.50*side),(x+2.5,y,.557-.50*side),.064,.059,0xb8b6ae)
                box(x,y,.55,.071,.075,1.055,steel)
            for x in [-5,0]:
                for z in [.104,.964]:box(x,y,z,.287,.12,.154,0x9e9c93)
        for x in [-5,0]:
            for z in [.043,1.062]:box(x,0,z,.094,.68,.087,steel)
    else:
        for k in range(4):
            x=-5+k*2.5
            beam((x,.32,1.07),(x+2.5,-.32,1.07),.033,.04,0xaaa796)
            for y in [-.34,.34]:box(x+1.25,y,.55,.143,.11,.119,0x85887d)
def cabinet():
    if not fine:
        box(0,0,.17,.92,.54,.34,0x787064,3,True)
        box(0,0,.74,.872,.456,.89,0xbdb59e,10)
        box(0,0,1.217,.96,.571,.08,0xdbd4bf)
        for j in (-1,1):
            box(j*.21,-.231,.75,.398,.029,.804,0xd7cdb4,0)
            box(j*.064,-.256,.77,.036,.043,.14,0x5b554d)
            box(j*.203,-.25,.99,.261,.023,.12,0x777672,8)
    else:
        for j in (-1,1):
            box(.439*j,0,.674,.019,.31,.306,0xa09e8f,8)
            for h in [.43,1.036]:box(.374*j,-.26,h,.04,.03,.091,0x6b6f62)
def marker():
    if not fine:
        box(0,0,.062,.245,.25,.129,0x636359)
        box(0,0,.247,.106,.123,.32,0xede9e2)
        box(0,0,.409,.112,.134,.067,0xd7d2c5)
        box(0,0,.32,.107,.128,.071,0x865444)
def terminal():
    for name,f in [('Nose',lambda:nose(0)),('West',lambda:nose(1)),('East',lambda:nose(-1)),('Capital',column),
                   ('Apron',canopy),('Portal',portal),('Relay',cabinet),('Peg',marker)]:
        part(name);f()

def yardEquipment():
    part('Mast')
    steel=0xc6c4bc
    if not fine:
        box(0,0,.39,.982,1.086,.79,0xbebcb1,3,True)
        box(0,0,.804,.81,.834,.114,0x787c7a,10)
        for d in [-1,1]:
            for b in [-1,1]:
                box(.296*d,.28*b,4.176,.098,.09,6.683,steel,10)
            for j in range(7):
                z=.906+.91*j
                beam((d*.295,-.274,z),(d*.295,.274,z+.907),.053,.053,steel)
                beam((d*.295,.274,z),(d*.295,-.274,z+.907),.053,.053,0xb5baaf)
                beam((-.284,d*.277,z),(.284,d*.277,z+.907),.057,.057,steel)
            beam((0,0,6.21),(d*1.17,0,7.47),.138,.175,steel)
            box(d*.296,0,7.42,.16,1,.16,0x8a8b89,10)
        box(0,0,7.468,1.27,.862,.121,0x999d98,10)
        box(0,.293,2.23,.463,.087,.654,0x807c67,8)
        for h in [1.35,1.85,3.25,5.2]:
            box(0,0,h,.713,.701,.068,0xbab8b6)
    else:
        for i in range(18):
            box(.362,0,1.05+.339*i,.08,.58,.055,0x969b95,10)
        for d in [-1,1]:
            for h in [1.2,2,3.1,6.21]:
                box(d*.34,0,h,.104,.24,.096,0x818580)
            for a in [-1,1]:
                box(d*.337,.313*a,.883,.073,.072,.116,0x666764)
        box(.157,-.39,3.731,.103,.106,5.93,0x847e75)
        for y in [-.349,.349]:
            box(0,y,3.62,.334,.042,.467,0xe1d9c6,15)
            box(0,y*1.068,3.63,.282,.04,.225,0x645f54,8)
    part('Drive')
    if not fine:
        # Low point machine with two separate cast covers and conduit.
        box(0,0,.091,.722,1.144,.187,0x565552,10,True)
        box(0,.093,.203,.57,.734,.143,0x706f68,10)
        box(.01,-.334,.247,.489,.271,.197,0x938d7e,1)
        box(.028,.161,.307,.601,.609,.104,0x90928d,10)
        box(.051,.214,.364,.36,.168,.023,0xe4aa32,10)
        for q in [-.468,.458]:
            beam((-.294,q,.211),(.29,q,.211),.075,.071,0xaea389)
    else:
        for d in [-1,1]:
            box(d*.264,.168,.373,.036,.485,.047,0x616359)
            box(d*.115,-.338,.351,.061,.064,.057,0x635f59)
    part('Duct')
    if not fine:
        box(0,0,.078,.343,4,.146,0x80776b,0,True)
        for j in range(5):
            box(0,-1.6+.8*j,.165,.373,.791,.072,0xc2b5a3 if j%2 else 0xaca697,1,True)
    else:
        for j in range(5):
            box(.008,-1.6+.8*j,.202,.157,.039,.021,0x464944)
    part('Witness')
    if not fine:
        box(0,0,.088,.391,.311,.178,0x8b7c6b,1,True)
        box(0,0,.216,.236,.146,.131,0xf1ede4,15)
        box(0,-.074,.217,.112,.024,.061,0x706557,15)
