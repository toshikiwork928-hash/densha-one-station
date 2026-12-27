"""The 2F walk from the SkyO exit to Parks. XY measured from s=9950.

Separate from the parking floor at the railway edge. The first two spans
land on either side of the mapped entry lane under the concourse. The
ending polyline at the south follows the traced corners of the mall.
"""

def deckEnd(u,v):
    x,y=parkXY(u,v)
    return ((x+375)*cos(.75)+y*sin(.75)-375,
            9419.908+375*.75-9950-(375+x)*sin(.75)+y*cos(.75)+.016)

def approachRoom():
    # In the shadow of the existing car deck. Its supports at X=-30.10,
    # -46.90 and their capitals are independent of this two-storey skin.
    pts=rect(-38.31,-20.4,12.89,39.4)
    for a,b in sides(pts):
        for i in range(2):
            bottom=(.147,5.26)[i]
            room(a,b,bottom,(5.19,9.01)[i],.41,.79,0x978779,0xcae5dd,3.83)
        wall([a,b],5.19,5.26,0x645956,10)
    cap(pts,9.01,0x777776)
    # The side door bridges the small ventilation slot next to the
    # garage. Keep both ends between its existing piers.
    for y in (-24.51,-9.05):
        solid(rect(-46.81,y,4.09,10.4),4.77,5.26,0x9b9281,1,0xcfc4ae)
        for side in [-1,1]:
            box(-46.8,y+side*5.13,5.81,4.11,.121,1.09,0x839795,14,True)
            box(-46.8,y+side*5.13,6.39,4.14,.151,.111,0x6e7572,10,True)
    # At the exit, a round stair enclosure, recessed glass frontage,
    # horizontal fascia and columns set back from the promenade.
    rot=ellipse(-43,18.97,8.57,11.71,24)
    for i,(a,b) in enumerate(sides(rot)):
        wall([a,b],5.26,6.25,0xdcd7cd,1)
        room(a,b,6.25,9.8,.18,.38,0x7b817e,0xbcd5da,3.3,False)
        wall([a,b],9.8,14.21,0xebe6dd,1)
        if i%3==2:beam((*a,6.07),(*a,9.83),.155,.174,0x727978)
    cap(rot,14.21,0xbfc1bb,5)
    strip(rot,.22,14.21,14.66,0xcccac0,10,loop=True)
    cap(ellipse(-43,18.97,6.96,9.83,20),14.25,0x94b6b7,14)
    for x in [-56.79,-44.4,-31.24]:
        box(x,41.06,8.4,.58,.62,6.28,0x444b4f,10,True)
    box(-46.68,43.21,11.64,32.52,9.1,.551,0x818584,10)
    box(-46.68,43.15,11.98,32.31,9.05,.21,0xc7c5bb,5)
    strip([(-30.93,2.34),(-30.93,44.82)],5.29,9.87,10.35,0x606967,10,True)
    for i in range(10):
        y=4.11+i*3.913
        box(-30.68,y,7.59,.44,.42,4.66,0x556269,10,True)

def deckCanopy():
    # Northward extension of the roof over the western route. The
    # repeated cantilever arms are normal to the *curved* walking axis.
    previous,end=deckEnd(702,1182),deckEnd(731,1237)
    # Leave a narrow expansion joint normal to the existing canopy.
    start=along(previous,end,length(previous,end)+.135)
    shoulder=along(previous,end,length(previous,end)+2.95)
    line=[start,shoulder,(-84.86,-77.58),(-82.34,-74.11),(-77.1,-66.1),(-69,-57.3),
          (-63.71,-50.31),(-60.26,-42.47),(-58.25,-34.4),(-57.46,-24.83),
          (-57.28,-13.1),(-57.79,-3.47),(-59.95,9.62),(-60.84,20.86),
          (-60.17,31.22),(-59.9,38.54)]
    # The landing canopy is higher than the walk. The two transverse
    # header beams break the span rather than leaving a hanging strip.
    route=[line[0]]
    for p,q in zip(line,line[1:]):
        n=max(1,round(length(p,q)/3.64))
        route.extend(lerp(p,q,(k+1)/n) for k in range(n))
    # Adjacent roof bars now share the bisector at each change of heading.
    runs={t:rim(route,t) for t in [-3.45,-3.39,-1.77,-.04,1.79,3.28,3.34]}
    for i,(p,q) in enumerate(zip(route,route[1:])):
        z=10.23+max(0,3-i)*.471
        a,b=runs[-3.45][i],runs[3.34][i]
        if not fine:
            beam((*a,z),(*b,z),.149,.282,0xc6c6bd)
            # Pale spacers and panes suggest glass while the view of
            # the tiled walk remains open between pairs of roof bars.
            for t in [-3.39,-1.77,-.04,1.79,3.28]:
                r,s=runs[t][i:i+2]
                beam((*r,z+.166),(*s,z+.166-(.471 if i<3 else 0)),.179,.158,0xd0d6d5)
            if i%2==0 and i:
                u=offset(p,q,-.76)
                box(*u,(z+5.736)/2,.32,.32,z-4.784,0xd5d1c5,10,True)
                for v in [a,b]:
                    beam((*u,z-.996),(*v,z-.054),.143,.149,0xabb2ae)
                    beam((*u,z+.477),(*v,z+.22),.104,.099,0x859590)
            if i%3==1:
                r=offset(p,q,1.09)
                box(*r,z-.27,.174,.186,.278,0x6f7372,10)
                box(*r,z-.437,.21,.199,.089,0xffedca,7)
        else:
            for t in [.22,.49,.77]:
                r,s=lerp(a,runs[-3.45][i+1],t),lerp(b,runs[3.34][i+1],t)
                h=z+.08-(.471*t if i<3 else 0)
                beam((*r,h),(*s,h),.073,.133,0x8caaa9,14)
    if not fine:
        strip(rim(line,3.19)[2:],.191,5.279,5.307,0xcbaa64,4)

def walkSteps():
    # Six risers to the 6.1 m garden floor. The end of the deck is
    # slightly oblique. Use the full traced polygon for the top landing.
    a,b,c=deckEnd(779,1226),deckEnd(719,1246),deckEnd(660,1253)
    if not fine:
        solid([a,b,c,(-72.57,-81.56),(-92.69,-81.56)],5.26,6.1,0xbfa78a,3,0xd8c7b2,True)
        for i in range(5):
            z=5.96-i*.14
            box(-82.63,-81.38+i*.37,(z+5.26)/2,20.12,.37,z-5.26,0xcab79d,11,True)
        for x in [-92.61,-86.22,-79.85,-72.67]:
            for j in range(3):
                beam((x,-81.83+1.16*j,6.1-.36*j),(x,-81.83+1.16*j,7.04-.36*j),.088,.095,0x7d7874)
            beam((x,-81.89,7.07),(x,-79.49,6.34),.102,.101,0x74614e)
    else:
        for i in range(5):
            box(-82.63,-81.23+i*.37,5.973-i*.14,20.01,.048,.024,0x5e5750,10,True)

def approach():
    part('Approach')
    a,b,c=deckEnd(779,1226),deckEnd(719,1246),deckEnd(660,1253)
    outer=[a,(-90.91,-76.7),(-80.91,-61.2),(-71.93,-51.41),(-66.7,-42.3),
           (-64.72,-32.38),(-64.13,-15.17),(-64.79,-2.22),(-68.32,16.53),
           (-68.19,28.61),(-66.76,36.72),(-62.04,46.32)]
    inner=[c,(-67.6,-76.41),(-60.89,-66.3),(-54.43,-52.41),(-48.86,-38.78),
           (-48.86,1.21),(-27.18,1.21),(-27.18,44.9),(-33.71,51.33),(-39.47,49.14),(-56.41,49.14)]
    if not fine:
        z=5.26
        slab=outer+[(-61.12,47.08)]+inner[::-1]+[b]
        solid(slab,4.65,z,0xa59987,1,False)
        cap(slab,z,0xd5c6b3,11)
        # Two clear spans over s=9883.9. No posts, trees, steps or
        # loading booths intrude into the entry lane below.
        for x,y,w in [(-83,-76,9.4),(-67,-54,8.12),(-59.33,-41.71,8.24),
                      (-56.43,-27,8.87),(-56.86,-11.34,9.87),(-58.44,5.16,11.24),
                      (-60.28,19.04,11.72),(-60.12,34.41,8.17),
                      (-39.14,6.24,11.04),(-40.74,22.97,13.73),(-41.61,37.64,12.47)]:
            box(x,y,2.23,1.31,1.17,4.43,0xb5ae9f,1,True)
            box(x,y,4.21,w,1.75,.91,0xbeb8a9,1)
            box(x,y,.591,1.51,1.38,.981,0x857e6c,3,True)
        for path in [outer[1:],inner[1:5],*[[(-48.86,u),(-48.86,v)] for u,v in
                     [(-38.78,-29.68),(-19.34,-14.22),(-3.88,1.21)]]]:
            strip(path,.31,5.26,5.79,0xb9a78a,3)
            strip(path,.175,5.79,6.375,0xb1d1d2,14)
            strip(path,.21,6.372,6.48,0x758382,10)
        for p,q in [(outer[0],outer[1]),(inner[0],inner[1])]:
            u=lerp(p,q,.037)
            beam((*u,7.31),(*q,6.437),.174,.127,0x7b8078)
            beam((*u,6.82),(*q,5.937),.122,.123,0x878e8d)
            for i in range(4):
                v=lerp(u,q,i/4)
                beam((*v,5.26),(*v,7.33-.218*i),.101,.107,0x838987)
        for j in range(12):
            y=1.85+3.84*j
            cap(rect(-38.43,y,21.67,.108),5.275,0xc9b49f,11)
        approachRoom()
        for i,(x,y) in enumerate([(-65.46,-48.73),(-62.3,-36.27),(-62.11,-23.23),
                                  (-62.41,-8.7),(-64.63,5.37),(-65.86,17.91),(-65.33,30.47)]):
            solid(ellipse(x,y,1.19,2.43,12),5.26,5.96,0xc5ac8d,3,0x61704b,True)
            for t in (-1,0,1):
                foliage('Approach',x,y+t*1.31,5.96,1.12+.13*(i%3),.845,'Bush')
        for x,y in [(-53.83,-22.24),(-52.71,-4.92),(-54.84,10.78)]:
            solid(ellipse(x,y,1.61,1.61,12),5.26,5.77,0x756b59,3,0x7d6948,True)
            foliage('Approach',x,y,5.77,3.65,1.59)
    deckCanopy()
    walkSteps()
    westCourt()

def waitingTaxi(paint):
    car(0,0,.092,1,paint)
    if not fine:
        # Parked, entirely in the inset bay, rather than vehicles in a
        # traffic simulation. Separate wheels and an illuminated roof lamp.
        for x in [-1.38,1.33]:
            for d in [-1,1]:
                y=d*.878
                circle=[(x+.313*cos(i*pi*.25),.403+.313*sin(i*pi*.25)) for i in range(8)]
                def tyre(a,b):
                    return [(a[0],y+.077*d,a[1]),(b[0],y+.077*d,b[1]),
                            (b[0],y-.077*d,b[1]),(a[0],y-.077*d,a[1])]
                for a,b in sides(circle):
                    face(tyre(a,b)[::d],0x292b29,10)
                    face([(x,y+d*.078,.403),(b[0],y+d*.078,b[1]),
                          (a[0],y+d*.078,a[1])][::d],0x373839,10)
                box(x,y+d*.083,.406,.297,.047,.258,0xb7bbb0,10)
        box(-.184,0,1.635,.39,.73,.161,0xf9e6b3,7,True)
        box(-.184,0,1.765,.26,.57,.137,0xe9eee2,10,True)
        for side in [-1,1]:
            box(.015,side*.893,.855,3.64,.038,.058,0xabbfbe,10)
            box(-.238,side*.912,.632,.514,.033,.239,0xdbdecf,10)
            box(1.033,side*.953,1.099,.196,.224,.109,0x303535,10)

def westCourt():
    # The avenue along the west face leads past the taxi stand. Curb
    # flare and tree line are seen from the Osaka Taxi Center's photo.
    # The highway and the street and its markings use their own meshes.
    if not fine:
        paving=[(-88.41,-58.22),(-85.91,-23.46),(-86.91,19.84),(-83.52,27.51),
                (-83.51,73.32),(-87.14,78.61),(-86.44,92.24),(-82.1,99.52),
                (-65.56,99.52),(-65.46,52.27),(-57.45,48.19),(-27.18,47.02),
                (-27.17,-55.76),(-61.45,-55.88),(-65.21,-58.22)]
        cap(paving,.146,0xb9b3a5,11)
        cap([(-55.04,-78.11),(-27.18,-78.92),(-27.18,-54.41),(-55.2,-54.61)],.127,0xb9b3a5,11)
        strip([(-78.11,-54),(-78.57,-13.77),(-77.31,21.84),(-77.31,83.35),(-75.86,94.6)],.283,.145,.176,0xc7ae76,4)
        for i in range(23):
            y=-50.13+6.16*i
            cap(rect(-72.65,y,19.31,.18),.168,0xa09e95,10)
        bay=[(-90.5,11.11),(-83.13,27.68),(-83.13,72.06),(-91.61,87.23)]
        cap(bay,.091,0x535655,10)
        strip(bay[1:3],.41,.093,.24,0x8f8f85,1)
        strip([(-89.87,12.51),(-86.96,28.11),(-86.96,72.93),(-90.6,83.71)],.111,.094,.118,0xece5d9,10)
        for i in range(8):
            cap(rect(-85.22,27.76+i*6.33,3.34,.121),.121,0xd8d4c9)
        for t in [31.91,52.86,73.82]:
            box(-81.97,t,1.927,.103,.116,3.61,0x484c4b,10,True)
            box(-81.97,t,3.42,.744,.171,.97,0xe4e4d8,10)
            for d in [-1,1]:
                box(-81.97,t+d*.096,3.49,.562,.045,.136,0x576766)
                box(-81.97,t+d*.104,3.24,.442,.047,.168,0x435156)
        for k,(x,y) in enumerate([(-83.69,-49.72),(-82.42,-36.53),(-82.29,-20.4),
                (-83.31,-.95),(-82.02,16.4),(-81.06,28.08),(-81.12,40.18),
                (-81.13,57.31),(-81.17,71.42),(-81.29,84.83),(-78.2,94.62)]):
            solid(rect(x,y,2.76,3.72),.15,.231,0x8a7a6d,3,0x74624d,True)
            foliage('Approach',x,y,.23,6.74+.66*(k%3),2.49)
        for i in range(8):
            y=-51.1+i*18.78
            box(-73.92,y,4.321,.116,.118,8.35,0x646360,10,True)
            box(-74.46,y,8.51,1.217,.147,.12,0x6d706f,10)
            box(-75.02,y,8.4,.527,.312,.106,0xffedc6,7)
        # Tiled verge below the structure. The low stores follow the
        # access ramp but leave the junction and the sight line open.
        for i in range(5):
            y=-49.33+i*10.91
            box(-34.72,y,2.17,7.24,10.76,4.02,0x958d7f,1,True)
            room((-38.41,y+5.26),(-38.41,y-5.26),.167,3.72,.18,.66,0x70797b,0x9ab9c8,2.76,False)
            box(-38.87,y,3.93,1.47,10.829,.331,0x8d8982,10)
            box(-39.64,y,3.79,.122,10.43,.471,[0x9d6846,0x95645b,0x526a63][i%3],10)
    else:
        for a,b in [(-51.44,-38.61),(-33.33,-9.82),(2.31,14.21),(33.08,37.76),
                    (59.91,63.14),(75.11,79.09)]:
            x=-80.74 if a>20 else -84.49
            n=max(1,math.ceil((b-a)/2.36))
            for i in range(n+1):
                box(x,a+(b-a)*(i/n),.611,.078,.078,.959,0x414741,10,True)
            for z in [.38,.728,1.031]:
                box(x,(a+b)/2,z,.066,b-a,.068,0x49504a,10)
    for i,paint in enumerate([0x2c3237,0x232b2e,0xeceae0,0x323132,0x253742]):
        rotateSite(-85.12,30.83+6.33*i,-pi/2,waitingTaxi,paint)
