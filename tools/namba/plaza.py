"""Blocks framing the pedestrian square, in the station's tangent frame.

X is east and Y is north from the s=10000 datum. The old cartographic
rotary is not a street through the modern pedestrian square.
"""

def southCinema():
    part('Toho')
    # Set-back northeastern corner, diagonal approach and opaque upper
    # theatre walls with a second row of pale, folded screening.
    arcSW=arc(-10.8,251.7,13.91,13.92,pi,pi*1.5,6)
    ring=arcSW+[(55.4,237.78),(55.4,268.91),(36.5,268.91),
                (36.5,283.84),(-24.71,283.84)]
    brass,ivory,cinema=0xad936c,0xdac6a6,0xae9a83
    if not fine:
        for j,(p,q) in enumerate(sides(ring)):
            front=j<7 or j==11
            if not front:
                wall([p,q],0,54.17,0x938978,1)
                continue
            room(p,q,0,5.42,.32,.76,brass,0x88aaa6,2.87)
            room(p,q,5.42,10.19,.41,.5,0xb7ac98,0x8f8378,2.46)
            for k in range(3):
                z=10.19+k*4.81
                room(p,q,z,z+4.81,1.44,.41,0xbba992,0x95816d,3.75)
            wall([p,q],24.62,54.17,cinema,1)
            n=max(3,round(length(p,q)/1.29))
            for u in range(n):
                a,b=lerp(p,q,u/n),lerp(p,q,(u+1)/n)
                # The lower screens admit views of the shops. Above the
                # last shop floor, alternate facets enclose the auditoria.
                h=9.96 if j<6 else 23.74
                g=offset(a,b,.45)
                v=offset(lerp(a,b,.78),b,.62)
                w=offset(b,a,-.41)
                wall([g,v],h,53.67,brass if u%6==0 else ivory,1)
                wall([v,w],h,53.67,0x8e7a63,10)
            if j>=6:ribs(p,q,4.65,23.92,1.4,0xc6ae8d,.09)
        cap(ring,54.17,0x9c978d)
        for z,w,c in [(5.34,1.57,0x786758),(10.12,1.14,brass),(24.66,1.43,0xcdbb9f),
                      (43.3,1.31,0x998c76),(53.85,1.72,0xc2b8aa)]:
            strip(rim(ring,.146,True),w,z,z+.274,c,10,True,True)
        box(2.9,260.25,57.91,48.55,33.93,7.48,0x9f9990,8,True)
        box(2.9,260.25,62.12,48.92,34.16,.96,0xbab3a9,10)
        for j in range(3):rooftop(37.53,245.1+8.93*j,54.17,12.15,6.1,3.71)
        for x in [-14.28,4.36,14.12]:rooftop(x,279.83,54.17,8.71,4.44,2.4)
    else:
        for j in range(21):box(-22.3,252.91+j*1.41,7.83,.135,.153,4.3,ivory,1)
        for j in range(22):
            x=-9.98+2.99*j
            box(x,237.46,2.48,.12,.626,4.96,0x8f8677,10,True)
            box(x,237.18,4.86,2.43,.201,.158,0xffdc9e,7)
        for p,q in sides(ring):
            if length(p,q)>8:ribs(p,q,53.96,54.68,2.61,0x777267,.117)

def seikaCorner():
    part('Seika')
    # The department store on the former school site wraps the entrance
    # to the covered arcades. The east return has a solid sand-coloured
    # outer wall, while the southwest corner has nine glass levels.
    curve=arc(113.39,272.52,39.25,38.61,pi,pi*1.5,10)
    block=curve+[(126.59,233.91),(132.31,245.2),(132.31,317.17),
                 (81.58,319.66),(74.14,311.22)]
    curtain=0x70959c
    if not fine:
        for j,(p,q) in enumerate(sides(block)):
            n=max(1,round(length(p,q)/2.22))
            if j in (12,13,14):
                wall([p,q],0,49.07,0x514f4b,8)
                ribs(p,q,6.31,48.61,3.13,0x836e5b,.84)
                continue
            for k in range(9):
                z=k*5.21
                room(p,q,z,z+5.21,1.06,.55,0x404849,curtain,3.19,k<7)
            wall([p,q],46.89,49.07,0x4c5051,8)
            ribs(p,q,0,46.93,max(2.05,length(p,q)/n),0x777376,.134)
        for z in [9.62,20.04,30.46,40.88,46.14]:
            strip([block[-1],*block[:13]],1.23,z,z+.39,0xd5ded9,10,True)
        cap(block,49.07,0x908e82)
        strip(block,.43,49.07,50.12,0x7b7b72,1,False,True)
        # An inset upper level and a long terrace with a warm deck.
        crown=[(a+4.7,b+.74)for a,b in curve]+[(126.81,240.4),(126.81,314.43),(78.84,314.43)]
        solid(crown,49.07,53.9,0x575b53,8,0xaaaba3,True)
        cap(rect(76.81,291.39,4.64,37.7),49.09,0xc69758,1)
        for x in [87.17,117.87]:
            for y in [284.5,299.9]:rooftop(x,y,53.9,12.3,8.56,3.66)
        box(102.82,263.26,54.39,24.9,23.5,.98,0x9f9f96,10,True)
        cap(rect(102.82,263.26,24.4,22.91),54.91,0xbf9469,10)
        ring=ellipse(102.82,263.26,9.68,9.68,28)
        strip(ring,.45,54.92,54.97,0xeae3c6,15,False,True)
        # Emergency landing marking. The decks on this roof are not
        # one of the station's parking access roads.
        for x in [99.93,105.69]:
            cap(rect(x,263.26,1.14,8.54),55.02,0xeee5c6)
        cap(rect(102.81,263.26,4.62,1.16),55.02,0xeee5c6)
        box(120.91,277.19,56.63,8.4,5.11,5.46,0x827c72,8,True)
        # Former school street frontage, three shorter tiers in warm stone.
        side=rect(138.08,275.16,11.29,48.62)
        for p,q in sides(side):
            for k in range(3):
                z=5.68*k
                room(p,q,z,z+5.68,.95,.87,0xcfac77,0x8b785c,3.09)
            ribs(p,q,0,17.04,3.09,0xcdaa75,.86)
        cap(side,17.04,0xa18d76)
        strip(side,.49,17.04,17.74,0xd9b785,1,False,True)
    else:
        for z in [6.46,27.3,43.09]:
            strip([block[-1],*block[:12]],1.39,z,z+.119,0xc9d2d8,10,True)
        for y in [253.1+3.04*i for i in range(16)]:
            box(144.04,y,3.97,.54,.47,7.93,0xb18f63,1,True)

def kabukiHotel():
    part('Kabuki')
    # Low former theatre frontage looks east across Midosuji. Deep
    # projecting white fins surround the hotel volume set back above it.
    body=[(-126.3,212.17),(-82.87,219.8),(-82.87,266.68),(-126.3,259.43)]
    for j,(p,q) in enumerate(sides(body)):
        if fine:continue
        room(p,q,0,5.23,.24,.61,0xaba291,0xa09c88,3.2)
        if j==1:
            for k in range(4):
                z=5.23+k*4.21
                room(p,q,z,z+4.21,.42,.64,0xccb897,0x986e4d,2.41)
            room(p,q,22.07,29.13,.95,.2,0xb7b8ac,0x7e98ab,2.43)
        else:
            wall([p,q],5.23,29.13,0xb2ab9e,1)
            for k in range(4):
                z=5.67+4.2*k
                beam((*p,z),(*q,z),.76,.22,0xdbd2bd,1)
    if not fine:
        cap(body,29.13,0x978e84)
        tower=rect(-103.7,241.11,31.69,40.63)
        for j,(p,q) in enumerate(sides(tower)):
            for k in range(14):
                z=29.13+k*3.59
                room(p,q,z,z+3.59,1.03,.48,0x514a43,0x675e57,3.33)
            ribs(p,q,30.12,79.23,1.18,0xdedcd4,.245)
        cap(tower,79.39,0x948c84)
        box(-103.7,241.11,80.01,32.7,41.92,1.24,0xc9c2b7,10)
        box(-103.7,241.11,82.25,24.63,31.94,3.24,0xa59a90,8,True)
        box(-103.7,241.11,84.13,24.98,32.68,.53,0xccc3b1,10)
        for j in range(5):box(-113.7+5*j,240.85,84.76,.23,32.93,.73,0xa59b87,10)
        # Four rows of ogee gable ends, above the entrance and arcades.
        for k in range(4):
            z=5.15+k*4.21
            last=None
            for i in range(81):
                y=220.01+46.4*i/80
                a=i*pi/4
                h=z+.495+.526*cos(a)+.137*cos(2*a)
                if last:
                    face([(-80.8,last[0],last[1]-.32),(-80.8,y,h-.32),(-80.8,y,h),
                          (-80.8,last[0],last[1])],0xe4d0a8,1)
                    face([(-80.8,last[0],last[1]),(-80.8,y,h),(-82.88,y,h+1.07),
                          (-82.88,last[0],last[1]+1.07)],0x675445,10)
                last=y,h
        for y in [220.01+4.64*j for j in range(11)]:
            box(-81.96,y,10.31,1.16,.38,20.62,0xd6c5a3,1,True)
        box(-81.91,243.2,21.43,3.46,46.53,.76,0xdbc6a3,1)
        # Central gable below the first room band and overhanging eave.
        for z,reach,rise in [(21.37,12.02,6.72),(80.53,10.31,3.96)]:
            axis=-80.25 if z<30 else -87.62
            u,v=243.2,241.12
            for sign in [-1,1]:
                for k in range(8):
                    y0,y1=sign*reach*k/8,sign*reach*(k+1)/8
                    q0=(axis,(u if z<30 else v)+y0,z+rise*(1-k/8)**2)
                    q1=(axis,(u if z<30 else v)+y1,z+rise*(1-(k+1)/8)**2)
                    beam(q0,q1,.53,.47,0xdcc9a7,1)
                    if z<30:
                        p=[q0,q1,(-82.95,q1[1],q1[2]+.58),(-82.95,q0[1],q0[2]+.58)]
                        face(p if sign>0 else p[::-1],0x594d43,10)
    else:
        for j in range(40):
            y=220.5+j*1.15
            box(-82.6,y,13.83,.37,.114,15.6,0x7c675a,10)
        for z in [4.73,8.94,13.15,17.36]:
            box(-80.87,243.18,z,1.72,46.02,.132,0xffedc9,7)
