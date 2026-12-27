"""Ground-level lots and the covered arcade between Parks and Shikitsuhigashi.

Parking rows and the two lines of model homes follow reference 4. Roof forms
and the assortment of small buildings are representative, not a tenant list.
Use east-facing local X for the doors, as in the shared Hamadera kit.
"""
def parking(rows,bays,z=.165,seed=172):
    # A double row faces the same aisle as the pairs to each side.
    rng=random.Random(seed)
    pitch=2.56;depth=5.17
    paint=[0xdddcd3,0xbdbfc1,0x353e43,0xe6e1d9,0x777a7a,0x5a6166,0x2f4959,0xa8a49f,0xbb5141]
    start=-(rows-1)*8.15
    for j in range(rows):
        for side in [-1,1]:
            x=start+16.30*j+side*5.36
            for k in range(bays+1):
                y=pitch*(k-bays*.5)
                if not fine:
                    cap(rect(x,y,depth,.094),z+.013,0xe8e4d8)
                if k==bays:continue
                y+=pitch*.5
                if rng.random()<.57:
                    car(x+rng.uniform(-.15,.15),y+rng.uniform(-.09,.09),z,
                        -side if rng.random()<.86 else side,rng.choice(paint),rng.random()<.34)
                if fine:
                    box(x+side*1.98,y,z+.067,.174,1.18,.134,0xc6c0ab,10,True)
            if not fine:
                cap(rect(x+side*depth*.5,0,.092,bays*pitch),z+.018,0xe2e1d7)

def home(w,d,count,serial):
    colours=[0xe1d7cc,0xc3b19e,0x8b8178,0xa69887,0x727674,0xded8c3,0xe1ddd2]
    panel=[0x8d9b9e,0x7d8e94,0xadc0bd,0x8da1ab,0xd1ced1]
    c=colours[serial%len(colours)]
    z=.187;rise=3.12;h=count*rise+z
    a=w/2;b=d/2
    outline=rect(0,0,w,d)
    if not fine:
        for k,(p,q) in enumerate(sides(outline)):
            for i in range(count):
                y=z+rise*i
                if k==3 and serial%3:
                    wall([p,q],y,y+rise,c,2 if serial%2 else 0)
                    continue
                inset=.08 if k==1 else .21
                u,v=lerp(p,q,inset),lerp(q,p,inset if k==1 else .36)
                wall([p,u],y,y+rise,c,2);wall([v,q],y,y+rise,c,0)
                room(u,v,y,y+rise,.64 if i else .23,.63,c,panel[(serial+k)%5],2.7)
        cap(outline,h,0x888983,1)
        # Threshold, entryway and a cantilevered second-floor terrace.
        box(a+.37,-b*.48,.278,1.03,d*.34,.189,0xc3bcaa,3,True)
        box(a+.06,-b*.5,1.552,.167,1.23,2.56,0x7e6651 if serial%3 else 0x484744,2)
        box(a+.38,-b*.48,2.996,1.39,d*.44,.145,0xbcb7ab,10)
        size=d*(.68 if serial%2 else .41)
        box(a+.499,b*.23,3.364,1.023,size,.243,0xbeae9c,0)
        box(a+.923,b*.23,4.015,.152,size,1.059,0x86979d if serial%2 else 0xe9dfcd,14)
        box(a+.948,b*.23,4.648,.152,size+.13,.234,0x545b58,10)
        for sign in [-1,1]:
            box(a+.401,b*.23+sign*(size/2-.11),4.148,.82,.213,1.362,c,2,True)
        if serial%4==1:
            # Four slopes and short ridge of the darker hip roofs.
            e,r=a+.493,b+.468
            roof=rect(0,0,2*e,2*r)
            for k,(p,q) in enumerate(sides(roof)):
                face([(*p,h+.21),(*q,h+.21),(0,r*.12,h+2.27)],0x595f64,5)
            lip(roof,h-.044,h+.21,0x777970)
        else:
            strip(outline,.227,h,h+.618,0xbfbfb8,1,False,True)
            if serial%3==2:
                for j in range(3):
                    face([(-a+.71,-b+.71+1.28*j,h+.33),(a-.71,-b+.71+1.28*j,h+.33),
                          (a-.71,-b+1.926+1.28*j,h+.492),(-a+.71,-b+1.926+1.28*j,h+.492)],0x4c677b,14)
            else:
                box(-a*.38,b*.34,h+.602,a*.86,b*.74,1.203,0xaaa79f,8,True)
                box(-a*.38,b*.34,h+1.265,a*.92,b*.798,.13,0xccccbe,10)
        box(-a*.36,-b-.36,1.029,1.64,.66,1.672,0xaeafa5,8,True)
    else:
        for i in range(count):
            box(a+.046,0,z+rise*(i+.444),.163,.134,rise*.71,0x665b55,10,True)
            box(a+.097,0,z+rise*(i+.843),.215,d+.084,.083,0x857770,10)
        box(a+.19,-b*.51+.38,1.473,.117,.08,.596,0xc79b62,10)
        box(-a+.278,b+.095,z+rise*count*.5,.081,.141,rise*count,0x857b70,10)
        for j in range(5):
            box(a+.951,b*.235+(j-2)*d*.112,4.025,.128,.072,1.228,0x595e58)

def display():
    part('Display')
    # Centred at chainage 9360. The corner on the south follows
    # the diagonal approach to Takagishibashi-suji.
    lot=[(-102.53,-72.18),(-15.7,-66.3),(-4.54,-65.47),(-4.98,77.3),(-103,68.42)]
    if not fine:
        solid(lot,.028,.159,0xada79a,3,0xb9afa1,True)
        cap([(-96,-69),(-22,-64),(-22,-57.8),(-96,-61)],.166,0x88877f,10)
        strip([(-21.3,-64.26),(-21.52,-9),(-22.12,29.44),(-21.9,75.17)],7.6,.158,.19,0xc7ae8c,11)
        strip([(-88,26.62),(-44,28.24),(-33.28,28.84),(-22.21,17.67)],5.37,.161,.194,0xcab697,11)
        cap([(-88.9,29.62),(-34.4,31.3),(-34.7,72.6),(-88.9,68.7)],.178,0x797b7a,10)
        for j in range(6):
            y=-53+j*12.52
            strip([(-17.19,y),(-17.19,y+6.27)],1.26,.18,.506,0x6f834d,9)
            foliage('Display',-17.19,y+1.29,.51,3.78,1.28)
            foliage('Display',-17.19,y+4.42,.51,2.7,1.11,'Bush')
        strip([(-29.83,32),(-29.7,55)],6.8,.17,.232,0x7c9557,9)
        plants('Display',[(-32.14,34.2),(-32.14,52)],.23,5.04,1.93,4.8)
        plants('Display',[(-25.47,-51.6),(-25.46,-8)],.16,5.4,1.36,3.97)
        plants('Display',[(-81,24.88),(-40,25.01)],.16,5.2,1.49,4.69)
        # A low light-coloured pavilion flanked by side parking and yard.
        core=rect(-61.92,-15.87,37.7,47.56,.087)
        for j,(p,q) in enumerate(sides(core)):
            room(p,q,.159,4.83,.38,.71,0xbcb4a1,0x899993)
            wall([p,q],4.83,10.31,0xc5bba6,2)
            ribs(p,q,.194,10.36,6.91,0xb1a690,.51)
        cap(core,10.31,0xdddcd2,5)
        strip(core,.301,10.31,10.79,0xcbc5bd,1,False,True)
        for x in [-72.4,-58.41,-45.12]:
            strip([(x,-36),(x-3.6,4)],.189,10.313,10.43,0xaca99d)
        box(-61.9,-47.76,2.896,32.41,13.66,5.47,0xaa9f8e,1,True)
        box(-61.9,-47.76,5.742,32.96,14.13,.219,0xccc7b9,5)
        cap(rect(-92.9,-12,16.28,42),.17,0x7e817f,10)
        for i in range(12):
            y=34+3.05*i
            box(-19.98,y,1.31,.103,.095,2.23,0x927b58,10,True)
            box(-19.97,y,2.02,.05,.98,.77,0xd0b282 if i%3 else 0x8caa99,7)
    rotateSite(-61.1,48.94,.038,parking,3,13,.178)
    rotateSite(-92.8,-12.48,0,parking,1,11,.17,98)
    for i in range(11):
        x,y=-10.614-.026*i,-57.8+12.07*i
        rotateSite(x,y,pi,home,9.96,[9.72,10.44,9.78][i%3],2 if i%3 else 3,i)
    for i in range(7):
        x,y=-32.37-.412*i,-56.11+12.38*i
        rotateSite(x,y,.021,home,11.61,10.728,3 if i in [1,2,5] else 2,i+13)
    for i in range(3):
        rotateSite(-48-i*13.2,16.9,pi/2,home,9.63,11.74,2,i+21)
    for x in [-72,-63,-53]:rooftop(x,-46.75,5.852,4.71,5.77,1.84)

def underShop(openStore):
    # One bay between two existing rail supports. Project the shopfront
    # and valances toward the street, under an independent concrete top.
    part('Cafe' if openStore else 'Outlet')
    cream,frame,window=0xe4e0d6,0x343e41,0xb3bfbe
    if not fine:
        if not openStore:
            box(-3.24,0,2.776,5.91,15.92,5.24,0x9c9288,1,True)
        for d in [-1,1]:
            box(-.586,d*7.43,2.878,1.146,1.142,5.445,cream,1,True)
            if openStore:
                box(-.313,d*4.08,.572,.254,5.33,.817,0x6c5f52,2,True)
            else:
                box(-.109,d*4,2.42,.338,5.651,4.49,cream,2,True)
                box(.056,d*4,2.082,.093,4.933,3.664,0x777670,8,True)
            box(-3.53,d*7.93,2.754,6.6,.107,5.215,cream,1,True)
        if openStore:
            box(-.62,0,2.602,.128,13.96,4.78,window,7,True)
            box(-3.592,0,5.294,6.833,14.853,.786,0x55483c,5)
            for j in [-6.74,-5.38,-3.92,-2.61,-1.39,1.39,2.61,3.92,5.38,6.74]:
                box(-.475,j,2.504,.23,.094,4.69,frame,10,True)
            for j in [-4.11,4.11]:
                box(-1.993,j,1.168,.864,3.047,1.941,0x946d53,2,True)
            box(-1.3,0,2.571,.538,3.185,4.74,0x7c8c87,6,True)
        else:
            box(-.182,0,2.394,.427,2.44,4.421,frame,8,True)
            box(.042,0,1.928,.125,2.03,3.414,window,6,True)
        # Cantilevered white canopy, flat and black friezes, light strip.
        box(-.035,0,4.521,.288,14.956,.743,frame,10)
        box(.756,0,4.944,2.1,15.298,.153,0xd7ceba,10)
        box(1.74,0,4.951,.138,15.36,.231,0xc5bbb0,10)
        box(1.58,0,4.836,.141,14.99,.071,0xf6e9ce,7)
        box(-.66,0,5.492,1.42,15.975,.773,cream,1)
        for t in [-6,-3,3,6]:beam((-.14,t,5.68),(1.67,t,5.04),.062,.062,0x707068)
    else:
        if openStore:
            for y in [-1.169,1.169]:
                box(-.374,y,2.309,.092,.081,4.207,0x433e36,10,True)
                box(-.311,y,1.541,.144,.075,.8,0xc9aa77,10)
            for y in [-5.1,-2.7,2.7,5.1]:
                box(-.331,y,3.743,.274,2.24,.097,0x3d352f,10)
            for side in [-1,1]:
                box(.38,side*7.103,.946,.711,.79,1.554,0x966e54,2,True)
                solid(ellipse(.389,side*7.1,.402,.465,8),1.703,2.211,0x517342,13,0x62904c,True)
        for d in [-1,1]:
            for j in [-1,1]:
                box(.074,d*1.44+j*.37,4.523,.097,.554,.302,0xf8dd93,7)
            box(1.406,d*6.272,2.556,.137,.146,4.798,frame,10,True)

def arcade():
    for opened in [False,True]:underShop(opened)
    part('Lintel')
    if not fine:
        # Height 1. The upper spandrel fits the variable 3-7 m gap
        # between the shop cornice and the sloping railway deck.
        box(-.803,0,.5,1.853,16,1,0x897f72,8)
        box(.163,0,.56,.194,16,.736,0xb7ac9d,1)
        box(.218,0,.148,.326,16,.072,0xd4cbae,10)
        for y in [-7.1,-3.56,0,3.56,7.1]:box(.291,y,.564,.086,.16,.74,0xaaa096,10)
    else:
        for y in [-7.72,7.72]:box(.333,y,.526,.148,.14,.945,0x727674,10)
    part('Arcade')
    if not fine:
        box(0,0,.064,20,17,.17,0xb1ac9f,11,True)
    part('Brick')
    if not fine:
        box(0,0,-.718,.216,16,1.438,0x8d4f3d,1)
        for h in [-1.407,-.056]:box(0,0,h,.605,16,.121,0x8a4334,10)
        for j in range(-7,8,2):box(0,j,-.762,.531,.119,1.302,0xb3705f,10)
    else:
        for j in range(-6,7,2):
            beam((-.086,j-.86,-.15),(-.086,j+.86,-1.27),.123,.069,0x743d31)
            beam((.096,j-.86,-1.27),(.096,j+.86,-.15),.123,.069,0x743d31)
