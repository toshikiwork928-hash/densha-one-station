"""North exit of Shin-Imamiya. Two carts on a triangular forecourt
and an original line of coloured fins along the next five spans.
The equipment is between the columns, not on a second pier spacing.
"""

def counterCart(trim,cloth):
    if not fine:
        # X along the counter. The wheels sit on their own axle, with
        # the kiosk lifted off the paving on its two stabilisers.
        box(0,0,.945,4.42,2.18,1.14,trim,8)
        box(0,.989,2.09,4.31,.18,1.39,0x966b49,2)
        box(-1.785,0,2.065,.692,1.83,1.213,trim,8)
        box(0,0,2.765,4.54,2.354,.169,0x444446,10)
        box(.32,-1.177,1.433,3.861,.369,.132,0xc99053,2)
        box(.321,-1.094,2.525,3.84,.105,.325,0xffe587,7)
        for x in [-1.434,2.156]:box(x,-1.042,2.06,.092,.116,1.31,0x55534e,10)
        for x in [-1.946,1.961]:box(x,-.943,.267,.124,.126,.256,0x555458,10,True)
        for v in [-1,1]:
            box(.084,1.073*v,.424,.496,.201,.54,0x292929,10)
        p=[(-1.647,-1.149,2.776),(2.311,-1.149,2.776),(2.311,-2.13,2.566),(-1.647,-2.13,2.566)]
        face(p[::-1],cloth,10)
        face([(x,y,z-.037) for x,y,z in p],cloth,10)
        box(.332,-2.123,2.524,3.981,.121,.148,cloth,10)
    else:
        for i in range(6):
            x=-1.084+i*.548
            box(x,-1.097,.977,.49,.063,.71,[0xdeb763,0xe5dac2,0xb25839][i%3],1)
            box(x,.84,1.71,.45,.135,.468,0xb3a289,7 if i%2 else 6)
            box(x,-1.119,2.511,.331,.046,.217,0x954836 if i%2 else 0x625b4c,10)
        box(-1.892,-1.119,1.864,.433,.091,1.224,0xe9a543,7)
        for x in [-.94,1.812]:
            beam((x,-1.151,1.934),(x,-1.984,2.493),.029,.065,0x52514c)
        # A small chalkboard and a pair of turned stools.
        for x in [-.757,.59]:
            solid(ellipse(x,-1.91,.242,.242,8),.841,.919,0x4a6656)
            box(x,-1.91,.484,.098,.094,.711,0xa2a19a,10,True)
        box(1.798,-2.137,.734,.559,.12,1.126,0xb69879,2,True)
        box(1.798,-2.209,.778,.44,.063,.776,0x48625e,10)

def sankaku():
    part('Sankaku')
    # s=8560. The southern face is open at the passage. The diagonal
    # wall leaves a second, higher opening to the east, towards OMO.
    p=(-5.91,-6.412);q=(25.49,31.016)
    hangers=[6.541+3.204*i for i in range(6)]
    def top(x):return p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0])
    tint=[0xc59562,0xcaa179,0x936552,0x7a9a93,0xb09871,0xd0b88c]
    if not fine:
        floor=[(-6.87,-7.81),(26.172,-7.76),(25.93,33.991),(-6.89,40.289)]
        solid(floor,0,.14,0x868a8c,3,0x82817a,True)
        cap([p,(25.49,-6.412),q],.162,0xa2937b,3)
        strip([p,q],.229,.127,5.443,0xc5ac89,1)
        for i in range(15):
            a,b=[offset(p,q,.129),offset(q,p,-.129)]
            bands(lerp(a,b,i/15),lerp(a,b,(i+1)/15),2.631,5.076,tint[(i*5)%6],2,2)
        box(9.786,-6.36,4.581,31.494,.233,1.704,0xab9a75,1)
        for k in range(11):
            x=-4.393+2.842*k
            box(x,-6.505,4.561,2.714,.115,1.501,tint[(k*7)%6],1)
        strip([(25.48,-6.45),q],.206,4.446,5.441,0x666453,10)
        for a,b in [(-5.89,5.36),(15.68,25.44)]:
            box((a+b)/2,-6.395,1.98,b-a,.181,3.623,0x706957,8,True)
            box((a+b)/2,-6.511,3.343,b-a+.09,.096,.42,0xe7dfc9,1)
        for x in [5.368,15.691]:box(x,-6.416,1.955,.164,.333,3.706,0xf4ebd8,10,True)
        for x,y,h in [(25.49,-6.38,4.58),(25.49,8.055,4.61),(25.49,20.871,4.62)]:
            box(x,y,h/2+.145,.231,.226,h,0xa6a79c,10,True)
        # The stall ceiling sits well below the railway. Cut out the
        # four existing pier shafts and rain pipes from the underside.
        def end(y):return p[0]+(y-p[1])*(q[0]-p[0])/(q[1]-p[1])
        for y1,y2,piers in [(p[1],-2.871,[]),(-2.871,-1.068,[4.333,14.067,23.8]),
                            (-1.068,19.643,[]),(19.643,21.471,[23.8]),(21.471,q[1],[])]:
            a,b=end(y1),end(y2)
            for post in piers+[q[0]+.892]:
                x=post-.892
                ceiling=[(a,y1),(x,y1),(x,y2)]
                if b<x-.001:ceiling.append((b,y2))
                cap(ceiling,5.467,0x635e54,5,True)
                cap(ceiling,5.608,0x888477,5)
                wall([(x,y1),(x,y2)],5.467,5.608,0x8b8177,10)
                wall([(b,y2),(a,y1)],5.467,5.608,0x8b8177,10)
                a=b=post+.892
        box(9.796,-6.385,5.527,31.476,.253,.211,0x655d52,10)
        for x in [4.18,8.86,15.37,19.98]:
            box(x,3.1,5.298,.14,3.614,.121,0xd6ceb3,7)
        for x in [.76,1.992,3.23]:
            box(x,-7.034,1.178,1.192,.943,2.046,0x586a76 if x<1 else 0xe0e1cf,10,True)
            box(x,-7.532,1.581,1.053,.091,.856,0xffc572 if x>3 else 0xd9dfd9,7)
        box(17.95,-6.654,1.706,3.61,.341,2.867,0x434346,10,True)
        box(17.95,-6.837,1.738,3.281,.051,2.512,0xe8cd67,7)
        for x in hangers:
            # Suspended bands sit below the concrete and between piers.
            d=top(x)
            box(x,(d-6.34)/2,5.364,.145,d+6.38,.194,0x5c5046,10)
        for x,y in [(18.48,3.21),(21.38,9.06),(18.36,14.92)]:
            solid(ellipse(x,y,.628,.628,10),.862,.939,0xddd5be,10)
            box(x,y,.508,.135,.141,.727,0x716859,10,True)
    else:
        # Slats act as a screen, leaving room for the vending machines.
        for start,n in [(-5.727,21),(4.067,5),(16.119,2),(20.024,21)]:
            for j in range(n):box(start+.254*j,-6.536,1.712,.107,.111,3.128,0xe3dcca,10,True)
        for x,y in [(18.48,3.21),(21.38,9.06),(18.36,14.92)]:
            for v in [-1,1]:
                box(x+.89*v,y,.599,.476,.484,.107,0xc7cabb,10)
                box(x+1.071*v,y,.781,.106,.478,.412,0xe8dcc5,10)
                for d in [-1,1]:box(x+.89*v,y+d*.18,.352,.324,.046,.415,0x847c6f,10,True)
    theta=math.atan2(q[1]-p[1],q[0]-p[0])
    for x,trim,shade in [(7.77,0xd7d8ca,0xb6452c),(12.516,0x566255,0x369088)]:
        y=top(x)-2.391
        rotateSite(x,y,theta,counterCart,trim,shade)
    colours=[0xffec9c,0xffbc38,0xc83a27,0xffd676,0xfef3d3]
    for i,x in enumerate(hangers[:4]):
        d=top(x)
        count=6+2*i
        for k in range(count):
            if (k%2==1)!=fine:continue
            y=-6.21+(d+5.532)*(k+.49)/count
            z=4.981-.518*math.sin(pi*(k+.292)/count)
            c=colours[(i*4+k)%5];h=.287 if (k+3*i)%3 else .456
            box(x,y,(5.33+z)/2,.042,.048,5.33-z+.144,0x4a3d2d,10)
            turned(x,y,[(z-h,.053,.053,c,7),(z-h+.081,.151,.151,c,7),
                (z-.077,.151,.151,c,7),(z,.071,.071,c,7)],6)
            cap(ellipse(x,y,.054,.054,6),z-h,0x7a5031,10,True)
    if not fine:
        # A light fence to the side road. Keep both neighbours clear.
        for y in [-5.3,-1.44,2.42,6.28,10.14,14.0,17.86,21.72,25.58,29.44]:
            box(25.731,y,.694,.113,.128,1.136,0x414449,10,True)
        for z in [.41,1.137]:box(25.737,12.072,z,.088,34.79,.095,0x534f46,10)
    else:
        for j in range(40):
            box(25.718,-5.09+j*.87,.787,.046,.046,.681,0x605e59,10)

def colourWall():
    part('ColourWall')
    # s=8635. The quoted length of 90 m includes the uprights and
    # reveals. Follow the sloping face instead of bridging the lane.
    supports=[(19.706,0),(18.622,18.714),(17.094,37.429),
              (15.636,56.143),(14.736,74.857),(14.6,93.571)]
    # Two families of interleaved folds. No copied artwork or lettering.
    colours=[0x647981,0xd8b167,0x9b5947,0xdcbc8c,0x627a71,0xd08557,0x5e7376,0x9fabad]
    for j,(s,t) in enumerate(zip(supports,supports[1:])):
        p=along(s,t,1.142)
        q=along(t,s,1.142 if j<4 else 2.617)
        if not fine:
            strip([p,q],.422,.011,11.64,0xa29e91,3)
            strip([offset(p,q,.171),offset(q,p,-.171)],.364,.096,.645,0x716e62,3)
            strip([offset(p,q,.143),offset(q,p,-.143)],.301,9.771,10.073,0xc1bfaf,10)
            a=offset(p,q,.227);b=offset(q,p,-.227)
            for k in range(7):
                m=lerp(a,b,k/7);n=lerp(a,b,(k+1)/7)
                tv=3.932+2.159*math.sin((j*7+k)*.691)
                tw=3.932+2.159*math.sin((j*7+k+1)*.691)
                high=8.644+.613*math.sin((j*7+k)*1.161)
                low=8.644+.613*math.sin((j*7+k+1)*1.161)
                l=(k+j*2)%len(colours)
                face([(*m,.683),(*n,.683),(*n,tw),(*m,tv)],colours[l],1)
                face([(*m,tv),(*n,tw),(*n,low),(*m,high)],colours[(l+3)%8],3)
                face([(*m,high),(*n,low),(*n,9.483),(*m,9.483)],colours[(l+4)%8],1)
            for d in [.19,.74]:
                u=lerp(a,b,d);v=lerp(a,b,d+.095)
                strip([offset(u,v,.033),offset(v,u,-.033)],.135,1.04,2.097,0x4e5553,8)
        else:
            for d in [.033,.452,.951]:
                m,n=lerp(p,q,d),lerp(p,q,d+.009)
                strip([offset(m,n,.253),offset(n,m,-.253)],.157,.644,11.565,0x798284,10)
                for h in [2.71,6.26,9.43]:
                    box(*offset(m,n,.231),h,.248,.349,.091,0xb4b1a8,10)
    # A retaining fence is set forward of the masonry, outside the
    # projecting bearing feet. End the pavement before the kerb.
    line=rim(supports,1.217)
    if not fine:
        a=rim(supports,1.9)
        b=rim(supports,-1.18)
        ribbon(a,b,.145,0x847f74,3)
        strip(a,.241,.017,.187,0xa39c8d,1)
    fencePath(line,1.216,2.671,0x4d615c,.143)
