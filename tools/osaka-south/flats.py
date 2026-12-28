"""Gallery blocks, individual towers, small offices and one broad retail roof."""
def gallery_end(a,front,base,z,height,slab):
    # Enclosed returns on the south end of the white block at Kishinosato.
    # Two half landings. Round the outside corner with four short segments.
    x=-a-1.62;y=front+1.24;z1=z+height*.5
    if not fine:
        ring=[(x-.024,y-1.832),(x+1.918,y-1.832),(x+1.918,y),
              (x+.565,y),(x+.294,y-.064),(x+.092,y-.292),(x-.024,y-.596)]
        solid(ring,z1-.131,z1+.114,slab)
        wall(ring[3:]+[ring[0]],z1+.086,z1+1.095,base,1)
        for i in [0,1]:
            u=x+.563;v=u+2.825
            lo,hi=(z1,z) if not i else (z1,z+height)
            q=y-.871*i
            face([(v,q,hi),(u,q,lo),(u,q,lo+1.111),(v,q,hi+1.111)],base,1)
            face([(v,q,hi+1.111),(u,q,lo+1.111),(u,q-.102,lo+1.111),(v,q-.102,hi+1.111)],slab,10)
            face([(v,q,hi+.083),(u,q,lo+.083),(u,q-.892,lo+.083),(v,q-.892,hi+.083)],base,1)
    else:
        # Two vertical appliance columns on the short gable.
        for k in [-1,1]:
            b=k*1.689+.419
            trim(-2,b,a+.104,z+1.364,1.196,.87,.863,0xe2ded1,0)
            panel(-2,b,a+.557,z+1.39,.834,.654,0xb7baba,8)
            trim(-2,b,a+.129,z+.91,1.36,.984,.092,0x8b9395,10)
            for j in [-1,1]:
                trim(-2,b+j*.545,a-.198,z+.648,.066,.292,.459,SLATE)

def hagi_front(b,top,level,step):
    # Three separate west projections from the PLATEAU outline. The 2015
    # municipal plan shows the entrance and long gallery toward the line.
    # Window pattern, cladding and colour are inferred.
    for j,(x,w,d) in enumerate([(-17.72,5.27,4.0),(-.65,5.98,3.94),(16.48,5.2,4.75)]):
        hi=top+(.891 if j!=1 else 1.962)
        shade=0xb5afa0 if j==1 else 0xe0d9c9
        y=b+d-.15
        if not fine:
            box(x,y-d/2-.404,hi/2,w,d+.808,hi,shade,1,True)
            box(x,y-d/2-.401,hi+.097,w+.156,d+.952,.205,0xc9c9bf,11)
            box(x-w*.241,y+.048,hi/2,w*.272,.129,hi,0x8d8375,2,True)
            for k in range(14):
                z=0 if not k else level+(k-1)*step
                if not k and j==1:
                    panel(1,x+.268,y+.128,1.44,3.286,2.768,0xd9e3df,6)
                    box(x+.254,y+1.047,2.868,4.165,2.296,.188,IVORY,10)
                else:
                    panel(1,x+w*.177,y+.068,z+1.786,w*.331,1.116,0xdfe6df,6)
                    panel(2,y-d*.519,x+w/2+.035,z+1.721,1.187,1.54,0xf2eee8,7)
                    panel(-2,y-d*.628,-x+w/2+.035,z+1.682,1.14,1.56,0xf6f5ec,6)
        else:
            pipe(x+w/2-.105,y+.091,.193,top-.24)
            for k in range(13):
                z=level+k*step
                box(x+w*.177,y+.103,z+1.824,.068,.094,1.159,STEEL)
                box(x+w*.177,y+.109,z+1.213,w*.38,.244,.067,SLATE,10)

def flats(name,w,d,f,body,slab,screen,store=False,high=False):
    part(name)
    a=w/2;b=d/2
    rear=b-1.34
    front=b-1.604
    step=3.044
    level=3.537 if store or high else 3.163
    top=level+(f-1)*step
    bays=max(2,round((w-.8)/4.564))
    width=(w-.752)/bays
    white=name=='Kishi'
    pink=name=='Hanazono'
    opaque=white or pink or name in ('Pearl','Hagi')
    if name=='Hagi':hagi_front(b,top,level,step)
    if not fine:
        box(0,-.163,.109,w-.227,d-1.689,.414,0x88847d,11,True)
        box(0,(front-rear)*.5,top/2+.119,w-.644,front+rear,top-.238,body,2,True)
        # The rear lift and stair core stands proud of the open corridor.
        box(a*.464,-rear-.406,top/2+1.059,2.75,1.744,top+2.30,body,1,True)
        box(a*.464,-rear-.444,top+2.254,2.85,1.821,.158,SLATE,10)
        box(0,-.014,top+.071,w-.304,d-.491,.218,STONE,11)
        for k in [-1,1]:
            box(k*(a-.205),0,top+.312,.136,d-.456,.411,slab)
            box(0,k*(b-.36),top+.312,w-.477,.139,.415,slab)
        for k in [-1,1]:
            box(k*(a-.374),front+.684,top/2,.19,1.479,top,body,2,True)
        if white or pink:
            for j in range(1,bays,1 if pink else 2):
                x=(j-bays/2)*width
                box(x,front+1.466,top*.504,.106,.117,top-.096,0x6c6864,10,True)
                if pink:
                    box(x+.178,front+1.459,top*.504,.195,.14,top-.114,slab,2,True)
        if name=='Silver':
            box(-a*.516,front+1.418,top*.493,1.021,.312,top-.404,0x77868e,1,True)
            box(a-.896,front+1.419,top*.493,.578,.311,top-.412,0x78868a,1,True)
        if name=='Tamade':
            for j in [-1,1]:
                box(j*(a-1.538),front+1.445,4.91,1.233,.45,9.754,body,2,True)
            box(0,front+1.312,3.608,w-2.583,1.152,.316,MORTAR,10)
    for i in range(f):
        z=0 if not i else level+(i-1)*step
        floor=step if i else level
        solidwall=opaque or high and i<=3
        if not fine:
            if store and not i:
                panel(1,0,front+.032,1.653,w-.781,2.598,0xe8f3ec,6)
                for m in range(bays+1):
                    box((m-bays/2)*width,front+.324,1.657,.18,.776,3.36,0x828789,10,True)
                box(0,front+.856,2.966,w-.354,1.55,.249,0xf0e0bc,10)
                box(0,front+1.634,2.938,w-.372,.081,.336,0x9b5339,10)
            elif i:
                # Actual gaps between the sashes, outer screen, slab and parapet.
                box(0,front+.681,z,w-.409,1.436,.202,slab,3)
                mat=0 if white else 2 if solidwall else 14
                color=body if solidwall else screen
                box(0,front+1.337,z+.579,w-.63,.098,1.016,color,mat)
                box(0,front+1.355,z+1.097,w-.613,.144,.058,slab,10)
                if name=='Pearl':
                    for j in range(1,bays,2):
                        panel(1,(j-bays/2)*width,front+1.406,z+.604,width*.87,.76,screen,14)
                for j in range(bays):
                    x=(j+.5-bays/2)*width
                    panel(1,x,front+.041,z+1.171,width-.652,2.055,0xfbfdf7,7 if (j+i*3)%5<2 else 6)
                    if j:box(x-width/2,front+.539,z+floor*.5,.105,1.213,floor-.174,IVORY,1)
                # Inset outside walkway and stair landing on the other side.
                box(0,-rear-.482,z,w-.621,1.261,.171,body,3)
                box(0,-rear-1.041,z+.531,w-.719,.091,.871,slab,1)
                if pink:
                    box(a+.126,front-1.19,z,1.288,4.986,.212,slab,3)
                    box(a+.724,front-1.19,z+.578,.076,4.969,.978,body,2)
                    for k in [-1,1]:box(a+.186,front-1.19+k*2.426,z+.582,1.161,.1,.98,body,2)
            elif not high:
                for j in range(bays):
                    panel(1,(j+.5-bays/2)*width,front+.046,1.613,width*.72,1.748,0xe1ebe8,6)
            else:
                panel(1,0,front+.043,1.595,w-.91,2.537,0xafb7b4,6)
                for j in range(bays+1):
                    box((j-bays/2)*width,front+.446,1.7,.393,1.235,3.407,body,2,True)
            for j in range(bays):
                x=(j+.5-bays/2)*width
                if abs(x-.464*a)>1.87:
                    panel(-1,x,rear+.036,z+1.187,.863,2.197,STEEL,1)
                    panel(-1,x-1.16,rear+.033,z+1.834,.909,1.019,0xf8f7ee,6 if j else 7)
            for side in [-2,2]:
                for j in [-1,1]:
                    panel(side,j*d*.203,a-.29,z+1.78,1.24,1.21,0xf7f4e6,6 if (j+i)%3 else 7)
                panel(side,0,a-.281,z+floor-.246,d-2.794,.231,slab,1)
        else:
            if i:
                for j in range(bays):
                    x=(j+.5-bays/2)*width
                    box(x,front+.066,z+1.173,.044,.072,2.071,0x595957)
                    if not solidwall:
                        for k in [-1,1]:
                            box(x+k*width*.263,front+1.395,z+.557,.032,.048,1.033,0x545961,10)
                    if (i+j)%3==1:
                        unit(x-.28*width,front+.373,z+.104)
                    if (i*2+j)%5==1:
                        for k in [-1,1]:box(x+k*.867,front+.958,z+2.534,.063,.054,.889,IVORY)
                        box(x,front+.941,z+2.12,2.074,.049,.058,0x888882)
            for side in [-2,2]:
                for j in [-1,1]:
                    trim(side,j*d*.203,a-.181,z+2.456,1.6,.344,.117,MORTAR)
            if i%2==0:
                box(a*.464,-rear-1.31,z+1.698,1.164,.085,1.262,0xd2decf,8)
        if white and i<f-1:gallery_end(a,front,body,z,floor,slab)
    if fine:
        for i in [-1,1]:
            pipe(i*(a-.237),-rear+.848,.013,top-.022)
            pipe(i*(a-.647),front+.163,.153,top-.215)
        for i in range(max(2,int(w/4.96))):unit(w*.314-i*1.288,-d*.189,top+.181)
        for i in [-1,1]:
            box(-.2*a+i*.638,-.45*b,top+.801,.071,.069,1.241,0x857d6b)
        box(-.2*a,-.45*b,top+1.306,1.923,1.53,1.192,IVORY,1)
        for j in [-1,1]:
            box(-.2*a,-.45*b+j*.79,top+1.323,1.88,.048,.191,0x757472,10)
        pipe(-.36*w,-d*.28,top+.18,1.23)
        box(-.36*w,-d*.28,top+1.491,.283,.248,.185,0x918b83,10)

def office():
    part('Office')
    w,d=13.8,11.4;a=w/2;b=d/2;h=16.9
    if not fine:
        box(-.065,-.193,.115,w-.514,d-.726,.384,STONE,11,True)
        ring=[(-a+.24,-b+.23),(a-.32,-b+.23),(a-.32,b-1.396),
              (a-1.397,b-.704),(-a+.24,b-.704)]
        solid(ring,.234,h,0xdddbce,1,base=True)
        box(-a+1.613,b-.757,h*.501,2.182,1.158,h-.053,0x8b7664,2,True)
        box(a-2.856,b-.583,1.407,3.09,.411,2.481,0xb6c7c4,6)
        box(a-2.827,b-.301,2.809,3.395,.839,.237,STEEL,10)
        for k in range(5):
            z=k*3.28+1.89
            if k:
                panel(1,.411,b-.668,z,9.39,2.164,0xe9f7f5,6)
                box(.417,b-.493,z-1.261,9.91,.51,.232,0xa39983,1)
            for i in [-1,1]:
                for j in [-1,0,1]:
                    panel(2*i,j*2.96-.46,a-.199 if i==-1 else a-.278,z,2.018,1.788,0xf0f4ea,6 if j!=1 else 7)
                    if i==1:panel(-1,j*3.81,b-.19,z,1.974,1.284,0xf2e9dc,6 if j==0 else 8)
        for j in range(6):box(-4.264+j*1.868,b-.607,9.994,.137,.228,12.847,0x97938c,10)
    else:
        for j in [-1,1]:
            pipe(j*6.211,-b+.164,.195,h-.232)
        for i in range(2):
            box(a-2.657+i*1.382,b-.329,1.238,.071,.095,2.413,0x767875)
    roofbox(w-.325,d-.621,h,0xe1dfd2)

def court():
    # シティーズマーク天下茶屋. From the L-shaped PLATEAU outline: at this
    # rotation the long residential elevations lie to the south and east.
    part('Court')
    ring=[(-24,-17),(24,-17),(24,2),(20,2),(20,18),(7,18),(7,-2),(-24,-2)]
    cream=0xefe8d7; peach=0xb4846c; stone=0xcbbeae
    top=42.14
    if not fine:
        solid(ring,-.081,top,stone,1,top=0xb9b4aa,base=True)
        box(-2,-9.51,1.711,44.08,15.461,3.588,0xb49e83,2,True)
        wall(ring+[ring[0]],top,top+.43,cream,1)
        # Two creamy stacks frame the top two floors of the south frontage.
        for k in [-1,1]:
            for j in [-1,1]:
                box(k*9.76+j*5.67,-17.826,39.422,.263,2.272,6.309,cream,0)
            box(k*9.76,-17.815,42.564,11.584,2.298,.241,cream,0)
        box(12.41,5.523,43.082,6.927,4.217,2.014,IVORY,0,True)
        box(12.41,5.523,44.159,7.045,4.327,.159,MORTAR,10)
        box(-3.435,-4.202,42.92,4.111,4.113,1.675,cream,1,True)
        box(-3.435,-4.202,43.823,4.238,4.263,.169,stone)
        # Retail entrance, plinth and loading side.
        for i in range(10):
            panel(-1,(i-4.5)*4.691,17.267,1.582,4.266,2.508,0xe2e5db,6 if i<7 else 8)
        box(.134,-17.753,3.243,47.903,2.021,.342,peach,3)
        for j in range(5):
            panel(2,-14.187+j*3.336,24.039,1.633,2.827,2.614,0xc0cdce,6)
        box(24.676,-7.566,3.243,2.03,18.79,.342,peach,3)
    for i in range(1,14):
        z=3.446+(i-1)*2.976
        if not fine:
            # Recessed glazing, wraparound balcony, five contrasting bands.
            box(.741,-17.741,z,49.881,1.902,.164,cream,3)
            box(24.788,-7.608,z,1.747,19.123,.162,cream,3)
            box(20.759,9.98,z,1.859,16.069,.156,cream,3)
            for j in range(10):
                x=4.736*(j-4.5)
                panel(-1,x,17.049,z+1.268,3.985,2.209,0xf8f9ef,6 if (i+j)%4 else 7)
                if j%2==0:box(x+2.327,-17.648,z+1.517,.126,1.45,2.901,stone)
            for j,(x,w) in enumerate([(-20.131,8.1),(-9.784,12.406),(0,7.064),(9.784,12.406),(20.754,9.345)]):
                box(x,-18.645,z+.586,w,.105,1.071,peach if j%2==0 else cream,2)
            box(.768,-18.659,z+1.124,49.923,.116,.062,0x696965)
            for x,y,n in [(24,-7.528,5),(20,9.97,4)]:
                for j in range(n):
                    v=(j-(n-1)/2)*3.724+y
                    panel(2,v,x+.041,z+1.24,3.196,2.106,0xe9edf1,7 if (j+i)%4==2 else 6)
                    trim(2,v,x+1.633,z+.586,3.724,.141,1.071,cream if j%3 else peach,1)
                trim(2,y,x+1.637,z+1.128,n*3.724,.162,.063,0x606762)
            for j in range(8):
                panel(1,-21.855+j*3.655,-1.964,z+1.698,2.641,1.17,0xd3d9d6,6)
            box(-8.493,-1.331,z,30.887,1.391,.226,cream)
            box(-8.493,-.724,z+.543,30.827,.129,.901,stone,1)
            for j in range(4):
                panel(-2,-15.356+j*3.868,24.032,z+1.628,2.412,1.247,0xe2e5e6,7 if j%2 else 6)
                panel(1,8.864+j*3.107,18.049,z+1.661,2.54,1.264,0xe0dddf,6)
        else:
            for j in range(10):
                x=4.736*(j-4.5)
                box(x,-17.077,z+1.252,.047,.075,2.21,0x636666)
                box(x,-18.713,z+.612,.045,.043,.958,0x908b85)
            for j in [-1,1]:
                box(j*5.084,-18.003,z+2.174,2.14,.056,.053,0x998d83)
                for k in [-1,1]:
                    box(j*5.084+k*.924,-18.003,z+2.556,.054,.052,.812,IVORY)
    if fine:
        for j in range(7):unit(-20+j*1.271,-5.15,top+.015)
        for j in range(4):unit(17.145,8+j*1.171,top+.015)
        pipe(20.593,17.342,.091,top-.113)
        for j in [-1,1]:pipe(-24.061,-9.527+j*6.736,.013,top-.019)

def market():
    # One-floor commercial building southwest of Tengachaya. The mall on
    # the adjacent block is already drawn by the dedicated station landmark.
    part('Market')
    ring=[(-26,-22),(26,-22),(26,11),(16,22),(-26,22)]
    if not fine:
        solid(ring,-.093,6.648,0xf1ede5,1,top=0xd6d6d3,base=True)
        wall(ring+[ring[0]],6.648,7.143,IVORY,1)
        for p,q in zip(ring,ring[1:]+ring[:1]):
            beam((*p,7.1),(*q,7.1),.266,.237,0x92979a)
        for j in range(8):
            panel(1,-22.866+5.086*j,22.043,1.957,4.729,3.148,0xd6dede,6)
            box(-25.42+j*5.086,22.618,1.89,.246,1.414,3.835,IVORY,2,True)
            panel(-1,-23.19+j*6.535,22.036,4.715,4.571,.957,0xdeeadc,6)
        for j in range(6):
            panel(2,-18.912+j*5.253,26.045,1.943,4.514,3.168,0xbfd5d7,6)
        beam((25.832,10.895,3.883),(15.927,21.748,3.883),2.878,.466,0xb05241)
        box(-4.792,22.795,3.86,41.58,2.464,.448,0xb05241,10)
        box(26.764,-5.38,3.86,2.386,32.663,.448,0xb05241,10)
        for j in range(9):
            box(-23.576+j*5.327,-1.722,6.786,.093,39.63,.238,0xe0e1dc,10)
        for k in [-1,1]:
            box(-14.847,k*9,7.466,11.419,4.692,1.682,0xdad8ce,11,True)
            box(-14.847,k*9,8.384,11.672,4.851,.174,0xadaca7,10)
    else:
        for j in range(8):
            x=12.35-j*2.446
            for k in [-1,1]:unit(x,k*12.169,6.65)
        for j in range(10):
            box(-26.09,-20.437+j*4.516,3.299,.228,.345,6.645,MORTAR,1,True)

def apartments():
    flats('Walk',10.825,9.953,3,0xdac8aa,0xf3efe1,0x827970)
    flats('Mint',15.412,10.633,4,0xe8e0d2,0xecece3,0x879e96,True)
    flats('Gallery',18.821,12.267,6,0xbea18b,0xe7e2d7,0x8a8176)
    flats('Brick',18.462,12.552,8,0xb57c60,0xdcc5b2,0x85736b)
    flats('Pearl',27.951,13.659,7,0xede8da,0xebece5,0x67767b)
    flats('Silver',15.744,10.712,7,0xbabfc3,0xdddcd4,0x839294)
    flats('Ivory',22.115,14.134,11,0xded5c5,0xf0ece1,0x7e8a8f)
    flats('Slab',34.69,14.425,14,0xc6bbae,0xe5e1da,0x777876)
    flats('Tamade',32.16,18.86,20,0xd6c2af,0xfffdf5,0x9cb2ba,high=True)
    flats('Kishi',40.357,18.81,12,0xf4f1ea,0xeceae5,0xc5c3b9)
    flats('Hanazono',51.615,17.544,13,0xe2c6ae,0xf1dece,0xa69285)
    flats('Hagi',48.48,15.7,14,0xd2cbb9,0xe2dfd1,0x81786b)
    court()
    office()
    market()
