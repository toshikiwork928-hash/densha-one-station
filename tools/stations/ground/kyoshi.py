"""NK42. The only station building stands beside track 2 at the Namba end.
The road surface, rubber panels, alarms and working gates belong to crossings.ts.
"""
sky_blue=0x62a8ca
plank=0xc8b398
gable=0xe2d7bf
ky_timber=0x917456

def ky_lamp(side,q):
    x=side*8.217
    if not fine:
        upright(x,q,level,4.621,.101,.112,0xc8cccc)
        b(x,q,level+.3365,.211,.216,.673,paint)
        obstacle('swan-neck',x,q,.218,.219)
        elbow=[(8.217,4.458),(8.177,4.657),(8.047,4.779),(7.821,4.849),(7.356,4.856)]
        for (u,v),(f,g) in zip(elbow,elbow[1:]):
            beam((side*u,q,v),(side*f,q,g),.082,.082,alum,sides=6)
        b(side*7.386,q,4.812,.751,.285,.122,paint)
        fluorescent(side*7.386,q,4.751,.627,True,.082)
    else:
        b(x,q,2.313,.119,.157,.197,iron)
        b(x,q,4.229,.134,.169,.056,0x888685)

def ky_hut():
    part('KyoshiShelter')
    a,e=-68.283,-59.162
    c=(a+e)/2
    # The timber waiting room is open only towards the track. The end cheeks
    # are inset from the platform walk and screened from the crossing.
    if not fine:
        b(8.493,c,2.789,.144,e-a,2.558,plank,1)
        obstacle('hut-back',8.484,c,.177,e-a+.025)
        for j,q in enumerate((a+.073,e-.073)):
            b(7.395,q,2.8105,2.263,.149,2.601,gable,1)
            b(7.383,q,level+.1345,2.32,.216,.269,stone,10)
            obstacle('hut-end',7.391,q,2.372,.358)
            panel([(6.271,q,4.085),(7.349,q,4.479),(8.545,q,4.085)],gable,1,(0,1 if j else -1,0))
            for x in (6.306,8.435):upright(x,q,level,4.122,.127,.18,ky_timber)
        for q in (a+3.012,e-3.01):
            upright(6.315,q,level,4.165,.131,.133,ky_timber)
            b(6.315,q,level+.12,.228,.232,.24,stone)
            obstacle('hut-post',6.315,q,.244,.245)
            for s in (-1,1):
                beam((6.315,q,3.664),(6.315,q+s*.722,4.119),.105,.102,ky_timber)
        for x in (6.317,8.462):
            b(x,c,4.078,.154,e-a+.346,.16,ky_timber)
        pitch(5.271,7.375,a-.478,e+.462,3.935,4.651,.139,zinc,0x78695a)
        pitch(7.375,8.956,a-.478,e+.462,4.652,4.063,.139,zinc,0x78695a)
        b(7.375,c,4.663,.209,e-a+1.001,.112,alum)
        for q in (a-.452,e+.456):
            beam((5.282,q,3.867),(7.379,q,4.583),.129,.163,paint)
            beam((7.39,q,4.582),(8.968,q,4.0),.129,.163,paint)
        for x,h in ((5.37,3.89),(8.906,3.989)):b(x,c,h,.157,e-a+1.013,.144,0xaaa99e)
        b(7.304,c,4.413,.165,e-a+.641,.179,ky_timber)
        fluorescent(7.304,c,4.3235,1.178)
        obstacle('hut-bench',8.063,c,.603,7.845)
    else:
        for j in range(17):
            q=a-.32+j*.61
            beam((5.317,q,3.769),(7.369,q,4.476),.059,.071,ky_timber)
            beam((7.369,q,4.476),(8.883,q,3.925),.059,.071,ky_timber)
        for q in (a+.076,e-.072):
            for i in range(11):b(6.37+i*.199,q,2.768,.022,.16,2.406,0xcebea3)
        for i in range(30):b(8.42,a+.178+i*.301,2.832,.035,.024,2.44,0xb3a285)
    stock_bench(8.063,c,7.824,c=0xb4895c)
    cabinet('kyOne',7.395,a,3.273,1.308,.267,'N')
    cabinet('guide',8.42,c,3.003,2.292,1.01,'W')
    if not fine:obstacle('hut-map',8.378,c,.094,2.302)

def ky_platform():
    canopy('KyoshiEave',[(-1,-71.189,-47.355)],{-1:[-70.364,-63.987,-58.177,-52.267,-48.293]},
           ((3.994,4.726,0,.071),4.237,5.977),'lean',0x8b8980,0x676863,0x626665)
    part('KyoshiRail')
    for s in (-1,1):
        boards=[-41.411,8.287,49.691]
        for z in boards:rear_board(s,z,sky_blue)
        if not fine:
            kit['furniture'].append([s,0x8c705c,[-55.131] if s<0 else [],[]])
        for a,e in ([(-72.5,-68.283),(-59.162,72.5)] if s>0 else [(-72.5,-67.25),(-63.694,72.5)]):
            back(s,a,e,sky_blue,pitch=1.994)
        for q in (-34.56,-4.238,26.918,57.326):ky_lamp(s,q)
        end_fence(s,72.367,c=sky_blue)
        end_fence(s,-72.366,5.768,6.239,alum)
        end_fence(s,-72.362,8.477,8.537,alum)
        if not fine:
            tactile(s*6.764,-71.812,level,2.953,.344)
            if s>0:
                tactile(6.712,-69.509,level,.303,4.263)
            else:
                # Join the gate strip at Q=-65.966. Its north edge is
                # -66.1175. Keep the meeting edges flush and coplanar.
                tactile(-6.712,-68.87875,level,.303,5.5225)
                b(-6.733,-61.992,3.899,.63,.109,.606,paint)
                for u in (-6.528,-6.957):post(u,-61.992,3.97,4.413,.041,.041,alum)
                for j,d in ((-1,'N'),(1,'S')):label('track2',-6.733,-61.992+j*.06,3.905,.581,.549,d)
        else:
            for j in range(178):b(s*3.994,-71+j*.803,level+.009,.066,.156,.018,paint)
    ky_hut()

def ky_crossing():
    part('KyoshiCrossingStairs')
    # The existing crossing-road extends to |X|=14 on both sides. Close the
    # paid paths at the stair and toilet, not out on the public street.
    # Leave its real road profile, rubber, operating arms and lights intact.
    def guard(path):
        if not fine:
            for x,q in path:upright(x,q,ground_seat,1.254,.071,.071,alum)
        for (x,q),(u,v) in zip(path,path[1:]):
            if not fine:
                for h in (.362,.812,1.242):beam((x,q,h),(u,v,h),.048,.054,alum)
            else:
                n=math.ceil(math.hypot(u-x,v-q)/.15)
                for i in range(1,n):
                    t=i/n
                    post(x+t*(u-x),q+t*(v-q),.356,1.25,.021,.026,alum)
    guard([(6.259,-79.908),(7.616,-79.908),(8.859,-79.908),
           (8.859,-78.535),(8.859,-77.079),(8.368,-77.079)])
    guard([(-6.259,-79.908),(-7.717,-79.908),(-9.206,-79.908),(-10.712,-79.908),
           (-12.145,-79.908),(-13.489,-79.908),(-13.489,-78.508),(-13.489,-77.037)])
    # Service cabinets stand beyond the rail, on the remaining utility apron.
    # Their precise sizes and the east/west distribution are estimates.
    for x,h in ((10.156,1.842),(11.277,1.427)):
        q=-78.549
        if not fine:
            upright(x,q,ground_seat,.261,.97,.897,cement)
            b(x,q,(h+.259)/2,.878,.799,h-.259,0x898e8e,10)
            b(x,q,h,.956,.856,.076,0x666a6a,10)
            b(x,q+.417,(h+.282)/2,.761,.049,h-.397,0xa2a5a2,10)
        else:
            b(x-.162,q+.443,h-.234,.256,.016,.083,paint)
            b(x+.291,q+.452,.871,.045,.036,.175,iron)
            for j in range(4):b(x,q+.443,.51+.053*j,.433,.027,.021,tin)
    for s in (-1,1):
        u=7.379*s
        for r in (6.391,8.367):obstacle('rail-end',s*r,-72.476,.129,.113)
        steps((u,-75.104,.17),(u,-72.5,level),1.906,8)
        # Match both ends of crossings.ts's actual crossfall at Q=-77.
        if not fine:
            def road(r):return .085+.275*(8.5-r)/3.9
            left,right=6.35,8.41
            # gridAlong stores the existing road at world-coordinate Float32
            # precision. Tuck both ends under its lip to cover rounding in
            # either direction. Keep the stock road and its crossfall intact.
            pts=[(s*left,-77.002,road(left)-.00025),(s*right,-77.002,road(right)-.00025),
                 (s*right,-75.104,.17),(s*left,-75.104,.17)]
            # The ruled transition is split along a single diagonal.
            panel(pts[:3],0xa39c8e,10)
            panel([pts[0],pts[2],pts[3]],0xa39c8e,10)
            panel([(x,z,ground_seat) for x,z,h in pts],stone,10,(0,0,-1))
            for i,n in enumerate(((0,-1,0),(s,0,0),(0,1,0),(-s,0,0))):
                x,z,h=pts[i]
                v,k,l=pts[(i+1)%4]
                panel([(x,z,ground_seat),(v,k,ground_seat),(v,k,l),(x,z,h)],stone,10,n)
            points['earth'].append([u,-76.121])
            for r in (6.393,8.366):railing((s*r,-76.926,road(r)-.01),(s*r,-75.135,.168),.91)
            # Foundation under the treads returns directly into the platform face.
            for x in (u-.652,u+.652):
                upright(x,-73.627,ground_seat,.776,.223,.389,cement)
        else:
            for x in (u-.987,u+.987):
                for j in range(7):
                    q=-74.841+j*.351
                    h=.17+(q+75.104)*(level-.17)/2.604
                    post(x,q,h+.039,h+.917,.025,.023,alum)
    # Toilet landing is on the low, paid side next to track 2.
    paving(-13.572,-8.508,-77,-68.147,.085,0x969292)
    if not fine:
        span(-13.469,-9.889,-74.612,-68.412,.085,2.785,stucco,1)
        # The gable is visible from the road to the west, the doors face the low landing.
        for a,e,ya,ye in ((-74.971,-71.597,2.917,3.556),(-71.597,-68.084,3.556,2.917)):
            top=[(-13.925,a,ya),(-9.489,a,ya),(-9.489,e,ye),(-13.925,e,ye)]
            prism(top,[(x,z,h-.135) for x,z,h in top],0x505964,5,under=umber)
            beam((-13.93,a,ya-.067),(-13.93,e,ye-.067),.135,.179,0x776c5b)
        for x in (-13.442,-9.921):
            panel([(x,-74.629,2.731),(x,-68.387,2.731),(x,-71.597,3.513)],stucco,0,
                  (-1 if x< -11 else 1,0,0))
            b(x,-71.535,2.809,.124,6.339,.261,stucco,1)
        b(-11.679,-71.597,3.553,4.571,.171,.095,iron,10)
        b(-13.497,-71.489,2.595,.13,6.072,.134,umber)
        for q in (-74.241,-71.476,-68.741):
            post(-13.47,q,.085,2.871,.135,.136,0x756851)
        for q in (-71.831,-71.353):
            beam((-13.416,q,3.131),(-13.558,q,3.131),.119,.119,shadow,sides=10)
        b(-13.746,-68.519,1.567,.422,.059,2.837,alum,8)
        post(-13.823,-68.287,.086,2.831,.116,.121,zinc)
        beam((-13.825,-68.288,2.795),(-13.773,-68.122,2.936),.112,.115,paint,sides=8)
        for q in (-74.233,-70.825,-68.725):
            upright(-13.761,q,ground_seat,1.396,.062,.069,iron)
        for h in (.328,1.391):b(-13.759,-71.492,h,.045,5.543,.048,iron)
        for j in range(36):post(-13.755,-74.144+j*.153,.314,1.402,.022,.024,alum)
        for x in (-13.463,-9.924):
            post(x,-74.631,.085,2.98,.128,.121,umber)
            b(x,-71.564,2.801,.144,6.441,.214,umber)
        for x in (-12.471,-10.822):
            b(x,-74.637,1.126,1.239,.163,2.088,iron)
            b(x,-74.737,1.114,1.098,.049,1.978,0x98a5a5,14)
        b(-11.694,-74.649,2.543,3.548,.221,.538,cream)
        railing((-13.48,-76.863,.085),(-13.48,-74.736,.085),1.199,iron)
    for q in (-72.848,-70.095):
        sash(-13.478,q,1.842,2.478,1.153,'W',3,umber,0x646d6e,False)
        if fine:
            for j in range(4):
                b(-13.518,q,2.487+.064*j,.121,2.494,.042,shadow)
    cabinet('wc',-11.74,-74.759,2.513,1.638,.367,'N')

def ky_house():
    part('KyoshiHouse')
    paving(-13.292,-8.6,-67.536,-58.919,level,0xb4ac9e,11)
    if not fine:
        # The station office is on the right of the open passage from the west.
        span(-13.201,-8.703,-63.701,-59.076,level,4.914,0xe5e3db,0)
        span(-13.228,-8.703,-67.47,-67.247,level,4.922,paint,0)
        span(-13.222,-12.943,-67.46,-63.647,4.071,4.901,stucco)
        span(-13.989,-8.483,-68.377,-58.031,4.871,5.151,0xe9e6df)
        span(-13.996,-8.401,-68.404,-58.003,5.146,5.232,0x5a9095,5)
        span(-13.447,-8.627,-67.223,-63.693,4.124,4.251,paint)
        span(-8.866,-8.703,-67.458,-63.636,4.104,4.9,0xe0ddd0)
        for q in (-67.373,-63.688,-59.242):
            upright(-13.178,q,level,4.901,.231,.225,0xe4e1d8)
        b(-13.225,-61.373,level+.233,.087,4.529,.473,0x9f9a8d,10)
        b(-13.241,-60.678,3.723,.082,.284,.323,iron,8)
        b(-10.446,-63.801,2.941,2.578,.376,2.858,0x989897,8)
        b(-10.48,-63.939,2.565,2.644,.366,.083,0x7e7d79)
        b(-12.422,-63.704,2.657,.918,.162,2.294,0xb6b2a9)
        b(-12.452,-63.813,2.978,.712,.063,1.046,0x75959d,6)
        b(-8.699,-61.206,2.925,.201,2.761,2.826,0xb2ac9f,8)
        obstacle('office-sill',-8.499,-61.201,.179,2.777)
        b(-8.616,-61.201,2.435,.383,2.767,.086,alum)
        # Orange proof-of-boarding dispenser. The face is on the public side
        # immediately to the left of the first reader, as seen from the steps.
        upright(-11.533,-66.993,level,2.199,.936,.341,0xb2b2a7)
        b(-11.534,-66.993,2.613,1.034,.393,.832,0xdd792e)
        b(-12.06,-66.993,2.729,.032,.359,.489,white)
        b(-12.083,-67.024,2.548,.023,.138,.055,iron)
        b(-12.079,-66.881,2.678,.022,.082,.079,shadow)
        b(-12.074,-66.989,2.356,.062,.216,.127,0xaaaba6)
        b(-12.111,-66.989,2.355,.017,.169,.057,shadow)
        b(-11.364,-67.104,3.309,.974,.206,.617,0x74736b)
        b(-11.356,-66.994,3.287,.889,.026,.489,0x343739)
        b(-8.877,-67.285,3.934,.258,.241,.481,iron)
        b(-8.925,-65.988,3.887,.218,2.548,.487,iron)
        # The blue sloped unit beside the shutter is visible from the
        # platform. Stay clear of both gate lanes and inside the hall floor.
        upright(-8.868,-64.145,level,level+.135,.399,.513,iron)
        span(-9.093,-8.64,-64.426,-63.874,level+.132,2.525,0xd9dada)
        indigo=0x1c2759
        span(-9.094,-8.642,-64.428,-63.871,2.271,2.589,indigo)
        span(-9.094,-8.793,-64.428,-63.871,2.581,2.985,indigo)
        top=[(-8.795,-64.428,2.985),(-8.64,-64.428,2.615),
             (-8.64,-63.871,2.615),(-8.795,-63.871,2.985)]
        prism(top,[(x,q,2.582) for x,q,_ in top],indigo)
        pitch(-8.78,-8.653,-64.387,-63.912,2.964,2.661,.026,cream,iron)
        # Carry the guidance strip from the exterior landing through the
        # gate to the existing strip along the platform (X=-4.3, W=.30).
        tactile(-8.85475,-65.966,level,8.8095,.303)
        tactile(-9.305,-66.417,level,.297,.599)
        tactile(-9.305,-65.554,level,.297,.521)
        # Keep the second fixture high above the gates so both rows of the
        # direction sign are visible from the approach and the two lanes.
        fluorescent(-12.148,-65.417,4.124,1.365)
        fluorescent(-10.742,-65.417,4.124,1.365,drop=.079)
    else:
        # No invented equipment name or fare. Small wall box and fittings.
        span(-8.935,-8.717,-63.834,-63.697,2.707,2.927,0x246c91)
        pitch(-8.756,-8.719,-64.322,-64.103,2.916,2.828,.019,shadow,iron)
        pitch(-8.702,-8.689,-64.052,-63.969,2.787,2.756,.019,zinc,iron)
        span(-8.658,-8.631,-64.356,-63.944,2.113,2.169,zinc)
        span(-8.652,-8.624,-64.309,-64.044,2.119,2.148,shadow)
        for j in range(10):b(-13.319,-62.833+.132*j,3.068,.045,.035,.915,iron)
        for j in range(5):b(-13.726,-67.695+2.19*j,4.869,.529,.038,.029,alum)
        for j in range(3):b(-12.445+j*.92,-63.709,3.916,.378,.033,.236,paint)
        for j in range(4):b(-13.308,-62.818+j*.402,2.685,.035,.09,.076,iron)
        b(-13.212,-59.933,2.633,.044,.512,.247,0x61869d)
    readers(-11.099,-65.471,level,[-1.094,.078,1.207],'W')
    sash(-13.211,-62.244,3.062,1.488,.824,'W',3,alum,glass,False)
    sash(-11.534,-67.474,3.613,2.493,.777,'N',5,alum)
    cabinet('ky',-13.227,-65.498,4.423,1.231,.409,'W')
    cabinet('guide',-12.555,-67.245,3.406,1.284,.483)
    cabinet('certificate',-12.075,-66.993,2.859,.357,.131,'W',white,.012)
    cabinet('kyGate',-9.036,-65.604,3.887,1.46,.483,'W')
    label('exit',-8.8115,-65.604,3.89,1.411,.355,'E')
    cabinet('office',-8.599,-61.209,3.902,1.355,.32,'E')
    part('KyoshiRoad')
    # Five outer risers and an elevated roadside walkway with railings in both directions.
    steps((-14.942,-65.417,.659),(-13.292,-65.417,level),3.293,5,axis='x')
    paving(-16.867,-14.942,-67.615,-63.072,.659,0xaba692)
    slope(-15.9045,-76.458,-67.615,.066,.659,1.925,0xa7a396,False)
    slope(-15.9045,-63.072,-54.018,.659,.066,1.925,0xa7a396,False)
    paving(-20.942,-16.867,-77.589,-52.88,.061,0x595956)
    paving(-16.867,-14.942,-77.589,-76.458,.066,0x969488)
    paving(-16.867,-14.942,-54.018,-52.88,.066,0x969488)
    if not fine:
        # Tie the station frontage to the existing public road approach. The
        # internal crossing ends separately at X=-14 on the other side of the fence.
        top=[(-24.346,-88.192,.087),(-20.276,-88.192,.087),
             (-16.867,-77.589,.061),(-20.942,-77.589,.061)]
        prism(top,[(x,z,ground_seat) for x,z,_ in top],0x676a6d,10)
        kit['courts'].append([-24.346,-16.867,-88.192,-77.589])
        points['earth'].append([-20.592,-82.86])
        # The same side street terminates at the two measured vertices on both services.
        top=[(-28.322,-62.121,.088),(-20.942,-61.44,.061),(-20.942,-56.942,.061),(-29.016,-57.614,.088)]
        prism(top,[(x,z,ground_seat) for x,z,_ in top],0x686963,10)
        kit['courts'].append([-29.016,-20.942,-62.121,-56.942])
        points['earth'].append([-24.921,-59.721])
        # Follow the diagonal kerb exactly. A rectangular shoulder left a narrow
        # triangular gap between the existing side street and the crossing.
        t=1.27/8.074
        y=.061+.027*t
        shoulder=[(-22.212,-56.942-.672*t,y),(-20.942,-56.942,.061),
                  (-20.942,-52.88,.061),(-22.212,-52.88,y)]
        prism(shoulder,[(x,z,ground_seat) for x,z,_ in shoulder],0x8c8782,10)
        kit['courts'].append([-22.212,-20.942,-56.942-.672*t,-52.88])
        points['earth'].append([-21.682,-55.31])
        # Continue past the zebra, then follow the existing road tangent. The
        # true lane is straighter. The game's next road node sits too far west.
        links=[((-20.942,-52.88),(-16.867,-52.88),.061),
               ((-21.162,-48.515),(-17.105,-47.916),.062),
               ((-22.455,-44.666),(-18.681,-43.031),.066),
               ((-25.512,-39.575),(-21.707,-37.211),.077),
               ((-31.182,-30.485),(-27.319,-28.061),.088)]
        for (a,bx,h),(u,v,y2) in zip(links,links[1:]):
            top=[(*a,h),(*bx,h),(*v,y2),(*u,y2)]
            prism(top,[(x,z,ground_seat) for x,z,_ in top],0x5d5d5b,10)
            xx,zz,_=zip(*top)
            kit['courts'].append([min(xx),max(xx),min(zz),max(zz)])
            points['earth'].append([sum(xx)*.25,sum(zz)*.25])
            # The stripe is embedded into the asphalt along the western edge.
            def kerb(l,r,t,height):
                return (l[0]+t*(r[0]-l[0]),l[1]+t*(r[1]-l[1]),height+.004)
            line=[kerb(a,bx,t,h) for t in (.052,.079)]+[kerb(u,v,t,y2) for t in (.079,.052)]
            prism(line,[(x,z,alt-.011) for x,z,alt in line],0xdddccd,15)
        for q in (-76.943,-53.552):
            for j in range(6):b(-20.597+j*.675,q,.069,.347,1.202,.016,0xd4d4c9)
        b(-20.677,-69.013,.066,.106,14.285,.011,0xd8d7c9)
        b(-20.677,-54.974,.066,.106,1.594,.011,0xd8d7c9)
        b(-21.895,-59.262,.076,.318,3.961,.029,paint)
        # Timber infill and exposed weep holes on the retaining wall west of the entrance.
        b(-16.853,-65.218,1.149,.088,1.543,.738,0x866448,10)
        for j in range(7):b(-16.895,-65.876+.219*j,1.149,.033,.202,.717,0x9c7153,10)
        for q in (-66.014,-64.411):post(-16.857,q,.643,1.579,.099,.071,iron)
        beam((-20.668,-88.18,.093),(-17.269,-77.576,.067),.119,.018,paint)
        railing((-15.022,-77.464,.064),(-15.022,-76.507,.063),1.219,iron,1.48,True)
        for q in (-67.12,-63.718):
            beam((-14.945,q,1.537),(-13.295,q,2.39),.055,.056,0x3982ad)
            for j in range(8):
                t=j/7
                post(-14.941+1.645*t,q,.645+.851*t,1.549+.85*t,.039,.045,0x408ab7)
        for a,e,v,w in ((-76.451,-67.661,.065,.658),(-67.604,-63.134,.657,.657),(-63.071,-54.032,.658,.065)):
            x=-16.789
            railing((x,a,v-.004),(x,e,w-.005),.914,0x939796,1.65)
            beam((x,a,v-.042),(x,e,w-.042),.167,.144,0x979489)
        railing((-15.013,-76.415,.062),(-15.013,-67.112,.649),.91,alum)
        railing((-15.013,-63.703,.656),(-15.013,-54.056,.061),.91,alum)
        b(-17.263,-65.211,.068,.123,24.34,.014,paint)
        for x in (-14.709,-13.63):upright(x,-65.413,ground_seat,.608 if x< -14 else 1.136,.301,2.368,cement)
    else:
        for a,e,v,w in ((-76.406,-67.692,.065,.658),(-67.599,-63.168,.657,.657),(-63.06,-54.024,.658,.065)):
            n=math.ceil((e-a)/.23)
            for j in range(n):
                q=a+(e-a)*(j+.5)/n
                z=v+(w-v)*(j+.5)/n
                post(-16.786,q,z-.02,z+.917,.024,.024,alum)
        for q in (-75.4,-73.1,-69.3,-65.613,-62.661,-60.979,-58.711,-55.114):
            beam((-16.845,q,.135),(-16.883,q,.135),.099,.099,shadow,sides=8)
        for q in (-73.256,-69.615,-67.631,-63.072,-60.679,-57.312):
            h=.609-.0655*max(0,abs(q+65.3)-2.21)
            b(-16.866,q,h/2,.018,.021,h,0x71716c)
        for j in range(12):
            q=-74.681+j*.542
            b(-13.515,q,2.849,.196,.083,.16,cream)

def kyoshi():
    ky_platform()
    ky_crossing()
    ky_house()
