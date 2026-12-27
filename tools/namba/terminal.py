"""Terminal, throat and the covered through station. All dimensions local metres."""
def railpath(points,h):
    steel=0x838682
    for lo,hi in zip(points,points[1:]):
        length=math.dist(lo,hi)
        n=math.ceil(length/1.38)
        for k in range(n):
            x,y=lerp(lo,hi,k/n)
            if not fine:
                box(x,y,h+.53,.066,.066,1.06,steel)
                box(x,y,h+.035,.115,.114,.07,0x55584f)
        if not fine:
            for z,w in [(1.057,.066),(.76,.036),(.134,.039)]:
                beam((*lo,h+z),(*hi,h+z),w,w,0xadb2af if z>1 else 0x747d7d)
        n=math.ceil(length/(.20 if fine else .40))
        for j in range(n):
            if fine and j%2==0:continue
            x,y=lerp(lo,hi,(j+.5)/n)
            box(x,y,h+.449,.023,.023,.611,0x676e6a)
    if not fine:box(*points[-1],h+.528,.068,.068,1.058,steel)

def nose(side):
    # The end is cut on a slight skew. A continuous concrete nosing,
    # tactile bands, two-tone kerb and a set-back return rail follow it.
    w=4.49 if not side else 3.095
    def across(k):
        # t in [0,1], t=0 at the unmodified full-width pavement.
        a=(-w,0);b=(w,0)
        p=(-1.65,-19.95);q=(2.1,-18.6)
        if side:
            p=(-1.45,-19.25);q=(1.45,-19.25)
        return lerp(a,p,k),lerp(b,q,k)
    z=1.51
    if not fine:
        (a,b),(p,q)=across(0),across(1)
        edge=[a,p,q,b]
        solid([(x*.926,y*.997) for x,y in edge],-.035,1.275,0x89806e,0,False,True)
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
                beam((a[0]*.926,a[1],.75),(b[0]*.926,b[1],.75),.069,.064,0x5a584f)
    if side:
        railpath([(-side*2.86,0),(-side*1.22,-18.74),(side*1.11,-18.74),(side*1.15,-17.76)],z)
    else:
        railpath([(-.65,-5.5),(-.65,-18.94),(1.02,-18.34),(1.02,-16.98)],z)
    if fine:
        for sign in (-1,1):
            if side and side!=sign:continue
            for k in range(45):
                a,b=across((k+.15)/47)[int(sign>0)],across((k+.85)/47)[int(sign>0)]
                beam((a[0]-.88*sign,a[1],z+.017),(b[0]-.88*sign,b[1],z+.017),.08,.012,0xfdd250,15)
def column():
    ivory,steel=0xe3dbc5,0xbfb597
    if not fine:
        box(0,0,.045,.82,.82,.09,0x706a5e,10)
        turned(0,0,[(z,x,y,c,i) for z,x,y,c,i in [
            (.09,.346,.346,0,15),(.19,.346,.346,steel,10),
            (.25,.303,.303,ivory,15),(.9,.303,.303,ivory,0),
            (4.49,.303,.303,ivory,15),(4.56,.352,.352,steel,10),
            (6.95,1.035,.64,ivory,15),(7.03,1.035,.64,steel,10)]],16)
        box(0,0,7.19,2.15,1.26,.36,0xd8cfb8,10)
        box(0,0,7.349,2.25,1.31,.082,0x828177)
        for side in [-1,1]:
            box(0,side*.436,5.38,.55,.05,.06,steel)
            beam((side*.32,0,4.55),(side*1.04,0,6.97),.046,.085,0xa59a7d)
    else:
        for a in (-1,1):
            for b in (-1,1):
                box(a*.337,b*.337,.113,.048,.048,.055,0x655d53)
                box(a*.96,b*.551,7.038,.076,.084,.066,0x796e59)
            box(0,a*.302,2.51,.16,.016,.315,0xaaa386,10)
            box(0,a*.314,2.53,.124,.014,.23,0x545d59)
def canopy():
    if not fine:
        for side in [-1,1]:
            # First longitudinal brace fits between the fascia and capital.
            beam((side*.14,0,4.13),(side*.14,-8.48,8.96),.058,.297,0xd6ccb1)
            beam((side*.94,-4.5,9.32),(side*4.58,-4.5,9.32),.16,.212,0x827e70)
        beam((0,-.005,4.13),(0,-8.48,8.96),.26,.098,0xaca488)
        box(0,-8.50,9.17,.84,.77,.58,0xb4ac97,10)
        for j in range(4):
            x=1.87+.42*j
            for side in [-1,1]:
                box(x*side,-4.96,9.412,.286,9.39,.147,0x756b5e if j%2 else 0x8e8170,1)
        for j in range(4):box(0,-2.2-2.08*j,9.224,2.75,.111,.17,0x625e55,10)
    else:
        for side in [-1,1]:
            for j in range(5):box(side*.167,-1.03-j*1.64,4.72+.935*j,.051,.084,.08,0x72654d)
            for x in [1.1,1.24]:
                beam((side*x,-.21,8.985),(-side*x,-9.61,8.985),.047,.037,0x968f7e)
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
def throughRoof():
    # Nominal 34 m x 12 m bay. X/Y scaled to hall bounds, exact pitch at
    # the two eaves and ridge retained. Underlying 18 cm roof remains.
    for sign in [-1,1]:
        def z(u):return .101+1.6*(1-u/17)
        if not fine:
            for i in range(4):
                x=4.25*i;v=x+4.25
                for j in [-6,0]:
                    roof=[(sign*x,j,z(x)),(sign*v,j,z(v)),(sign*v,j+6,z(v)),(sign*x,j+6,z(x))]
                    face(roof if sign>0 else roof[::-1],randomizer.choice([0x9d9990,0xa19e96,0xa29d93]),5)
                beam((sign*x,0,z(x)+.011),(sign*v,0,z(v)+.011),.065,.079,0x807b73)
                if i:box(sign*x,0,z(x)+.029,.103,12,.073,0xbbb6aa)
            box(sign*17.04,0,.011,.18,12,.215,0x767773,10)
            box(sign*17.148,0,.038,.055,12,.24,0xa79e91)
            beam((sign*.1,-5.96,z(0)+.036),(sign*17,-5.96,z(17)+.036),.092,.064,0x776d5f)
        else:
            for k in range(1,35):
                u=.5*k
                if k%17:box(sign*u,0,z(u)+.022,.053,11.98,.041,0xb6b4a8)
    if not fine:
        box(0,0,1.752,.47,12,.125,0x898579,10)
        for x in [-.27,.27]:box(x,0,1.715,.115,12,.09,0xa8a192)
def terminal():
    for name,f in [('Nose',lambda:nose(0)),('West',lambda:nose(1)),('East',lambda:nose(-1)),('Capital',column),
                   ('Apron',canopy),('Portal',portal),('Relay',cabinet),('Peg',marker),('Ridge',throughRoof)]:
        part(name);f()
