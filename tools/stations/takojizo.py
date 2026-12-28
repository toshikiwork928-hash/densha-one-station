"""Takojizo. Ground station with separate east and west gates at the south end."""
court = .15
back = 8.6
joins=((73.1,76.4),(86.21,89.42))
crossing_posts=(-69,-61,-53,-47,-39,-33,-27,-19,-13,-5,1,9,15,23,29,37,43,51,57,63,71,79,85,93,99)

def tako_roof():
    part('TakoBents')
    start,end=-69.6,100.5
    edge=3.992  # Keep eave trim, beam ends and paint outside the 1.90 m upper gauge.
    if not fine:
        kit['flashing']=[start,end,4.90,4.80,.33]
    def top(x):return 4.80-(x-4.90)*.056
    for side in (-1,1):
        for i in range(21):
            q=start+(i+.5)*8.1
            if not fine:
                # Leave a band for the removable flashing, pierced at the route's actual poles.
                for a,u in ((edge,4.57),(5.23,8.74)):
                    beam((side*a,q,top(a)),(side*u,q,top(u)),8.099,.104,tin,5)
                for x in (4.092,5.812,7.016,8.258):
                    b(side*x,q,top(x)-.109,.087,8.097,.117,0xaaa699,10)
                for x in (edge+.005,8.72):
                    b(side*x,q,top(x)-.072,.085,8.099,.286,0xb2b0ab,10)
            else:
                b(side*(edge-.021),q,top(edge+.005)-.161,.065,8.086,.071,0x767475)
                b(side*7.48,q,4.484,.061,8.09,.074,0x525251)
                for dq in (-2.065,.030,2.070):
                    beam((5.376*side,q+dq,4.709),(8.56*side,q+dq,4.521),.041,.032,iron)
        for q in crossing_posts:
            x=8.313*side
            if not fine:
                obstacle('fork-post',x,q,.308,.317)
                b(x,q,level+.11,.302,.312,.22,stone,10)
                post(x,q,level+.21,4.394,.155,.168,0xddd9c7,10)
                for dx in (-.079,.079):post(x+dx,q,level+.225,4.37,.033,.218,0xcdc8b7)
                # The front brace rises away from the walking band. Return brace along the bay.
                beam((x,q,3.674),(side*7.053,q,4.287),.144,.148,paint)
                beam((side*(edge+.035),q,4.531),(8.692*side,q,4.268),.153,.189,0xccc8ba,10)
                for d in (-1,1):
                    beam((x,q,3.664),(x,q+d*1.026,4.322),.118,.122,paint)
                b(x,q,3.721,.256,.244,.208,0xccbfad,10)
                b(x,q,level+.298,.238,.212,.114,0xb1ab97)
            else:
                beam((side*(edge+.046),q,4.437),(8.627*side,q,4.173),.221,.043,0x989581)
                for dq in (-.119,.119):
                    b(x,q+dq,3.747,.151,.015,.151,0x968b75)
                b(x-.109*side,q,3.052,.037,.286,.598,white)
                b(x-.132*side,q,3.242,.019,.246,.063,blue)
        for i in range(len(crossing_posts)-1):
            q=(crossing_posts[i]+crossing_posts[i+1])/2
            lights(side*6.18,q,4.328,1.98)
            if not fine:
                for dq in (-.61,.61):
                    post(6.18*side,q+dq,4.34,4.69,.032,.032,alum)
        # Longitudinal openings are in the rear fence only. Slab and platform edge stay intact.
        for a,u in ((-110,joins[0][0]),(joins[0][1],joins[1][0]),(joins[1][1],110)):
            x=8.546*side
            if not fine:
                obstacle('back-rail',x,(a+u)/2,.101,u-a)
                b(x,(a+u)/2,level+.172,.099,u-a,.344,0xaaa79d,10)
                b(x,(a+u)/2,level+1.214,.071,u-a,.061,0xbebcab)
                b(x,(a+u)/2,level+.55,.046,u-a,.292,0x989c95,10)
            n=math.ceil((u-a)/(1.824 if not fine else .396))
            for j in range(n):
                q=a+(j+.5)*(u-a)/n
                post(x,q,level+.304,level+1.202,.063 if not fine else .03,.079 if not fine else .032,paint)
        for a,u in ((-68,-37),(-25,6),(22,50),(58,71)):
            x=8.658*side
            if not fine:
                b(x,(a+u)/2,3.363,.094,u-a,1.253,0xd4cfc1,1)
                for z in (2.774,3.927):
                    b(8.595*side,(a+u)/2,z,.036,u-a,.053,alum)
                for q in (a+.033,u-.033):
                    post(x,q,1.46,4.438,.083,.065,paint)
        # Thin warning colour inside the existing white border. No change to the tactile row.
        if not fine:
            b(side*edge,0,level+.012,.147,219.96,.008,0xb64248)
        elif fine:
            for q in range(-109,110,10):
                for j in range(4):
                    b(side*edge,q+j*.18,level+.019,.087,.084,.005,paint)

def approach(side):
    part('TakoEastWay' if side>0 else 'TakoWestWay')
    a,u=joins[0]
    c,d=joins[1]
    x=side*11.579
    if not fine:
        span(min(side*8.6,side*12.411),max(side*8.6,side*12.411),a,u,ground_seat,level,0xb4aca0,10)
        span(min(side*8.6,side*10.66),max(side*8.6,side*10.66),c,d,ground_seat,level,0xbab3a2,10)
        # A constant-grade brick-red accessible path with continuous rails.
        beam((x,u,level-.065),(x,92.87,court-.065),1.567,.128,0xae3d36,10)
        for dx in (-.815,.815):
            railing((x+dx,u,level),(x+dx,92.87,court),1.025,0xa5aaa6,1.88)
        for q in (a+.474,u-.245):
            b(side*10.53,q,level+.012,3.426,.322,.024,yellow)
        railing((8.674*side,a,level),(12.368*side,a,level))
        railing((12.368*side,a+.051,level),(12.368*side,u-.033,level))
        railing((8.667*side,u-.016,level),(10.72*side,u-.016,level))
        railing((10.555*side,c,level),(10.555*side,d,level))
        railing((10.481*side,c,level),(8.69*side,c,level))
        for q in (c+.31,d-.303):
            b(9.617*side,q,level+.012,1.68,.335,.024,yellow)
        span(min(side*8.63,side*12.51),max(side*8.63,side*12.51),91.52,99.64,ground_seat,court,0xaca79e,11)
        b(side*9.635,96.016,court+.009,.327,7.14,.018,yellow)
        b(side*10.707,93.53,court+.01,1.89,.295,.021,yellow)
        b(side*11.545,93.06,court+.012,1.411,.315,.024,yellow)
        b(side*10.604,98.226,court+.012,2.44,.32,.024,yellow)
        # Rain cover on the two access paths. Keep the sightline over the railings.
        roof,thickness=4.464,.124
        b(side*10.59,84.736,roof,3.662,21.27,thickness,0x74716a,5)
        for q in (74.61,81.11,87.04,93.705):
            post(side*12.492,q,ground_seat,4.407,.141,.154,paint)
            b(side*10.557,q,4.309,3.99,.143,.183,0xd9d2bf)
            beam((side*12.492,q,3.712),(side*11.617,q,4.217),.116,.112,paint)
        b(side*12.395,84.736,4.367,.133,21.27,.329,0xc3beb4,1)
        for q in (77.26,85.621,91.445):lights(side*10.164,q,4.198,soffit=roof-thickness/2)
        # Guard the outside edge of the lower path, leave the office threshold open.
        railing((side*12.45,92.96,court),(side*12.45,94.59,court))
        if side<0:
            # Only the west drawing shows toilets serving the paid area.
            span(-15.67,-12.622,87.22,94.45,ground_seat,3.32,0xd0cdbd,0)
            b(-14.123,90.82,3.419,3.551,7.66,.234,0x797871,5)
            b(-14.48,94.49,1.32,1.47,.083,2.45,iron)
            b(-14.48,94.553,2.832,1.471,.078,.523,white)
            label('wc',-14.48,94.602,2.832,1.417,.499)
    else:
        for q in (75.25,77.515,81.73,88.243,92.12):
            b(side*10.588,q,4.341,3.492,.05,.063,0xaaa79d)
    steps((9.602*side,91.71,court),(9.602*side,d,level),1.669,8,0xb0ad9f,yellow)

def tako_east():
    part('TakoEast')
    x=11.981
    if not fine:
        span(8.655,14.671,99.64,104.68,ground_seat,court,stone,11)
        span(8.811,14.743,104.68,106.156,.005,.123,0x97958f,11)
        span(11.969,14.603,95.427,102.626,court,3.091,0xe6dfc9,0)
        b(11.966,99.047,1.646,.099,3.46,1.155,leaf,6)
        span(8.646,8.89,99.83,104.077,court,3.087,0xc6bfb0,0)
        for s in (-1,1):
            cx=x+s*2.16
            post(cx,104.269,court,3.077,1.031,.505,0xe5dfc8,0)
            post(cx,104.53,.77,2.509,.382,.029,0x9fa397,6)
            for j in range(11):
                b(cx,104.553,.774+j*.173,.409,.028,.019,white)
            b(cx,104.554,1.64,.019,.027,1.741,white)
        b(x,100.086,3.205,5.511,9.113,.27,0xd0c6ad,1)
        b(x,104.564,3.316,6.529,1.128,.398,0xe3ddc2,10)
        b(x,104.626,3.542,6.581,1.161,.057,0x746758)
        label('east',x,105.138,3.324,2.71,.351)
        for s in (-1,1):
            # Gabled canopy visible above the straight concrete lintel.
            beam((x,100.164,4.33),(x+s*2.848,100.164,3.378),9.355,.122,0x964a36,5)
            beam((x,104.848,4.284),(x+s*2.455,104.848,3.47),.092,.117,0xf6e9c7)
        panel([(x-2.714,104.319,3.321),(x+2.714,104.319,3.321),(x,104.319,4.286)],0xb39776,0,(0,1,0))
        b(x,104.619,4.057,.101,.494,.323,paint)
        # Follow the wider gate aisle, then turn to the middle of the glass-block portal.
        span(9.451,9.772,99.585,103.477,court,.17,yellow)
        span(9.451,12.612,103.477,103.791,court,.17,yellow)
        span(11.009,11.331,103.791,104.68,court,.17,yellow)
        span(11.009,11.331,104.68,106.156,.123,.14,yellow)
        b(12.953,102.72,1.295,.789,.322,2.261,0x817462,10)
        b(12.953,102.892,1.53,.605,.035,.521,shadow)
        b(12.939,102.907,1.107,.737,.185,.123,alum)
        for q in (103.261,101.707,97.45):
            lights(10.149,q,3.02,1.461,True)
    else:
        for s in (-1,1):
            for j in (1,2):
                b(x+s*j*.859,104.677,4.019-.285*j,.091,.546,.136,0xe4dbbf)
            for i in range(10):
                for j in (-1,1):
                    b(x+s*2.16+j*.092,104.561,.86+i*.173,.111,.018,.094,0xb9c6c4 if (i+j)%3 else 0xd2dcd3,6)
    gate_line(0,100.891,court,[9.056,10.167,11.129])

# The west building is a one-storey timber structure, approximately 5.5 by 10 m.
# Coordinates are game fit, not a measured survey. Two adjoining gate lanes are
# on the track side. No wall hidden behind a painted front door.
wx,front,centre = -15.0,104.5,99.36
trim,slate,plaster,dado = 0x554c43,0x464c52,0xf0e7d6,0x998d78

def gambrel():
    # Intersecting half-hips. A rising valley separates each pair of roof
    # planes. Vertices on the diagonal are shared, with no doubled roof.
    profile=((0,6.947),(.83,6.437),(1.825,5.753),(3.12,4.405))
    for lengthwise in (True,False):
        for side in (-1,1):
            end=3.12 if not lengthwise else (front-centre+.332 if side>0 else centre-94.166)
            wall=end-(.332 if lengthwise else .37)
            def xyz(u,v,h):
                a,r=(u,side*v) if lengthwise else (side*v,u)
                return (wx+a,centre+r,h)
            norm=(0,side,0) if lengthwise else (side,0,0)
            def edge(t):
                return end-max(0,.83-t)*.678
            if not fine:
                for (a,h),(u,k) in zip(profile,profile[1:]):
                    for s in (-1,1):
                        # A triangle closes a plane which runs exactly to the eave.
                        pts=[xyz(s*a,a,h),xyz(s*a,edge(a),h),xyz(s*u,edge(u),k)]
                        if edge(u)>u+.001:pts.append(xyz(s*u,u,k))
                        panel(pts,slate,5)
                        panel([(x,q,z-.107) for x,q,z in pts],paint,1,(0,0,-1))
                        beam(xyz(s*a,edge(a),h-.034),xyz(s*u,edge(u),k-.034),.117,.143,trim)
                        beam(xyz(s*a,edge(a)+.06,h-.065),xyz(s*u,edge(u)+.06,k-.065),.043,.071,paint)
                panel([xyz(0,edge(0),6.947),xyz(-.83,end,6.437),xyz(.83,end,6.437)],slate,5,(*norm[:2],1))
                beam(xyz(-.83,end,6.404),xyz(.83,end,6.404),.123,.127,trim)
                beam(xyz(0,0,6.963),xyz(0,edge(0),6.963),.125,.117,trim)
                # Gable closure behind the exposed rafter tails.
                for s in (-1,1):
                    pts=[xyz(0,wall,4.37),xyz(s*2.75,wall,4.37),
                         xyz(s*2.75,wall,4.685),xyz(0,wall,4.685)]
                    panel(pts,plaster,0,norm)
                    for (a,h),(u,k) in zip(((0,6.344),(1.003,6.213),(1.77,5.668)),
                                            ((1.003,6.213),(1.77,5.668),(2.75,4.695))):
                        panel([xyz(s*a,wall,4.684),xyz(s*u,wall,4.684),xyz(s*u,wall,k),
                               xyz(s*a,wall,h)],plaster,0,norm)
                if lengthwise:
                    for s in (-1,1):
                        beam(xyz(s*3.105,3.128,4.389),xyz(s*3.105,end,4.389),.124,.128,trim)
            else:
                for u,z in ((0,6.35),(.728,6.28),(1.629,5.727),(2.433,4.96)):
                    for s in (1,-1) if u else (1,):
                        beam(xyz(s*u,wall-.027,z-.083),xyz(s*u,end+.039,z-.083),.128,.194,trim)
                for i in range(1,14):
                    f=i/14
                    for s in (-1,1):
                        v=3.12*f
                        z=next(h+(v-a)*(k-h)/(u-a) for (a,h),(u,k) in zip(profile,profile[1:]) if v<=u)
                        beam(xyz(s*v,v+.033,z+.014),xyz(s*v,edge(v)-.043,z+.014),.025,.019,0x636760)

def glass_strip(side,inside):
    # New abstract fragments. Both faces of the three front / two side transoms
    # are visible, including the clipped corners and a narrow lead border.
    n=2 if side else 3
    origin=102.354 if side else wx
    pitch=.918 if side else .994
    bottom=3.527
    plane=(-17.465 if inside else -17.772) if side else (104.209 if inside else 104.517)
    def pt(u,z,delta=0):
        w=plane+delta*(-1 if inside else 1)
        return (w,origin+u,z) if side else (origin+u,w,z)
    norm=(1 if inside else -1,0,0) if side else (0,-1 if inside else 1,0)
    rng=random.Random(2503+int(side))
    for j in range(n):
        lo=(j-n/2)*pitch+.051
        hi=lo+pitch-.102
        def top(x):return 4.252-max(0,abs(x)-(.443 if n==3 else .28))*.449
        left,right=top(lo),top(hi)
        if not fine:
            pts=[pt(lo,bottom),pt(hi,bottom),pt(hi,right),pt(lo,left)]
            panel(pts,0x455d69,6,norm)
            for a,u in zip(pts,pts[1:]+pts[:1]):beam(a,u,.064,.066,0xc3bbaa)
        # Keep the coloured lights even in the reduced export.
        nx,nz=(7,5) if fine else (4,3)
        colours=((0x646a94,0x3291c6,0x528cca),(0x458348,0x985630,0xe09739,0xb73f38),(0x92bfd2,0xc6b98b,0x6892b6))
        for a in range(nx):
            for r in range(nz):
                colour=rng.choice(colours[min(2,int(3*r/nz))])
                def cell(du,dv):
                    u=lo+(hi-lo)*(a+du)/nx
                    z=bottom+(left+(right-left)*(u-lo)/(hi-lo)-bottom)*(r+dv)/nz
                    return pt(u,z,(-1 if side else 1)*(.019 if fine else .008))
                if fine:
                    panel([cell(.045,.055),cell(.949,.063),cell(.873,.89)],colour,7,norm)
                else:
                    panel([cell(.044,.061),cell(.935,.061),cell(.935,.923),cell(.044,.923)],colour,7,norm)

def ceiling_lamps():
    # Four faceted pendant lamps, located inside the tall entrance hall.
    x,q=wx,102.32
    bronze=0x4a564e
    if not fine:
        beam((x,q,4.686),(x,q,4.789),1.141,1.141,0xd6cbb4,sides=12)
        beam((x,q,4.065),(x,q,4.709),.079,.079,bronze,sides=8)
    for j in range(4):
        a=j*pi/2+.537
        u,v=x+.489*cos(a),q+.489*sin(a)
        if not fine:
            beam((x,q,4.286),(u,v,4.286),.046,.055,bronze)
            beam((u,v,4.057),(u,v,4.334),.037,.037,bronze)
            beam((u,v,3.708),(u,v,4.063),.285,.285,0xffde93,7,6)
            for h in (3.69,4.082):beam((u,v,h-.018),(u,v,h+.018),.346,.346,bronze,sides=6)
        else:
            for i in range(6):
                post(u+.143*cos(pi*i/3),v+.143*sin(pi*i/3),3.69,4.08,.023,.023,bronze)

def brick(x1,x2,q1,q2):
    # Short UV repeats keep each relief tile close to the reference scale.
    h1,h2=court,1.796
    nx=max(1,round((x2-x1)/.59))
    nq=max(1,round((q2-q1)/.59))
    for row in range(3):
        for i in range(nx):
            for j in range(nq):
                b(x1+(i+.5)*(x2-x1)/nx,q1+(j+.5)*(q2-q1)/nq,
                  h1+(row+.5)*(h2-h1)/3,(x2-x1)/nx,(q2-q1)/nq,(h2-h1)/3,
                  0xb8ac97 if (i+j+row)%3 else 0xb3aa99,3)

def tako_west():
    part('TakoWest')
    gambrel()
    for s in (True,False):
        for inside in (True,False):glass_strip(s,inside)
    ceiling_lamps()
    if not fine:
        span(-17.75,-12.25,94.5,front,ground_seat,court,0xb4afa3,11)
        span(-17.75,-12.25,94.5,100.104,court,4.389,plaster,0)
        # Solid cheeks leave three open paths: south portal, west street,
        # and east into the adjacent ticket barrier bay.
        for a,u in ((-17.75,-16.356),(-13.644,-12.25)):
            span(a,u,104.232,front,court,3.225,plaster,0)
            brick(a-.042,u+.042,104.211,front+.018)
        for x in (-17.75,-12.524):
            span(x,x+.274,100.103,101.336,court,3.225,plaster,0)
            span(x,x+.274,103.384,104.231,court,3.225,plaster,0)
            span(x,x+.274,100.104,104.231,3.225,4.386,plaster,0)
        span(-17.75,-12.25,104.232,front,3.225,4.38,plaster,0)
        # Enclose all four sides of the high hall. Keep the two light strips
        # visible from inside as well as through the portal.
        for x in (-17.597,-12.403):
            post(x,102.144,4.383,4.817,.267,4.192,plaster,0)
        for q in (104.367,100.038):
            post(wx,q,4.38,4.819,5.45,.223,plaster,0)
        for x in (-17.381,-12.619):
            b(x,102.13,4.514,.161,4.215,.154,0xc6b9a1,10)
        b(wx,104.146,4.52,4.74,.141,.144,0xbdb199,10)
        # Lift the ceiling in the portion behind the clerestory.
        b(wx,102.142,4.773,4.989,4.066,.098,0xe8dec8)
        for a,u in ((94.5,101.337),(103.384,104.491)):
            brick(-17.834,-17.746,a,u)
            b(-17.822,(a+u)/2,1.809,.111,u-a,.083,0x635851)
        brick(-17.441,-12.559,100.106,100.142)
        b(-13.382,100.291,1.138,1.126,.317,.958,0x9c8a76,10)
        b(-13.382,100.434,1.639,1.28,.323,.084,trim)
        b(-13.421,100.208,2.223,1.23,.129,1.239,glass,6)
        b(wx,100.202,2.126,2.25,.083,1.044,trim)
        label('guide',wx,100.251,2.126,2.13,.943)
        b(wx,104.557,4.846,1.368,.126,.752,0x514e47)
        label('west',wx,104.628,4.846,1.294,.707)
        b(-17.829,99.367,3.916,.144,1.61,.606,trim)
        label('west',-17.911,99.367,3.916,1.556,.555,'W')
        # Side office windows, gable vent, black bars and thin sheet overhangs.
        for q in (96.14,98.974):
            b(-17.781,q,2.211,.109,1.663,1.86,trim)
            b(-17.853,q,2.169,.061,1.534,1.657,leaf,6)
            for dq in (-.507,0,.507):post(-17.891,q+dq,1.353,2.987,.048,.063,0xe2d6bc)
            b(-17.861,q,1.318,.291,1.822,.093,stone)
        for s in (-1,1):
            b(wx+s*.35,104.526,5.624,.356,.067,.526,iron,8)
            b(-17.779,centre+s*.384,5.123,.104,.657,1.021,shadow)
            b(-17.847,centre+s*.384,5.112,.041,.556,.967,0x778b8d,8)
            for h,t,c in ((3.205,.092,trim),(3.294,.116,white),(3.385,.075,0x595449)):
                if s<0:b(-18.126,102.358,h,.936,2.779,t,c,10)
                else:b(wx,104.946,h,3.735,1.073,t,c,10)
        for x in (-16.527,-13.473):
            beam((x,104.579,2.723),(x,105.088,3.184),.067,.068,shadow)
            post(x,104.577,2.65,3.227,.084,.074,shadow)
        for q in (101.29,103.39):
            beam((-17.863,q,2.774),(-18.397,q,3.195),.062,.063,shadow)
        for x in (wx-2.199,wx+2.199):
            b(x,104.602,2.39,.116,.229,.178,shadow)
            b(x,104.759,2.293,.142,.159,.268,lamp,7)
            b(x,104.762,2.443,.212,.221,.085,iron)
        # Public thresholds and grated side door details.
        span(-18.776,-17.75,101.079,103.664,.01,.128,stone,10)
        span(-18.212,-8.68,104.503,105.551,.008,.123,0xb1aca0,11)
        span(-17.75,-10.184,102.201,102.511,court,.171,yellow)
        span(-15.17,-14.83,102.511,104.501,court,.17,yellow)
        span(-15.17,-14.83,104.501,105.551,.123,.14,yellow)
        span(-15.17,-14.83,105.551,106.154,.069,.087,yellow)
        span(-18.776,-17.75,102.201,102.511,.128,.145,yellow)
        span(-19.192,-18.776,102.201,102.511,.067,.085,yellow)
        # Post box under the paired windows.
        post(-18.212,100.201,.04,.862,.102,.114,shadow)
        b(-18.212,100.201,1.031,.469,.647,.68,0xad3025,10)
        b(-18.452,100.201,1.128,.043,.477,.067,shadow)
        b(-18.467,100.201,.972,.055,.221,.125,paint)
    else:
        for s in (-1,1):
            for k in range(5):b(wx+s*.347,104.571,5.401+k*.104,.349,.021,.022,alum)
            for j in range(5):
                b(wx+2.053*s,104.524,.336+j*.282,1.428,.018,.01,0x887d70)
            for i in range(8):
                a=i*pi/4
                a2=a+pi/4
                x=wx+s*1.527
                beam((x,104.763+.166*cos(a),3.015+.145*sin(a)),
                     (x,104.763+.166*cos(a2),3.015+.145*sin(a2)),.027,.027,shadow)
        for q in (96.14,98.974):
            for j in range(8):
                post(-17.938,q-.748+j*.211,1.336,2.356,.022,.022,shadow)
        for q in (94.693,100.81,103.79):
            post(-17.924,q,.17,4.322,.078,.079,0x837467)

def west_gate_bay():
    part('TakoWestGate')
    if not fine:
        span(-12.247,-8.609,99.64,104.5,ground_seat,court,0xada496,11)
        span(-12.268,-8.611,95.136,104.518,3.73,3.933,0xccc8ba,1)
        b(-10.451,104.579,3.844,3.728,.172,.583,0xd8d3c4,1)
        b(-10.451,104.589,4.176,3.802,.208,.118,tin)
        for x in (-12.129,-8.848):
            post(x,104.338,court,3.73,.193,.225,0xe6e2d1,10)
            beam((x,104.343,3.1),(-10.57+(x+10.57)*.62,104.343,3.649),.173,.136,paint)
            b(x,104.341,.283,.258,.31,.266,stone)
        for q in (96.582,99.69,103.627):
            lights(-10.435,q,3.678,1.469,True)
        span(-10.184,-9.865,98.386,104.37,court,.17,yellow)
        b(-10.43,104.533,court+.017,2.639,.325,.035,yellow)
        b(-12.242,98.861,1.626,.117,2.391,1.688,iron)
        b(-12.13,98.86,1.687,.136,2.179,1.241,glass,6)
        b(-12.042,98.905,1.045,.344,2.256,.095,dado)
        b(-12.103,99.281,2.498,.151,1.396,.284,white)
        label('office',-12.02,99.281,2.498,1.334,.235,'E')
    else:
        for q in (97.949,98.721,99.502):
            post(-12.05,q,1.093,2.3,.052,.061,iron)
        b(-10.409,104.666,3.724,3.423,.028,.032,0x9a9184)
    gate_line(0,100.74,court,[-11.615,-10.602,-9.447])

def threshold(side):
    # Small exterior landings only. End before the platform end and leave the
    # rail bed / any crossing untouched. The local street network is separate.
    a,u=(8.633,15.118) if side>0 else (-18.918,-8.633)
    x=11.17 if side>0 else -15
    if not fine:
        span(a,u,104.68,109.05,ground_seat,.069,0x83817c,10)
        span(a,u,106.183,106.355,.068,.079,0x5b5853,10)
        b(x,106.786,.077,.344,1.264,.017,yellow)
        for start,end in ((a+.004,x-.941),(x+.941,u-.004)):
            span(start,end,106.333,106.47,.079,.137,0xb7b4a9,10)
        if side<0:
            span(-19.713,-17.756,94.525,104.68,ground_seat,.067,0x827f78,10)
            span(-19.713,-18.918,104.68,109.05,ground_seat,.067,0x827f78,10)
            span(-19.392,-19.239,94.711,104.364,.067,.079,0xb6afa2,10)
            for dx in (-.41,.41):
                post(-12.281+dx,105.926,.063,.768,.062,.066,0xd4b045)
            b(-12.281,105.926,.784,.877,.068,.072,0xd4b045)
    else:
        for j in range(9):
            b(x-.626+j*.157,106.26,.082,.034,.147,.007,0x9d988a)

def takojizo():
    tako_roof()
    for side in (-1,1):approach(side)
    tako_east()
    tako_west()
    west_gate_bay()
    threshold(-1)
    threshold(1)
