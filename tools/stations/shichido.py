"""Shichido. The upper slab datum and existing viaduct determine all floor heights."""
def island_canopy():
    part('ShichidoBay')
    h = level + 3.42
    web, zinc, neutral = 0xafa993, 0x757875, 0x8e8980
    if not fine:
        b(0,0,h-.095,.35,154,.21,zinc)
    for side in (-1,1):
        for j in range(14):
            q=-71.5+j*11
            if not fine:
                # Folded apron, valley, corrugated top and open underside.
                beam((.145*side,q,h),(2.82*side,q,h+.435),10.999,.098,neutral,5)
                b(2.803*side,q,h+.336,.127,10.999,.271,zinc,10)
                b(2.735*side,q,h+.47,.267,10.999,.07,0x5b605f)
                for x in (.56,1.52,2.38):
                    b(side*x,q,h-.067+(x-.145)*.162,.079,10.999,.126,web)
            else:
                b(1.16*side,q,h+.054,.058,10.999,.065,shadow)
                for offset in (-4.1,-1.37,1.37,4.1):
                    beam((.18*side,q+offset,h-.087),(side*2.71,q+offset,h+.324),.052,.058,0x656964)
        for q in (-64,-44,-24,-6,6,24,44,64):
            if not fine:
                lights(side*1.72,q,h-.16,1.55)
                for dz in (-.58,.58):
                    post(side*1.72,q+dz,h-.15,h+.171,.032,.032,iron)
        for q in (-37,37):
            if not fine:
                x=side*1.94
                b(x,q,h-.672,.61,.105,.62,iron)
                for dx in (-.237,.237): post(x+dx,q,h-.41,h+.146,.041,.041,zinc)
                for d in (-1,1):
                    label('track1' if side==1 else 'track2', x,q+d*.06,h-.672,.57,.58,'S' if d>0 else 'N')
    for q in [0]+[s*(14+10*i) for i in range(7) for s in (-1,1)]:
        # The middle bent lands on the elevator crosshead. No post down the stairs.
        if not fine:
            if q:
                obstacle('roof-post',0,q,.46,.48)
                post(0,q,level,level+.156,.45,.47,0x99968c,10)
                post(0,q,level+.15,h-.46,.219,.234,0xb4b7ae,10)
                for x in (-.128,.128):post(x,q,level+.15,h-.52,.042,.275,0xb0b6b4)
            else:
                post(0,q,level+2.58,h-.33,.52,.48,alum)
            post(0,q,h-.56,h-.15,.37,.31,web)
        for side in (-1,1):
            if not fine:
                beam((.126*side,q,h-.325),(side*2.754,q,h+.076),.117,.35,web)
                for d in (-.182,.179):
                    beam((.126*side,q,h-.325+d),(side*2.754,q,h+.076+d),.244,.037,0xa19d89)
            else:
                for x in (.26,1.27,2.39):
                    b(x*side,q,h-.346+x*.153,.037,.21,.342,0x969380)
                b(.17*side,q,h-.431,.126,.29,.375,0x928e7d)
                for dz in (-.17,.17):b(.17*side,q+dz,h-.39,.064,.054,.067,0x714d36)
                if q:
                    for dz in (-.171,.171):
                        b(.165*side,q+dz,level+.18,.057,.06,.063,iron)
                    if abs(q) in (14,44):
                        b(.154*side,q,level+1.65,.02,.27,.72,white)
                        b(.167*side,q,level+1.907,.01,.25,.16,blue)
    if not fine:
        b(0,0,h-.354,.276,28,.254,web,10)

def shichido_top():
    part('ShichidoAccess')
    m=5.55
    if not fine:
        # [centre Q, width, length]. Headroom above the lower treads also
        # requires a slot in the soffit, longer than the platform opening.
        kit['floorCuts']=[[-6.35,1.46,5.50],[0,1.71,1.92],[6.54,1.46,5.68]]
        kit['deckCuts']=[[-5.385,1.60,7.53],[0,1.84,2.03],[5.51,1.60,7.84]]
        obstacle('escalator',0,-6.415,1.66,5.96)
        obstacle('lift',0,0,1.944,2.1)
        obstacle('waiting-room',0,2.32,1.92,2.34)
        obstacle('stairs',0,6.53,1.66,5.91)
    # Keep a clear transverse path between the shaft and the cheek of
    # either upper flight. The tilted glass has a 0.32 m end projection.
    steps((0,2.125,m),(0,9.38,level),1.27,28,0xa69f92,0xe8c354)
    # Static escalator tread and comb model. Running direction indicated above the landing.
    n=27
    comb=2.02
    run=9.1-comb
    for j in range(n):
        q=-comb-(j+.5)*run/n
        z=m+(level-m)*(j+1)/n
        if not fine:
            b(0,q,z-.155,1.105,run/n,.31,0x606365,10)
        if fine or j==n-1:
            if j==n-1 and fine:continue
            b(0,q+.101,z+.007,1.08,.031,.014,yellow)
    if not fine:
        beam((0,-comb,m-.16),(0,-9.1,level-.16),1.21,.24,shadow)
        for q in (-9.2,9.50):
            b(0,q,level+.018,1.398,.195,.036,0xd9b23b)
        b(0,9.21,level+2.57,1.9,.135,.45,iron)
        label('exit',0,9.285,level+2.57,1.82,.391)
        b(0,-8.72,level+2.57,1.8,.125,.411,iron)
        label('es',0,-8.787,level+2.57,1.73,.366,'N')
        for x in (-.68,.68):
            for q in (-8.72,9.21):post(x,q,level+2.77,level+3.46,.038,.038,shadow)
    for s in (-1,1):
        if not fine:
            beam((s*.616,-2.345,m+.558),(s*.616,-9.1,level+.33),.123,1.13,leaf,6)
            beam((s*.616,-comb,m+.957),(s*.616,-9.1,level+.957),.147,.097,shadow)
            b(.616*s,-9.218,level+.89,.139,.289,.148,shadow)
            for a,u in ((-9.1,-3.6),(3.7,9.38)):
                x=s*.769
                span(x-.05,x+.05,a,u,level,level+.877,0xbdbbae,10)
                b(x,(a+u)/2,level+1.019,.113,u-a,.056,0x8a9395)
                for q in (a+.05,(a+u)/2,u-.05):
                    post(x,q,level+.88,level+1.01,.055,.055,alum)
        else:
            for a,u in ((-9.1,-3.6),(3.7,9.38)):
                for q in (a+.17,u-.17):
                    b(s*.821,q,level+.65,.013,.26,.22,0xeee9d6)
            b(s*.605,-9.327,level+.48,.075,.022,.29,0xf3b845,7)
    # Continuous shaft, stainless doors opening to the west, lit position indicators.
    if not fine:
        span(-.817,.818,-.924,.924,.12,level+2.59,0xbab7ae,1)
        for z in (.14,level):
            post(-.847,0,z,z+2.32,.063,1.73,iron)
            for side in (-1,1):
                post(-.896,side*.315,z,z+2.112,.047,.616,alum,10)
            b(-.893,0,z+2.22,.04,.43,.137,shadow)
            b(-.923,0,z+2.218,.023,.123,.061,0x9bb553,7)
            b(-.896,.752,z+1.15,.068,.097,.3,stone)
            b(-.907,-.732,z+1.43,.036,.19,.195,blue)
            label('lift',-.949,-.728,z+1.43,.182,.18,'W')
        b(0,0,level+2.613,1.8,2.05,.112,iron)
        # Waiting room between lift and stairs. Window mullions echo the ticket office.
        span(-.905,.905,1.19,3.45,level,level+.68,0x96938b,3)
        span(-.903,.903,1.195,3.445,level+.68,level+2.16,glass,6)
        b(0,2.32,level+2.29,1.918,2.332,.26,paint,1)
        for s in (-1,1):
            for q in (1.21,2.28,3.41):post(s*.913,q,level+.65,level+2.2,.062,.069,iron)
            for h in (.685,2.113):
                b(s*.917,2.315,level+h,.063,2.28,.074,alum)
            b(s*.919,2.8,level+.357,.035,1.04,.71,leaf,6)
            label('waiting',s*.948,2.29,level+2.298,1.16,.20,'W' if s<0 else 'E')
        post(0,3.463,level+.657,level+2.125,.065,.052,iron)
    else:
        for s in (-1,1):
            b(.95*s,2.325,level+1.31,.016,2.27,.066,0xe5e7dc)
            for q in (1.69,2.89):
                b(.941*s,q,level+1.08,.017,.015,.322,iron)

def mezzanine():
    part('ShichidoMezz')
    m=5.55
    soffit=rise-1.10  # underside of the existing viaduct in structures.ts
    # Two parallel lower flights bracket a direct elevator. West flight heads
    # frame the north and south clear landings on the intermediate level.
    for side in (-1,1):
        q=2.003*side
        steps((-10.78,q,.14),(-2.47,q,m),1.94,31,0xb7b1a7,0xe9d07e,'x')
        if not fine:
            span(-10.78,-2.47,q-1,q+1,.14,.26,stone)
            b(-10.98,q,.158,.394,2.0,.036,yellow)
            b(-10.87,q,2.69,.14,1.96,.49,iron)
            label('up',-10.949,q,2.69,1.86,.427,'W')
            post(-10.874,q,2.92,3.34,.05,.075,iron)
            # Frames clear the old transverse pier and the adjacent road.
            for x in (-6.3,6.3):
                post(x,side*3.52,ground_seat,soffit,.84,.683,0xaca99e,10)
            for x in (-3.976,3.976):
                b(x,side*3.52,7.673,6.25,.698,.45,0xb5aea2,10)
            span(-2.47,2.18,q-1.04,q+1.04,m-.249,m,0xc0bbb2,10)
            railing((-2.35,side*3.038,m),(-.861,side*3.038,m))
            railing((.86,side*3.038,m),(2.14,side*3.038,m))
            railing((side*2.14 if side>0 else -2.43,-.953,m),
                    (side*2.14 if side>0 else -2.43,.953,m))
            lights(1.565,side*1.91,7.797,soffit=soffit)
    if not fine:
        for x in (-1.66,1.52):
            b(x,0,m-.126,1.62 if x<0 else 1.32,1.924,.252,0xbcb6a7,10)
        for s in (-1,1):
            # Stair enclosure stays well outside the through route to the lift.
            span(-10.66,1.8,s*2.995-.087,s*2.995+.087,.14,2.42,paint,0)
            b(0,s*3.153,2.49,4.6,.14,4.78,0xe1ded6,1)
            # Enclose the upper flights and intermediate landings below the
            # girder. The deck and the stair throat remain open between them.
            span(-10.819,-.858,s*3.16-.065,s*3.16+.065,2.44,7.881,0xd9d4c9,0)
            span(.859,2.189,s*3.16-.065,s*3.16+.065,4.88,7.881,0xd9d4c9,0)
            for x in (-.94,.94):
                b(x,s*6.296,6.598,.148,6.269,2.561,0xccc9b7,0)
            b(0,s*9.434,6.592,1.893,.092,2.568,stone)
            lights(1.84,s*2.611,7.722,.735,soffit=soffit)
        b(2.3,0,3.97,.23,6.45,7.886,paint,1)
        for q in (-1.75,1.75): lights(-5.72,q,7.67,3.6,True,soffit=soffit)

def shichido_concourse():
    part('ShichidoWest')
    wall=0xe0ded3
    if not fine:
        # The south end stops at the footprint of the old forecourt building.
        # Keep the north-east corner south of the existing underpass.
        span(-19.70,-.81,-3.05,10.05,ground_seat,.14,0xbfb8a8,11)
        for j in range(22):
            b(-19.723+(j+.5)*.426,3.413,.143,.012,11.627,.005,0x8b857e)
        for j in range(23):
            b(-15.228,-.211+j*.42,.143,8.921,.013,.005,0x8b857e)
        span(-19.70,-7.83,10.05,15,ground_seat,.14,0xafa99b,11)
        span(-19.70,-7.83,9.52,15,.14,3.46,wall,0)
        span(-19.70,-18.96,-3.06,-.342,.14,3.46,wall,0)
        span(-18.96,-10.72,-3.044,-2.865,.14,3.46,wall,0)
        span(-10.72,-7.83,3.18,9.52,.14,3.46,wall,0)
        span(-19.74,-10.575,-3.065,15,3.46,6.57,0xc8cbc8,1)
        span(-10.575,-7.92,3.226,15,3.46,6.57,0xabb0b2,1)
        span(-19.672,-10.575,-.342,9.52,3.33,3.46,0xe4e1d9,1)
        # The ceiling stops where the two lower flights rise. No solid lump in either well.
        span(-19.82,-7.88,9.54,15,.144,.669,0x928c83,3)
        span(-19.82,-18.959,-3.056,-.362,.144,.669,0x928c83,3)
        b(-13.87,5.963,6.637,12.292,18.276,.134,0x62696c)
        b(-19.94,5.96,6.456,.23,18.14,.19,0x868f92)
        b(-19.87,5.92,3.47,.309,18.12,.158,iron)
        b(-19.916,5.92,3.645,.265,18.12,.19,paint)
        for q in (-.233,9.36):
            post(-19.52,q,.14,3.36,.49,.288,white,0)
        b(-19.873,5.379,3.99,.196,4.46,.677,shadow)
        label('shichido',-19.981,5.379,3.99,4.39,.638,'W')
        for q in (10.44,13.14):
            b(-19.727,q,2.59,.065,1.726,.661,iron,8)
        # Existing mall walkway lands at X=-19.70. Match its 120 mm threshold.
        span(-21.07,-19.70,-.15,6.988,ground_seat,.12,0xbfb6a7,11)
        span(-19.7,-15.825,4.69,5.04,.14,.156,yellow)
        span(-17.992,-17.653,1.824,4.69,.14,.156,yellow)
        span(-17.992,-11.177,1.512,1.824,.14,.156,yellow)
        span(-18.023,-17.627,5.04,8.5,.14,.156,yellow)
        span(-17.627,-15.97,8.13,8.479,.14,.156,yellow)
        # Ticket office: a stone dado, glazed corner, canopy and the ticket machine recess.
        span(-15.62,-10.71,4.827,7.187,.14,1.033,0x766962,3)
        span(-15.571,-10.82,4.866,7.11,1.033,2.45,0x82939a,6)
        span(-15.737,-10.788,4.71,7.21,2.45,3.28,paint,0)
        # Set the back of the booth light against the projecting window frames.
        b(-15.624,5.851,1.709,.009,1.782,.984,0x99b6bd,6)
        b(-15.59,6.043,1.033,.41,2.47,.063,iron)
        b(-13.238,4.826,1.033,5.04,.326,.064,iron)
        for q in (4.846,5.491,6.638,7.086):post(-15.606,q,1.03,2.48,.093,.073,shadow)
        for x in (-15.54,-14.1,-12.68,-10.88):post(x,4.834,1.03,2.48,.091,.09,shadow)
        span(-15.44,-10.775,7.18,9.53,.14,2.91,0x837770,3)
        b(-15.594,8.37,2.66,.353,2.346,.591,iron)
        label('tickets',-15.782,8.37,2.66,2.25,.523,'W')
        # Timetable frame on the back wall and the clock above the five readers.
        b(-17.028,-2.807,1.826,1.91,.078,1.106,iron)
        label('guide',-17.028,-2.763,1.826,1.792,.995)
        post(-15.893,2.065,3.03,3.38,.032,.048,iron)
        b(-15.893,2.065,2.847,.159,.637,.54,shadow)
        label('clock',-15.982,2.065,2.847,.569,.467,'W')
        for x in (-18.36,-15.98,-12.47):
            for q in (.892,3.353,7.742) if x<-15.98 else (.892,3.353):
                lights(x,q,3.298,1.714)
    else:
        for j in range(14):
            b(-19.769,5.958,3.783+j*.189,.052,17.998,.022,0x899294)
        for q in (-1.644,12.114):
            post(-19.792,q,.664,6.49,.102,.107,0x949996)
        for i in range(15):
            b(-19.765,10.37+.296*i,1.547,.037,.026,1.629,0x968d81)
        for j in range(15):
            b(-12.644-j*.46,1.668,.163,.012,.306,.009,0xcaa04f)
    for q in (7.798,8.915):ticket(-15.681,q,.145,-1)
    gate_line(-14.033,0,.14,[.074,1.043,2.292,3.238,4.221],True)

def shichido():
    island_canopy()
    shichido_top()
    mezzanine()
    shichido_concourse()
