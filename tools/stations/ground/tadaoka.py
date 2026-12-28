"""NK21. End-on west hall and a shopfront facing the east street. No cross-track connection."""
ta_floor=.243
ta_piers={
    -1:[-35,-27,-19,-11,-2,5.65,14,22,29,37,44.5,53,61,69,77.5,85,94,101],
    1:[-11,-2,6,15,22.3,28.6,37,44.95,53,61,69.6,77,85,94,101],
}

def ta_wait(side,q):
    a,e=q-3.62,q+3.62
    x=side*10.15
    if not fine:
        paving(*sorted((side*8.6,side*11.72)),a,e,level,0xb4aba0)
        b(x,q,4.257,3.176,e-a+.16,.218,paint)
        b(side*11.65,q,2.834,.14,e-a,2.662,cream,1)
        for d in (-1,1):
            obstacle('waiting-window',side*8.588,q+d*2.28,.137,2.622)
            b(x,q+d*3.56,2.842,3.055,.117,2.687,paint,1)
            b(side*8.73,q+d*2.28,2.834,.115,2.61,2.666,cream,1)
            post(side*8.73,q+d*.977,1.509,4.2,.158,.083,alum)
        b(side*8.73,q,3.971,.139,2.014,.399,paint)
    for d in (-1,1):
        sash(side*8.673,q+d*2.278,2.947,2.425,1.43,'W' if side>0 else 'E',3)
        sash(x,q+d*3.618,2.953,2.2,1.31,'S' if d>0 else 'N',3)
    cabinet('waiting',side*8.665,q,3.975,1.27,.327,'W' if side>0 else 'E')
    stock_bench(side*11.243,q,5.675,c=0xb3926e)
    fluorescent(x,q,4.148,1.528)

def ta_platform():
    canopy('TadaokaRails',[(-1,-36.78,103.4),(1,-12.64,105.4)],ta_piers,
           ((6.293,5.09,.176,.188),4.584,6.302),'rail',0x686153,0x9e896f,0x655f59)
    part('TadaokaEdge')
    for s in (-1,1):
        room=-6 if s>0 else 10
        start=-12.64 if s>0 else -36.78
        boards=[-86.02,-42.24,10.53 if s>0 else -7.236,40.778,96.888]
        notices=[19.34,27.0,47.37,64.011] + ([-22.915] if s<0 else [])
        for q in boards:rear_board(s,q,0x8e7e6d if q>=start else 0xb2b5af,q>=start)
        for q in ([-102,-76,-50,-23.16] if s>0 else [-102,-76,-50]):open_lamp(s,q,zinc)
        if not fine:
            kit['furniture'].append([s,0xcba982,[4.016,18.336,32.776,49,64.44,81] if s>0 else
                                      [-30.43,-15.53,2,18,33,49.224,65,81.784],
                                      [13.237 if s>0 else -22.61,55.019]])
        edge_line(s,220,0xb54448)
        for end in (-109.86,109.86):end_fence(s,end,c=0xbcbdb6)
        for a,e in ((-110,start),(start,room-3.62),(room+3.62,71.91),(75.12,89.08),
                    (92.1,103.4),(103.4,110)):
            cladding=0xd6cbb6 if start<=a and e<=103.4 else 0
            back(s,a,e,0xb4aea1,cladding,2.619)
        ta_wait(s,room)
        if not fine:
            for q,key in [(4.12 if s>0 else -16.486,'toward1' if s>0 else 'toward2'),(24.1,'clock'),(71.91,'exit')]:
                w,d=(.428,.428) if key=='clock' else (1.722,.455)
                b(s*6.925,q,3.968,w,.117,d,iron)
                for dx in (-.32*w,.32*w):post(s*6.925+dx,q,3.969,4.949,.047,.049,alum)
                for side in (-1,1):
                    label(key,s*6.925,q+side*.063,3.968,w-.036,d-.036,'N' if side<0 else 'S')
            for q in notices:obstacle('notice',s*8.474,q,.107,1.709)
        else:
            for q in notices:
                b(s*8.48,q,2.957,.058,1.702,.921,alum)
                b(s*8.447,q,2.957,.018,1.603,.834,0xe7dfce)
                for j in range(4):
                    b(s*8.434,q-.58+j*.39,2.943,.013,.311,.607,[0x997769,0x6c8888,0xc19c67,0x738797][j])

def ta_approach(s):
    part('TadaokaSlopeE' if s>0 else 'TadaokaSlopeW')
    def floor(u,v,a,e,h):paving(*sorted((u*s,v*s)),a,e,h,0xb5aa98)
    floor(8.6,12.778,71.91,75.12,level)
    floor(8.6,10.667,89.08,92.1,level)
    floor(10.818,12.778,83.955,85.715,.8765)
    x=s*11.798
    slope(x,75.12,83.955,level,.8765,1.96,0xa86055)
    slope(x,85.715,94.55,.8765,ta_floor,1.96,0xa86055)
    steps((s*9.64,94.55,ta_floor),(s*9.64,92.1,level),1.925,7)
    floor(8.608,12.999,94.55,101.2,ta_floor)
    if not fine:
        railing((s*8.708,71.968,level),(s*12.705,71.968,level))
        railing((s*12.717,72.01,level),(s*12.717,75.111,level))
        railing((s*8.708,75.056,level),(s*10.855,75.056,level))
        railing((s*8.698,89.149,level),(s*10.603,89.149,level))
        railing((s*10.585,89.21,level),(s*10.585,92.047,level))
        for dx in (-.94,.94):railing((x+dx,83.97,.8715),(x+dx,85.7,.8715),.98)
        for q in (72.453,74.657):tactile(s*10.555,q,level,3.437,.279)
        for q in (89.59,91.73):tactile(s*9.64,q,level,1.795,.309)
        for q in (94.891,99.814):tactile(s*10.716,q,ta_floor,3.77,.304)
        tactile(s*9.743,97.354,ta_floor,.279,4.624)
        span(*sorted((s*8.629,s*13.29)),71.649,101.17,4.241,4.371,0x9c9387,5)
        b(s*13.206,86.399,4.245,.16,29.55,.254,tin)
        for q in (72.154,78.898,86.181,93.434,100.621):
            upright(s*13.12,q,ground_seat,4.267,.17,.167,cream)
            b(s*10.927,q,4.17,4.579,.157,.165,cream)
            beam((s*13.122,q,3.41),(s*12.154,q,4.136),.099,.114,cream)
        for q in (75.879,82.419,89.674,96.77):fluorescent(s*10.1,q,4.241,1.473)
    else:
        for j in range(17):b(s*10.935,72.25+j*1.73,4.231,4.483,.027,.027,alum)
        for q in (72.154,78.898,86.181,93.434,100.621):
            b(s*13.121,q,.468,.18,.181,.948,0x584d44,10)

def ta_west():
    part('TadaokaWest')
    h=ta_floor
    # The street step and the adjacent ramp end at the same gate threshold.
    paving(-16.682,-8.615,101.2,111.65,h,0x988e80)
    paving(-16.601,-13.283,94.55,101.2,h)
    paving(-13.283,-12.999,94.55,101.2,h)
    paving(-16.77,-8.612,111.65,117.477,.062,0x908b83)
    if not fine:
        span(-16.547,-10.865,111.65,112.127,.059,h,stone)
        # The outer landing sits on the concrete court.
        top=[(-10.862,111.65,h),(-9.017,111.65,h),(-9.017,114.698,.063),(-10.862,114.698,.063)]
        prism(top,[(x,z,.041) for x,z,_ in top],cement,10)
        for x in (-10.785,-9.101):railing((x,111.715,h),(x,114.662,.062),.946)
        tactile(-12.802,111.872,h,3.774,.27)
        tactile(-12.714,112.693,.062,3.837,.315)
        tactile(-10.512,107.965,h,.316,6.179)
        tactile(-10.235,111.179,h,.818,.279)
        tactile(-9.932,111.477,h,.276,.346)
        beam((-9.932,111.651,h+.007),(-9.932,114.695,.072),.274,.024,yellow)
        tactile(-9.932,115.998,.062,.293,2.598)
        tactile(-10.512,102.424,h,.316,4.919)
        # Booth, wind screen and the low exposed steel-framed pitched eave.
        span(-16.586,-16.426,101.2,111.622,h,3.503,cream,1)
        span(-8.845,-8.679,101.2,111.566,h,3.482,cream,1)
        # Front elevation, from left to right: dark screen, recessed ticket
        # machine, window, gate line and the deep returned pier at the ramp.
        span(-16.51,-12.274,102.002,110.273,h,3.444,stucco,0)
        span(-16.51,-14.537,110.266,110.957,h,3.444,stucco,0)
        span(-13.522,-12.274,110.266,110.957,h,3.444,stucco,0)
        span(-14.546,-13.514,110.264,110.957,2.318,3.444,cream)
        span(-9.054,-8.679,111.148,111.566,h,3.482,cream,1)
        b(-8.872,111.579,1.537,.227,.054,.442,shadow)
        b(-8.871,111.614,1.622,.188,.021,.145,0x803933)
        b(-8.872,111.617,1.446,.073,.026,.079,0xd5d1bd)
        span(-16.534,-14.694,111.396,111.572,h,3.501,0x564a43)
        span(-16.568,-8.649,100.99,112.441,3.439,3.577,cream)
        pitch(-16.919,-12.658,100.854,112.655,3.844,4.114,.118,0x535254,umber)
        pitch(-12.658,-8.484,100.854,112.655,4.113,3.842,.118,0x555354,umber)
        for x in (-16.747,-8.58):b(x,106.742,3.763,.16,11.88,.235,iron)
        for q in (101.27,105.22,108.76,111.55,112.462):
            b(-12.616,q,3.601,8.139,.103,.094,0x796c5b)
            for j in range(10):
                x=-16.58+.796*j
                ht=4.006-.064*abs(x+.398+ .398*(-1)**j+12.66)
                beam((x,q,3.602 if j%2==0 else ht),(x+.796,q,ht if j%2==0 else 3.602),.058,.054,alum)
        for x in (-14.699,-8.783):upright(x,111.421,h,3.464,.224,.225,paint)
        b(-11.785,111.545,3.372,6.027,.189,.164,0x928675)
        b(-9.164,111.553,3.052,1.434,.173,.676,cream)
        for x in (-11.552,-10.632):
            post(x,111.522,2.942,3.448,.055,.055,alum)
        b(-11.092,111.562,2.771,1.611,.156,.365,cream)
        # WC and the local products case on the paid side.
        span(-16.585,-13.472,94.55,100.905,h,4.237,stucco,1)
        span(-16.75,-13.253,94.398,101.088,4.171,4.355,zinc,5)
        for q in (95.836,98.031,99.912):
            b(-13.412,q,h+1.065,.152,1.243,2.13,0x737774,10)
            b(-13.323,q,h+1.18,.037,.904,1.815,0xb4beb7)
        b(-15.679,110.992,.659,1.662,.572,.829,0x8c8075,10)
        for x in (-16.421,-14.73):
            post(x,110.825,h,3.445,.115,.139,umber)
        b(-12.902,111.06,1.168,1.251,.331,.095,0x8d806f)
        for q in (103.163,106.525,110.313):
            fluorescent(-10.538,q,3.439,1.618,True)
        # Two flush tubes under the projecting eave, clear of the gate board.
        fluorescent(-13.667,112.119,3.439,1.492,True,.084)
        fluorescent(-11.362,112.119,3.439,1.483,True,.084)
    sash(-15.622,111.575,1.997,1.807,2.898,'S',3,0x574a42,0x806f5c)
    sash(-12.898,110.96,1.848,1.193,1.241,'S',3,umber)
    sash(-12.27,108.302,1.896,1.401,1.136,'E',3,umber)
    # Display facing the paid side. Dark fabric on a lit shelf with a pale rosette.
    if not fine:
        b(-8.949,102.537,1.534,.226,2.728,2.124,0x82735e,10)
        b(-9.068,102.537,1.522,.036,2.573,1.978,0xa7a483,7)
        for q in (101.234,103.842):
            b(-9.122,q,1.555,.534,.099,2.336,iron)
        for y in (.563,2.593):
            b(-9.123,102.537,y,.545,2.616,.111,0x6f695e,10)
        b(-9.235,102.537,2.536,.275,2.495,.072,0xffefaf,7)
        b(-8.95,102.536,2.817,.235,2.699,.319,iron)
        b(-9.144,102.521,1.413,.197,.805,1.599,0x243e67)
        for k in range(2):
            q=101.691+1.737*k
            b(-9.156,q,1.044,.217,.641,.934,0x896441 if k else 0x387a82)
            b(-9.242,q,1.053,.078,.646,.141,0xe4d5b8)
        b(-9.234,102.545,1.447,.117,.311,.455,0xe8d69b)
    else:
        for k in range(12):
            angle=2*pi*k/12
            q,yy=102.544+.174*sin(angle),1.457+.191*cos(angle)
            beam((-9.217,q,yy),(-9.304,q,yy),.129,.146,0xefe8ce,sides=8)
        beam((-9.208,102.536,1.45),(-9.329,102.536,1.45),.262,.289,0xdabe78,sides=12)
        for k in range(4):
            q=101.376+k*.172
            b(-9.26,q,1.307,.062,.122,.216,0xe2dfcf)
            b(-9.288,q,1.343,.014,.123,.031,0x558084)
        for k in range(5):
            b(-9.237,103.418,1.287+.039*k,.181,.603,.031,0xd9a561 if k%2 else 0xd99758,10)
        for k in range(4):
            q=101.495+k*.672
            b(-9.363,q,.693,.056,.312,.168,paint)
            for j in range(2):b(-9.391,q,.736-.065*j,.017,.247,.014,iron)
    cabinet('ta',-9.164,111.631,3.052,1.427,.659)
    cabinet('taNamba',-8.868,111.565,2.233,.266,.884,'S',cream,.027)
    cabinet('toward2',-11.092,111.64,2.771,1.593,.355)
    cabinet('wc',-13.47,98.02,2.809,1.793,.386,'E')
    cabinet('products',-9.061,102.536,2.817,2.716,.344,'W',thick=.312)
    cabinet('guide',-12.898,110.955,2.812,1.206,.448)
    cabinet('exitRight',-8.845,105.25,2.887,1.89,.391,'W')
    readers(-10.592,109.994,h,[-1.501,-.38,.54,1.476])
    machine(-11.977,105.167,h,'E')
    machine(-14.031,110.567,h,'S')
    if fine:
        for j in range(5):b(-16.514+j*.439,111.687,2.145,.037,.06,2.624,0x51473e)

def ta_east():
    part('TadaokaEast')
    h=ta_floor
    paving(8.607,16.167,101.2,116.712,h,0x9f968a)
    paving(13.298,16.167,98.379,101.2,h)
    paving(16.167,21.02,98.387,116.72,.083,0x706e68)
    if not fine:
        span(8.69,8.867,101.2,116.568,h,3.298,cream,1)
        span(8.711,15.461,116.306,116.573,h,3.382,stucco,1)
        span(12.863,15.523,101.206,106.376,h,3.288,paint,1)
        span(13.312,15.505,98.45,101.26,h,3.283,stucco,1)
        span(11.641,15.508,110.573,116.413,h,3.291,paint,1)
        # An almost full-length fascia. Recessed ticket office and brown sliding screens.
        span(8.596,16.369,98.212,116.843,3.295,3.446,0xe3ded0)
        span(15.374,16.315,98.37,116.707,2.933,3.312,paint)
        span(16.178,16.464,98.124,116.9,3.067,3.864,stucco,0)
        span(8.523,16.477,98.102,116.914,3.81,3.979,zinc,5)
        for x in (8.687,12.43,15.98):
            b(x,107.509,3.63,.16,18.564,.433,cream)
        for q in (98.629,101.35,106.253,110.668,113.248,116.388):
            upright(15.872,q,h,3.374,.201,.198,cream)
        b(15.593,102.446,1.542,.136,3.986,2.596,0x64554a)
        b(15.623,105.344,1.505,.24,1.667,2.531,0xe7decc)
        b(15.731,105.344,1.998,.076,1.51,1.306,0xc2b9a5,8)
        b(15.771,105.344,1.341,.198,1.614,.081,umber)
        b(15.602,114.816,1.569,.191,2.934,2.733,0xbdb4a5,8)
        b(15.535,111.981,1.065,.135,2.44,1.652,stucco,1)
        b(15.343,108.29,2.823,.152,2.014,.327,iron)
        for q in (102.266,113.909):railing((16.776,q-3.711 if q<109 else q-3.21,.083),(16.776,q+2.847,.083),1.012,iron)
        # The open interval in the roadside guard lines up with the passage.
        top=[(16.167,106.107,h),(18.742,106.107,.084),(18.742,110.567,.084),(16.167,110.567,h)]
        prism(top,[(x,q,.061) for x,q,_ in top],0x9f9a91,10)
        beam((16.163,108.287,h+.008),(18.743,108.287,.092),.292,.024,yellow)
        tactile(19.814,108.287,.083,2.12,.296)
        tactile(14.34,108.287,h,3.631,.297)
        tactile(10.701,107.276,h,.305,11.844)
        tactile(11.61,108.287,h,1.512,.305)
        for q in (103.307,108.301,112.179):
            fluorescent(10.529,q,3.295,1.591,True)
        fluorescent(13.759,108.302,3.295,1.61)
        for q in (104.952,111.289):fluorescent(15.846,q,2.933,1.14,False,.109)
    readers(12.774,108.333,h,[-1.551,-.413,.58,1.605],'E')
    sash(15.665,102.434,1.564,3.964,2.615,'E',4,0x574a41,0x69584e)
    sash(15.511,111.982,2.194,2.278,1.313,'E',3,umber)
    sash(11.642,112.763,1.881,2.843,1.421,'W',3,umber)
    machine(11.326,111.469,h,'W')
    machine(14.635,106.723,h,'E')
    cabinet('ta',16.463,108.246,3.425,2.133,.573,'E')
    # The inner wall faces entering passengers. North is on their right.
    # Put Exit on the reverse of the existing sign over the street opening.
    label('exit',15.2625,108.29,2.823,1.943,.278,'W')
    cabinet('platformRight',8.867,107.42,2.819,2.013,.425,'E')
    cabinet('guide',8.868,104.983,1.881,1.96,1.056,'E')
    cabinet('toward1',15.412,108.29,2.777,1.978,.307,'E')
    if fine:
        for q in (101.773,106.118,111.067,116.03):
            b(16.382,q,2.92,.148,.064,.309,0x827c74)
        for j in range(16):b(15.697,114.815,.467+j*.139,.021,2.921,.022,alum)
        for j in range(6):
            b(15.655,111.04+j*.367,2.211,.17,.033,1.271,iron)

def tadaoka():
    ta_platform()
    for side in (-1,1):ta_approach(side)
    ta_west()
    ta_east()
    ta_street()

def ta_street():
    # The public crossing lies beyond the two independent entrance courts.
    # Turn the east footway round the shuttered corner. No bridge between halls.
    part('TadaokaLanes')
    paving(8.741,21.02,116.72,119.966,.083,0x777570)
    slope(10.966,119.966,136.041,.083,.079,4.45,0x75756e,False)
    slope(-10.957,117.477,136.041,.062,.08,4.616,0x7b7971,False)
    if not fine:
        railing((8.821,117.013,.081),(8.821,134.824,.078),1.123,alum,2.05,True)
        railing((-8.705,115.331,.06),(-8.705,134.824,.078),1.123,alum,2.05,True)
        for x in (-12.707,12.871):
            beam((x,120.013,.074),(x,135.951,.088),.116,.021,0xdbd7c7)
        beam((-9.933,117.395,.068),(-9.933,135.738,.089),.282,.02,yellow)
        tactile(19.814,113.265,.083,.294,9.662)
        tactile(15.116,118.262,.083,9.698,.3)
        tactile(10.416,119.163,.083,.3,1.589)
        beam((10.416,119.963,.089),(10.416,135.738,.085),.282,.02,yellow)
        for x in (17.046,20.352):
            b(x,102.261,.093,.127,7.211,.021,0xdfdcd2)
        # Windbreak returns and the utility kickboards on the street side.
        for q in (101.545,109.327,116.423):
            b(16.097,q,3.534,.247,.076,.656,0x9c9588)
    else:
        for x in (-8.699,8.829):
            for i in range(37):
                q=117.298+.478*i
                h=.061+(q-117)*.00094 if x<0 else .078
                post(x,q,h+.096,h+1.104,.029,.027,alum)
        for j in range(4):
            for x in (-12.541,12.452):
                q=121.99+j*3.41
                b(x,q,.087,.461,.368,.027,iron,10)
                for i in range(5):b(x,q-.128+i*.065,.101,.339,.021,.012,zinc)
