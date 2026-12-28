"""NK23. A low open portal on platform 1, a two-storey station building on platform 2."""
# The airport service has an overhead mast at Q=24. Keep the full cross-beam clear.
io_joists={
    -1:[-32,-25,-18,-11,-4,3,10,17.4,24.8,32,39,46.5,53,60,67,73,82,89,94,101],
    1:[25.55,32,39,46,53,60,67,73,82,89,94,101],
}
io_west_floor=1.01
io_east_floor=.81

def io_platform():
    canopy('OmiyaWood',[(-1,-33.48,104.09),(1,22.228,104.29)],io_joists,
           ((3.994,4.95,0,.086),4.427,6.145),'joist',0xd1cabc,0xe0d8c7,0x858881)
    part('OmiyaBoarding')
    for s in (-1,1):
        start=22.228 if s>0 else -33.48
        boards=[-87,-46,-7.622,35.63,91.687]
        for z in boards:rear_board(s,z,0xb9b9ad,z>=start)
        for z in ([-97,-70,-42,-15,12] if s>0 else [-97,-70,-42]):open_lamp(s,z,0x9a9b91)
        if not fine:
            kit['furniture'].append([s,0xcac3ad,[25.954,41.37,52.436,69] if s>0 else
                                     [-26.984,-11.104,12,31,54.328,66.648],
                                     [44.136 if s>0 else -19.262,60.874 if s>0 else 43]])
        edge_line(s,220,0xc9bd99)
        for q in (-109.868,109.868):end_fence(s,q,c=0xd6d0bf)
        opening=(84.0,87.13) if s>0 else (77.011,81.11)
        spans=[(-110,start),(start,opening[0])]
        if s>0:spans.extend([(opening[1],101.66),(101.66,110)])
        else:spans.extend([(81.11,96.1),(98.8,104.65),(104.65,110)])
        for a,e in spans:back(s,a,e,0xb8b6ac,0xe3dccc if a>=start and e<105 else 0,2.066)
        # Low advertisements on the rear boarding and a long timber bench secured to the slab.
        q=31.74 if s>0 else 25.089
        stock_bench(s*7.706,q,7.277,c=0xe5e1d2)
        obstacle('slats',s*7.706,q,.598,7.282)
        for z in ([q,49.18,63.35,78.33] if s>0 else [-23.08,q,17.75,49.18,71.31]):
            if not fine:
                for j in range(3):
                    dz=z+(j-1)*1.448
                    b(8.447*s,dz,2.953,.112,1.386,.943,alum)
                    b(8.389*s,dz,2.953,.026,1.321,.88,[0xe6dfd2,0x9ab1b0,0xefe4c7][j])
                    b(8.368*s,dz,3.225,.022,1.222,.152,[0xa57e57,0x556590,0x92545b][j])
                obstacle('notice',s*8.431,z,.158,4.311)
            else:
                for j in range(3):
                    dz=z+(j-1)*1.448
                    for k in range(4):b(8.368*s,dz+.056*k,3.041-k*.108,.02,.928-.142*k,.043,0x74766d)
        # Small red call points strapped to the along-track face of selected posts.
        # Keep the complete assembly within the existing square pedestal outline.
        for z in ([32,67,94] if s>0 else [-25,10,39,67,94]):
            x=s*6.145
            for d in (-1,1):
                if not fine:
                    b(x,z+.146*d,2.837,.188,.026,.236,0xbd3436)
                    b(x,z+.145*d,3.365,.176,.023,.145,0xc03532)
                else:
                    b(x,z+.161*d,2.837,.116,.016,.115,paint)
                    b(x,z+.17*d,2.837,.064,.01,.065,red)
                    for dz in [-.051,0,.051]:b(x+dz,z+.157*d,3.365,.027,.008,.061,white)
                    for dy in [-.132,.132]:b(x,z+.142*d,2.837+dy,.153,.016,.028,zinc)
        toward='toward1' if s>0 else 'toward2'
        for z,key in ((29.85 if s>0 else -14.45,toward),(42.57 if s>0 else 21.0,'clock'),(70,'exitAhead')):
            if not fine:
                w,d=(.539,.523) if key=='clock' else (1.698,.379)
                u=6.908*s
                b(u,z,3.911,w,.094,d,iron)
                for dx in (-w*.361,w*.361):post(u+dx,z,3.921,4.716,.058,.041,iron)
                for face_sign in (-1,1):
                    # At Q=70 the ramp mouths are still 9 / 16 m ahead. People
                    # coming the other way from the gates need the platform name.
                    face=toward if key=='exitAhead' and face_sign>0 else key
                    label(face,u,z+.051*face_sign,3.911,w-.042,d-.038,'N' if face_sign<0 else 'S')

def io_east():
    part('OmiyaRamp1')
    h=io_east_floor
    paving(8.6,12.718,84,87.13,level)
    slope(10.659,87.13,99.13,level,h,3.273,0x8d8781)
    paving(8.616,15.928,99.13,112.459,h,0xb8aa97,11)
    if not fine:
        railing((8.689,84.06,level),(12.619,84.06,level))
        railing((12.652,84.165,level),(12.652,87.066,level))
        railing((8.68,87.048,level),(9.137,87.048,level))
        railing((12.286,87.052,level),(12.651,87.052,level))
        tactile(10.31,84.791,level,3.223,.304)
        tactile(10.68,86.72,level,3.374,.309)
        tactile(10.784,99.537,h,3.159,.332)
        tactile(12.185,112.248,h,.296,.415)
        tactile(12.185,105.896,h,.293,12.391)
        # Rear rails, outer line of white timber framing and the continuous low ramp roof.
        span(8.607,12.928,83.775,102.12,4.136,4.256,zinc,5)
        for q in (84.42,90.291,96.492,101.336):
            upright(12.809,q,ground_seat,4.158,.169,.161,stucco)
            b(12.809,q,.474,.181,.174,.982,shadow)
            b(10.798,q,4.078,4.187,.148,.172,paint)
            beam((12.811,q,3.406),(11.835,q,4.087),.118,.143,cream)
        for q in (87.582,93.504,98.872):fluorescent(10.547,q,4.136,1.442)
    else:
        for j in range(11):
            b(10.788,84.729+j*1.659,4.133,4.15,.028,.026,0xd1c8b7)
    part('OmiyaPortal1')
    if not fine:
        span(8.76,8.956,99.135,112.321,h,3.856,stucco,1)
        span(13.106,15.791,99.139,112.39,h,4.02,stucco,0)
        span(8.668,13.361,100.942,112.536,3.75,3.892,0xe8e1d5)
        for x in (9.128,13.112):
            upright(x,112.131,h,4.164,.237,.237,stucco)
            b(x,112.192,1.266,.25,.231,.898,0xc4aea1,10)
        span(8.978,13.266,112.174,112.456,3.411,4.425,stucco)
        # Longer wing on the track side, upturned at both edges and a boxed gutter at the fold.
        pitch(7.618,13.182,100.67,113.379,4.954,4.359,.165,0x737574,0x776d5e)
        pitch(13.182,16.294,100.675,113.379,4.36,4.921,.174,0x7c7b79,0x72695e)
        for a,e,u,v in ((7.616,13.184,4.946,4.35),(13.173,16.31,4.362,4.915)):
            beam((a,113.371,u-.044),(e,113.371,v-.044),.098,.169,paint,10)
        for x in (9.12,12.957,15.612):b(x,106.979,4.045,.16,12.427,.647,paint)
        b(13.182,106.939,4.281,.229,12.892,.149,alum)
        b(13.023,112.51,2.526,.171,.124,3.517,alum)
        b(13.07,105.844,1.319,.194,12.389,.975,0xc1a593,10)
        b(14.632,112.436,1.221,2.578,.115,.804,0xbda593,10)
        # Ticket aperture and shutter on the right when looking through the gates.
        b(13.033,109.413,2.31,.178,2.879,1.738,0xa39787,8)
        b(12.956,109.408,1.528,.458,2.88,.121,0x968e83)
        b(9.108,110.934,2.235,.276,1.97,2.828,0xded7c7)
        for q in (102.67,105.846,109.303,111.663):
            fluorescent(11.015,q,3.75,1.614,True,.115)
        for q in (101.61,108.394):b(8.942,q,1.274,.092,4.552,.912,0x988476)
    else:
        for x in (8.045,8.896,9.749,10.606,11.468,12.323,13.871,14.767,15.663):
            y=4.359+abs(13.18-x)*(.107 if x<13.18 else .18)
            b(x,112.674,y-.214,.089,1.219,.142,0x857865,10)
        for j in range(6):
            b(13.549+j*.31,112.548,2.492,.038,.047,.998,iron)
    readers(11.106,108.158,h,[-1.6,-.521,.425,1.741])
    machine(12.744,104.461,h,'W')
    machine(13.245,111.368,h,'W')
    sash(14.354,112.395,2.459,1.656,.809,'S',4,alum)
    sash(13.103,102.232,2.594,3.129,1.327,'W',4,alum)
    cabinet('io',11.047,112.453,3.847,1.627,.494)
    cabinet('toward1',8.955,107.12,3.165,1.905,.324,'E')
    cabinet('guide',13.104,106.303,2.557,1.794,1.09,'W')
    cabinet('exit',9.108,109.953,3.221,.815,.291,'N')
    part('OmiyaCourt1')
    slope(11.148,112.459,117.551,h,.51,4.269,0xb3a391,False)
    for a,e in ((8.612,9.0135),(13.2825,15.934)):paving(a,e,112.459,117.551,.51,stone)
    slope(11.273,117.551,125.773,.51,.085,5.322,0x87837c,False)
    paving(8.612,13.934,125.773,131.261,.083,0x72706c)
    if not fine:
        railing((13.863,117.485,.51),(15.853,117.485,.51),1.012,0x738171)
        railing((13.863,117.581,.51),(13.863,125.742,.085),1.012,0x738171)
        railing((8.706,118.048,.484),(8.706,125.755,.083),1.012,0x738171)
        railing((8.706,125.791,.081),(8.706,130.065,.079),1.012,0x738171)
        tactile(12.185,128.386,.083,.286,5.225)
        tactile(12.208,130.917,.083,2.22,.366)
        # A short steel cover over the storm drain.
        b(10.373,119.083,.435,1.379,.844,.063,0x5d615e,10)
    else:
        for j in range(8):b(9.852+j*.147,119.083,.462,.057,.644,.062,0x393c3b)

    if not fine:
        for q0,q1,h0,h1 in ((112.459,117.55,h,.51),(117.55,125.773,.51,.085)):
            beam((12.185,q0,h0+.007),(12.185,q1,h1+.007),.294,.015,yellow)
        railing((9.061,112.481,h),(9.061,117.493,.51),1.062,0x68796b)
        for q in (113.051,115.104):upright(8.754,q,.51,2.312,.073,.073,iron)
        b(8.753,114.081,1.706,.08,2.119,1.278,0xe0d4bc)
        cabinet('guide',8.791,114.081,1.706,1.982,1.146,'E')
        # Station notice rail and a waist-high weathered service locker.
        b(14.686,113.193,1.021,1.683,.838,1.022,0x91b2ad,10)
        b(14.686,113.177,1.583,1.778,.913,.103,0x799b94,10)
    else:
        for x in (13.94,14.692,15.422):b(x,113.616,1.027,.043,.052,.982,leaf)

def io_west():
    part('OmiyaRamp2')
    h=io_west_floor
    paving(-12.13,-8.6,77.011,81.11,level)
    slope(-10.316,81.11,85.884,level,1.26,2.458,0x9c8e7b)
    paving(-11.545,-9.087,85.884,87.72,1.26,0x9c8e7b)
    slope(-10.316,87.72,92.494,1.26,h,2.458,0x9c8e7b)
    paving(-12.31,-8.61,92.494,96.1,h,0xb1a595)
    paving(-12.31,-9.635,96.1,98.8,h,0xb1a595)
    paving(-12.31,-8.61,98.8,100,h,0xb1a595)
    for q in (96.1435,98.7565):obstacle('rail-end',-8.588,q,.098,.119)
    steps((-9.635,97.45,h),(-8.6,97.45,level),2.543,3,axis='x')
    if not fine:
        railing((-12.059,77.102,level),(-8.673,77.102,level))
        railing((-12.063,77.19,level),(-12.063,81.042,level))
        railing((-12.045,81.05,level),(-11.475,81.05,level))
        railing((-9.109,81.05,level),(-8.69,81.05,level))
        railing((-12.235,92.572,h),(-12.235,99.981,h))
        for x in (-11.505,-9.127):railing((x,85.896,1.25),(x,87.709,1.25),.98)
        tactile(-10.266,77.748,level,2.915,.297)
        tactile(-10.321,80.641,level,2.654,.34)
        tactile(-10.31,92.94,h,2.82,.294)
        tactile(-10.086,97.45,h,.347,2.431)
        tactile(-10.8,96.494,h,.296,6.733)
        span(-12.589,-8.631,76.883,100.43,4.068,4.197,0x9a9486,5)
        for q in (77.508,83.134,88.794,94.267,99.614):
            upright(-12.439,q,ground_seat,4.089,.153,.157,paint)
            b(-12.439,q,.446,.164,.17,.923,shadow)
            b(-10.611,q,3.99,3.828,.164,.172,cream)
            beam((-12.441,q,3.421),(-11.477,q,4.032),.104,.112,cream)
        for q in (80.317,86.31,91.656,96.086):fluorescent(-10.712,q,4.068,1.441)
    else:
        for j in range(17):b(-10.557,77.218+j*1.398,4.061,3.903,.039,.026,alum)
    part('OmiyaHouse2')
    paving(-19.778,-8.613,100,114.16,h,0xaa9b8a,11)
    paving(-19.737,-14.316,95.3,100,h)
    if not fine:
        # Office at right, clear dog-leg from the wide gate to the two paid-side routes.
        span(-13.63,-8.764,103.364,111.337,h,4.182,stucco)
        span(-8.922,-8.716,100.024,112.428,h,4.144,stucco,1)
        span(-19.643,-19.423,100.023,112.582,h,4.221,paint,0)
        span(-19.544,-14.364,95.385,101.525,h,4.041,stucco,1)
        span(-19.783,-14.211,95.081,101.601,3.999,4.18,zinc,5)
        span(-19.634,-8.783,100.09,100.272,3.633,4.388,stucco)
        for x in (-19.421,-13.416,-8.968):
            upright(x,112.074,h,4.035,.271,.279,stucco)
            b(x,112.091,1.3955,.295,.321,.771,0xb49985,10)
        span(-19.747,-8.646,99.914,112.637,3.961,8.375,stucco,0)
        span(-19.824,-8.586,99.855,112.71,8.339,8.486,0xb4afa4,10)
        span(-19.757,-8.634,112.607,112.68,3.965,4.103,0xd5cdbe)
        for x in (-16.458,-11.891):b(x,112.672,7.82,.374,.109,.157,0x949795,8)
        for x in (-16.483,-11.871):
            b(x,112.677,5.081,.499,.12,.132,stone,10)
        # Paired glazed door panels to the toilets on the return wall.
        for x in (-17.112,-15.416):
            b(x,101.607,2.095,1.297,.186,2.171,0x939b97)
            b(x,101.706,2.213,.874,.052,1.757,0xa4b5b7,14)
        b(-11.223,111.441,1.468,4.772,.295,.918,0xb79d87,10)
        b(-9.839,111.463,2.466,1.833,.278,1.361,0xddd8cc,8)
        b(-12.266,111.687,1.925,2.476,.71,.108,0x8c8881)
        # Vending bank on the left of the opening.
        for i in range(2):
            x=-18.589+i*1.141
            b(x,111.159,1.992,1.095,.864,1.965,white if not i else red)
            b(x,111.606,2.298,.97,.097,1.025,0x98a3a3,7)
            b(x,111.612,1.347,.714,.096,.278,shadow)
            for j in range(3):b(x,111.671,2.028+j*.263,.924,.044,.051,iron)
        for x in (-17.335,-14.586,-11.68):fluorescent(x,111.962,3.961,1.492,True,.116)
        for q in (102.269,105.724,108.691):
            fluorescent(-15.655,q,3.961,1.748,True)
        tactile(-14.454,108.263,h,.298,11.229)
        tactile(-12.586,102.516,h,3.44,.3)
        tactile(-10.797,101.335,h,.296,2.669)
        tactile(-12.369,113.432,h,3.861,.299)
    else:
        for x in (-19.421,-13.416,-8.968):
            beam((x,112.103,3.638),(x,111.486,3.999),.121,.124,paint)
        for x in (-19.527,-8.891):
            post(x,112.694,4.027,8.313,.059,.036,paint)
        for j in range(8):
            for i in range(3):
                b(-18.972+j*.111,111.677,2.154+.276*i,.077,.057,.168,[blue,red,paint,0xa6945b][(i+j)%4])
    # Front elevation from the south with a 4-light sash and a 2-light sash.
    sash(-16.461,112.643,6.042,2.917,1.722,'S',4,alum)
    sash(-11.816,112.643,6.042,1.839,1.722,'S',2,alum)
    for q in (102.761,108.672):
        sash(-19.752,q,6.015,2.772,1.724,'W',3,alum)
        sash(-8.646,q,6.015,2.144,1.718,'E',3,alum)
    sash(-12.493,111.338,2.583,1.755,1.196,'S',3,umber)
    sash(-13.629,108.118,2.538,3.694,1.417,'W',4,umber)
    cabinet('io',-14.029,112.641,4.484,1.724,.831)
    cabinet('wc',-16.386,101.524,3.463,2.104,.434)
    cabinet('tickets',-11.806,111.336,3.469,2.307,.412)
    cabinet('guide',-19.425,105.536,2.646,2.153,1.15,'E')
    cabinet('exitRight',-12.021,103.366,3.502,1.783,.402,'N')
    cabinet('toward2',-13.631,110.317,3.501,1.592,.379,'W')
    readers(-15.373,108.449,h,[-1.462,-.556,.397,1.69])
    machine(-14.017,105.03,h,'W')
    machine(-10.711,111.741,h,'S')

def io_taxi():
    # Photographs from both sides show a thin, four-scallop sign on a
    # diagonal row of five posts. The three eastern bays have white rails.
    # The western opening remains clear for people coming from the steps.
    global P
    save=P
    angle=math.radians(23)
    u,v=math.cos(angle),math.sin(angle)
    pitch_x=.624
    def site(x,z=0):
        d=x-4*pitch_x
        return -15.976+d*u-z*v,119.049+d*v+z*u
    def rotated(x,y,h):
        a,q=site(x,-y)
        return save(a,-q,h)
    P=rotated
    centre=2*pitch_x
    if not fine:
        for j in range(5):
            x=j*pitch_x
            post(x,0,.71,2.993,.049,.047,white)
            points['feet'].append([*site(x),.71])
        for h in (.892,1.819):
            b(2.5*pitch_x,0,h,3*pitch_x,.038,.037,white)
        for j in range(1,4):
            for k in range(1,5):
                post((j+k/5)*pitch_x,0,.882,1.827,.021,.023,white)
        for j in range(4):
            def vertex(k):
                t=k/8
                x=(j+t)*pitch_x
                top=2.993+.099*math.sin(math.pi*x/(4*pitch_x))
                curve=math.sqrt(max(0.,1-(2*t-1)**2))
                # Raise the western arch over the walking lane.
                edge=2.786+.063*curve if j==0 else 2.403+.231*curve
                return x,top,edge
            for i in range(8):
                x,a,y=vertex(i)
                e,k,w=vertex(i+1)
                rim=[(x,-.027,a),(e,-.027,k),(e,.027,k),(x,.027,a)]
                prism(rim,[(r,z,y if r==x else w) for r,z,_ in rim],0x2a5789,ends=False)
                beam((x,.026,y),(e,.026,w),.026,.025,white)
                beam((x,.026,a),(e,.026,k),.027,.032,white)
        # From the ramp the grid is on the left and the opening on the
        # right. Use the same neutral rank description on its reverse.
        label('taxi',*site(centre,.031),2.936,1.617,.153,-angle)
        label('taxi',*site(centre,-.031),2.936,1.617,.153,math.pi-angle)
        b(1.447*pitch_x,.047,1.699,.394,.068,1.512,0xd8a94e)
    else:
        for i in range(5):
            b(1.447*pitch_x,.089,2.181-i*.091,.205,.024,.032,0x795c3e)
        for j in range(5):
            b(j*pitch_x,0,.765,.063,.065,.108,alum)
    P=save


def io_square():
    part('OmiyaSquare')
    io_taxi()
    h=io_west_floor
    # The city survey gives separate rises outside and inside. Ease out the residual
    # difference to the game's terrain beyond the bottom of the street ramp.
    paving(-20.178,-8.616,114.16,119.247,.71,0x8c8882)
    slope(-14.397,119.247,125.822,.71,.085,11.562,0x817d77,False)
    steps((-14.941,114.903,.71),(-14.941,114.16,h),4.367,2)
    if not fine:
        for x in (-11.769,-9.257):
            railing((x,114.17,h),(x,119.12,.71),.89,0x7c7972)
        top=[(-11.827,114.16,h),(-9.181,114.16,h),(-9.181,119.09,.711),(-11.827,119.09,.711)]
        prism(top,[(x,q,.694) for x,q,_ in top],0x837b73,10)
        beam((-10.514,114.161,h+.009),(-10.514,119.09,.722),.274,.024,yellow)
        tactile(-10.514,119.1685,.71,.274,.157)
        beam((-10.514,119.247,.719),(-10.514,125.771,.094),.274,.024,yellow)
        tactile(-10.516,113.911,h,.284,.935)
        tactile(-14.955,115.338,.71,4.262,.306)
        railing((-12.588,114.151,h),(-12.588,119.143,.708),.806,iron)
        upright(-8.861,118.922,.71,3.185,.089,.091,paint)
        b(-8.861,118.922,2.974,.599,.127,.566,iron)
        label('bus',-8.861,118.99,2.973,.569,.532)
    else:
        for i in range(14):
            q=114.343+i*.347
            post(-12.587,q,.71,1.838-(q-114.166)*.061,.029,.031,zinc)

def izumiomiya():
    io_platform()
    io_east()
    io_west()
    io_square()
