"""Parks Cinema. Metres along the south face, from the west return.

The letter outlines are original straight strokes, not a tracing of the
retail logo. Use opaque geometry in the two existing Parks meshes.
"""

def cinemaLettering(anchor,word,centre,z,advance,height,front):
    strokes={
        'P':['0009','097997957404'],
        'A':['004990','2373'],
        'R':['0009','097997957404','4490'],
        'K':['0009','0399','4590'],
        'S':['987929070625749392702001'],
        'C':['9879290702207091'],
        'I':['1979','4940','1070'],
        'N':['00099099'],
        'E':['99090090','0474'],
        'M':['0009459990'],
    }
    for j,char in enumerate(word):
        x=centre+(j-(len(word)-1)*.5)*advance
        for i,stroke in enumerate(strokes[char]):
            pts=[(x+(int(u)/9-.5)*advance*.688,z+(int(v)/9-.5)*height)
                 for u,v in zip(stroke[::2],stroke[1::2])]
            left,right=[rim(pts,k*.077*height) for k in (1,-1)]
            for k in range(len(pts)-1):
                face([anchor(u,v,front+i*.008) for u,v in
                      (left[k],left[k+1],right[k+1],right[k])],0xfffae6,15)

def cinemaStone(a,b,start):
    y=start
    # Successive, non-coplanar neighbours, no overlaid hairlines.
    steps=[(.69,0xe0c9ac),(.23,0xbfaa96),(.48,0xe6d9c9),(.86,0xe8cfa4),
           (.15,0xccad88),(.58,0xe7dccc),(.71,0xdbb891),(.47,0xe2cdb5)]
    i=0
    while y<44.2999:
        h,c=steps[i%len(steps)]
        end=min(y+h,44.3)
        bands(a,b,y,end,c,15)
        y=end
        i+=1

def cinemaFace(a,b):
    d=length(a,b)
    dx,dy=(b[0]-a[0])/d,(b[1]-a[1])/d
    def xyz(x,h,p):return a[0]+dx*x+dy*p,a[1]+dy*x-dx*p,h
    return d,xyz

def cinemaEnd(a,b):
    d,xyz=cinemaFace(a,b)
    def board(x,z,w,h,c,depth=.236,i=15):
        strip([xyz(x-w/2,z,depth/2-.013)[:2],xyz(x+w/2,z,depth/2-.013)[:2]],
              depth,z-h/2,z+h/2,c,i,True)
    if not fine:
        wall([a,b],-.41,9.67,0xcdbea7,0)
        cinemaStone(a,b,9.67)
        for x in [7.94,21.11]:
            for z in [14.49,19.63]:
                board(x,z,4.02,4.96,0xb7a898,.19,10)
                for u in [-.933,.933]:
                    for v in [-1.348,1.348]:
                        cx,cy=x+u,z+v
                        # A chamfer and an inset disc share their outer
                        # seam, leaving a narrow daylight reveal.
                        def rimPoint(j,r,t):
                            return xyz(cx+r*cos(j*pi/6),cy+r*sin(j*pi/6),t)
                        for j in range(12):
                            face([xyz(cx,cy,.226),rimPoint(j,.783,.226),
                                  rimPoint(j+1,.783,.226)],0x605954,15)
                            face([rimPoint(j,.783,.226),rimPoint(j,.854,.314),
                                  rimPoint(j+1,.854,.314),rimPoint(j+1,.783,.226)],0x928572,10)
        for i in range(8):
            board(3.04,13.53+i*3.412,2.31,.694,0xb9bfbe,.095,8)
        board(15.37,32.163,8.89,2.954,0x116e9b,.522)
        board(15.37,28.855,8.89,3.296,0x1e6b64,.522)
        cinemaLettering(xyz,'PARKS',15.37,32.085,1.535,1.686,.627)
        cinemaLettering(xyz,'CINEMA',15.37,28.772,1.214,1.362,.627)
        # A changing poster between the intake grilles. Use a garden
        # pattern in our palette, keeping the bracket and lamp arms.
        board(13.47,15.932,6.19,5.646,0xedebde,.391)
        for j,c in enumerate([0x436851,0x72975f,0xb7994e,0x40818c]):
            line=[(10.61,13.313+j*.8),(12.23,13.494+j*.947),(13.42,14.261+j*.832),
                  (15.32,15.93+j*.533),(16.31,16.4+j*.63)]
            for p,q in zip(line,line[1:]):
                face([xyz(*p,.473),xyz(*q,.473),xyz(q[0],q[1]+.433,.473),
                      xyz(p[0],p[1]+.433,.473)],c,15)
        board(d-1.04,5.553,1.982,11.113,0x799682,.33,10)
    else:
        for x in [11.04,13.47,15.9]:
            beam(xyz(x,19.3,.02),xyz(x,19.549,1.52),.106,.09,0x878781)
            beam(xyz(x,19.481,1.47),xyz(x,19.281,1.76),.462,.217,0xdedccf)
        for i in range(10):
            x=1.03+i*3.3
            beam(xyz(x,.003,.041),xyz(x,9.649,.041),.056,.095,0xaf9e8c)
        beam(xyz(.12,9.67,.021),xyz(d-1.991,9.67,.021),.084,.173,0xcabfae)

def cinemaForecourt():
    # Same building datum. Put the street trees in Promenade so they
    # use the tall sidewalk oaks, alongside the trees on the east walk.
    block=cinemaPlan()
    _,xyz=cinemaFace(block[3],block[0])
    def xy(x,p):return xyz(x,0,p)[:2]
    if not fine:
        # The cross street on the down route has the tighter clearance.
        solid([xy(1.43,.04),xy(31.59,.04),xy(31.59,8.41),xy(1.43,6.79)],
              -.08,.136,0xc8bba7,11,base=True)
        strip([xy(1.44,6.714),xy(31.57,8.33)],.151,.114,.189,0xb4ad9d,10,True)
        for x,p,h,r in [(12.44,4.25,9.93,2.86),(23.5,4.21,12.14,3.39)]:
            q=xy(x,p)
            solid(ellipse(*q,1.395,1.395,12),.129,.338,0xada28e,3,0x628343,True)
            foliage('Promenade',*q,.334,h,r)
        post=xy(19.11,7.43)
        arm=(*xy(18.31,10.02),10.118)
        beam((*post,.132),(*post,8.73),.157,.168,0xba7154)
        beam((*post,8.67),arm,.121,.137,0xa36149)
        tip=(*xy(18.19,10.563),10.08)
        beam(arm,tip,.47,.18,0x613e35)
        beam((*arm[:2],10.007),(*tip[:2],9.961),.32,.095,0xf1e1c2,7)
    else:
        for j in range(1,9):
            beam((*xy(1.43+3.35*j,.07),.144),(*xy(1.43+3.35*j,6.632+.18*j),.144),
                 .026,.016,0x9e917d)

def cinemaRail(a,b):
    # The corner turns into an alternating solid screen and steel
    # support. The poster frames sit in front of the lower range.
    if not fine:cinemaStone(a,b,17.8)
    for j in range(9):
        p=lerp(a,b,(j+.114)/9)
        if not fine:
            beam((*p,.068),(*p,10.443),.764,.694,0x74957e)
            beam((*p,7.36),(*offset(p,b,1.253),9.07),.453,.488,0x597e68)
            beam((*p,9.287),(*offset(p,b,1.343),9.287),.487,.469,0x729079)
        else:
            beam((*offset(p,b,.393),.054),(*offset(p,b,.393),9.726),.123,.136,0x9aaa92)
