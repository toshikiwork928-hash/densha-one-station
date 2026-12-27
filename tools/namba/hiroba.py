"""The pedestrian forecourt of the Nankai building and the SkyO side.

The GSI photo predates pedestrianisation. Paving and edge objects follow
the newer Nankai north-side photo, not the obsolete central taxi loop.
"""

def northFront():
    # Set-back two-storey pale blue crown with vertical bronze caps.
    # This is still part of the Nankai object, measured from s=10000.
    if not fine:
        ring=rect(32.82,174.47,59.14,17.2)
        for i,(p,q) in enumerate(sides(ring)):
            if i==0:continue
            wall([p,q],33.13,35.22,0x969c92,1)
            for k in range(2):
                z=35.22+3.59*k
                bands(p,q,z,z+3.59,0xc6f1e7,14,round(length(p,q)/2.36))
                beam((*p,z+.06),(*q,z+.06),.21,.22,0x566261)
            ribs(p,q,34.98,42.66,2.08,0x576462,.112)
        cap(ring,42.39,0x799896,5)
        strip(ring,.41,42.34,42.71,0x718e8e,10,True,True)
        box(32.81,176.31,42.85,56.32,1.48,.92,0x556b38,9,True)
        for k in range(5):box(10.09+11.05*k,176.11,43.57,10.44,1.71,1.1,0x687a43,9)
        # Porch under the north arcade. Ceiling lights stay within the
        # footprint. Stone niches hold the clock and station sign.
        for x in [clockBay,displayBay]:
            box(x,189.14,19.55 if x>0 else 20.38,6.63,.72,16.47,0x496258,10)
            for side in [-1,1]:
                box(x+side*3.53,189.56,20.32,.55,.84,18.38,0xb2a58d,1)
            box(x,189.46,32.06,7.09,1.51,5.62,0xd5c8ad,1)
            box(x,189.47,34.96,7.69,1.78,.48,0xc6b799,10)
            if x>0:
                # The department-store display is not a second clock.
                # Two cloth panels suggest a changing exhibition. Do not
                # reproduce a particular ad or a seasonal date.
                box(x,189.59,19.55,6.47,.17,16.47,0xd9d4b9,1)
                for j,c in enumerate([0x6e98ab,0xebe4d8]):
                    u=x+(-1 if j==0 else 1)*1.43
                    box(u,189.71,18.77,2.66,.09,11.92,c,10)
                    for k in range(5):
                        box(u,189.794,21.51-k*1.47,.763,.11,1.19,
                            0xe6e8e0 if not j else 0xa5352a,15)
                box(x,189.69,12.49,5.59,.118,1.12,0x707d95,10)
                box(x,189.64,26.74,6.23,.74,3.35,0xdfd6c3,1)
                continue
            # Stone voussoirs follow the clock opening.
            for j in range(15):
                a,b=j*pi/15,(j+1)*pi/15
                p=(x+cos(a)*2.77,189.8,34.96+sin(a)*2.68)
                q=(x+cos(b)*2.77,189.8,34.96+sin(b)*2.68)
                beam(p,q,.87,1.48,0xcbbca0,1)
                face([(x,190,34.96),(x+cos(a)*2.71,190,34.96+sin(a)*2.61),
                    (x+cos(b)*2.71,190,34.96+sin(b)*2.61)][::-1],0xb5a98d,1)
        for x in range(-9,66,5):
            box(x,189.18,6.21,3.57,.21,.105,0xffe2ac,7)
        for x in [-13.16,-5,14,31,47,64]:
            box(x,188.62,2.91,.79,.87,5.84,0x706e65,1,True)
    else:
        # Mesh fence above the rounded cornice, supported along the rim.
        edge=arc(66.1,170.25,17.64,17.64,0,pi/2,6)
        edge+=arc(-13.67,170.25,16.44,17.64,pi/2,pi,6)
        for a,b in zip(edge,edge[1:]):
            for z in [35.27,35.94,36.55]:
                beam((*a,z),(*b,z),.055,.067,0xa4a49e)
            n=math.ceil(length(a,b)/2.2)
            for k in range(n):
                x,y=lerp(a,b,k/n)
                if abs(x-clockBay)<3.1:continue
                box(x,y,35.79,.069,.069,1.715,0xb4b4ac,10)

def plazaWell(x,y,w,d):
    # Small subway portals with a raised curb, grille, treads and
    # aluminium handrails. The stairs disappear below the pavement.
    u,v=x-w/2,x+w/2
    if not fine:
        box(x,y,.197,w,d,.056,0x474c4b,8)
        for j in range(6):
            box(u+.23+j*.389,y,.334-j*.021,.371,d-.408,.077,0x6d7173,10)
        for side in [-1,1]:
            a=y+side*(d/2-.108)
            box(x,a,.51,w,.267,.658,0x968d78,1,True)
            box(x,a,1.765,w,.157,1.858,0x9ea6ab,14)
            for j in range(6):
                box(u+.081+j*(w-.162)/5,a,1.64,.171,.215,2.5,0x6d7477,10)
            box(x,a,2.74,w,.208,.18,0x797e7d,10)
        box(v-.12,y,1.6,.235,d,2.734,0x7f8c92,14)
        box(x,y,2.955,w+.66,d+.54,.374,0x61696f,10)
        box(x,y,3.141,w+.59,d+.47,.166,0x9fa8ad,10)
        box(u-.19,y,2.737,.13,d-.444,.35,0x535c64,10)
        box(u-.262,y,2.652,.077,d-.577,.144,0xffe9b8,7)
    else:
        for j in range(7):
            box(x,y-d*.47+d*.157*j,3.241,w+.573,.08,.069,0xb6b5b4,10)
        for a in [-1,0,1]:
            b=y+a*(d*.5-.365)
            beam((u+.05,b,1.417),(u+2.71,b,.291),.079,.081,0x746856)
            box(u+.34,b,.92,.082,.082,1.01,0x82765f,10)

def squareFurniture():
    # December 2025 setting-out drawing. Heights are relative to the
    # pavement, including the 1100 / 770 / 660 / 550 / 440 / 330 steps.
    def platform(x,y,w,d,h,c=0xbfc0ba):
        if not fine:
            solid(rect(x,y,w,d),.184,.18+h,0x979992,1,c,True)
        elif h>.32:
            box(x,y-d/2+.062,.186+h,w-.04,.11,.018,0xdeddd6,1)
    platform(22.26,8.14,7.1,7.79,1.10,0xcac8bf)
    platform(26.84,6.37,4.22,10.26,.77,0xb8bab5)
    platform(21.92,14.04,7.59,3.97,.66)
    platform(13.87,12.06,3.6,3.9,.55)
    platform(19.38,2.97,3.59,2.76,.55)
    for j in range(6):
        platform(29.261+j*.554,8.23,.537,8.01,.66-j*.11,0xadaeaa)
    for j in range(4):
        platform(27.66,11.79+j*.543,3.29,.531,.55-j*.11,0xb7b6af)
    platform(13.09,23.04,2.31,2.61,.33)
    platform(18.51,26.98,2.35,2.13,.33)
    platform(28.87,19.29,2.95,2.79,.55)
    platform(29.74,16.67,2.15,2.34,.33)
    # Each crown grows from a separate soil well. A border of stone
    # doubles as a seat. Keep the trunks out of the steps.
    if fine:return
    for k,(x,y) in enumerate([(11.3,25.52),(20.83,25.76),(6.87,18.78),(16.48,15.61),
              (10.02,9.33),(4.34,2.61),(16.58,3.09),(23.64,-1.98),
              (9.88,-3.07),(13.64,-10.67)]):
        top=.51 if k in (3,5,6,7) else .62
        solid(rect(x,y,3.38,3.28),.17,top,0xaaa9a0,1,0xc6c9c6,True)
        cap(rect(x,y,1.93,1.85),top+.02,0x534e41,9)
        foliage('Hiroba',x,y,top+.02,5.48+1.38*cos(k*3.71),2.43+.478*sin(x))
        if k%3:
            sign=1 if k%2 else -1
            box(x,y+1.32*sign,top+.035,2.87,.472,.07,0xa28b6a,2)
            for j in [-1,1]:
                box(x,y+(1.32+j*.085)*sign,top+.072,2.84,.018,.011,0x705e47,2)

def hiroba():
    part('Hiroba')
    # North edge in local metres from s=10208.
    if not fine:
        ground=[(-40,-36.1),(-30.57,-36.1),(-25.8,-24.4),(-13.45,-19.86),
                (67.11,-19.86),(79.8,-25),(84,-36),(94,-36),(94,13),
                (71,29.45),(-38,29.45)]
        solid(ground,.024,.166,0x777979,11,0x989b9b,True)
        cap([(-34.5,-10.5),(92.6,-13),(92.6,15.87),(-34.5,16.4)],.179,0x9a9c9c,11)
        # Neutral paving. The accents across it are recessed channels
        # and tactile paths leading to the two subway entrances.
        for k in range(17):
            x=-32.6+7.64*k
            cap(rect(x,1.5,.167,28.22),.196,0x798084,11)
        for y in [-10.11,-4.16,1.17,7.54,13.34]:
            cap(rect(27.4,y,121.2,.148),.203,0x7f8789,11)
        strip([(-35.18,-13.63),(28.39,-15.02),(28.39,-17.35),(39.39,-17.35),
              (39.39,-15.56),(74.25,-16.2),(89.5,-24.63),(89.86,-35.21)],.32,.172,.222,0xc8ab66,4)
        strip([(-33.4,21.78),(-3.8,20.89),(-3.8,-5.4),(3.6,-5.4),
               (3.6,-13.94)],.309,.186,.225,0xc6a864,4)
        strip([(34.67,19.13),(75.85,19.22)],.311,.186,.222,0xb89b56,4)
        # Keep open the space in front of the colonnade.
        for x,y in [(-28,-9.6),(-8.2,-9.6),(2.08,-9.6),(22.7,-9.6),(44,-9.6),
                    (60.41,-9.6),(81.62,-9.6),(-28,17.91),(-8.2,17.91),
                    (35.71,17.91),(60.41,17.91),(76.17,17.91)]:
            box(x,y,4.82,.164,.17,9.33,0x5f6562,10,True)
            box(x,y,.551,.38,.39,.766,0x494d4c,10,True)
            for d in [-1,1]:
                box(x+d*.49,y,9.51,1.128,.191,.174,0x555953,10)
                box(x+d*.915,y,9.4,.52,.37,.108,0xffefce,7)
        for i in range(9):
            x=-32.42+i*4.28
            box(x,24.28,.75,.377,.383,1.17,0x737876,10,True)
            box(x,24.28,1.11,.39,.39,.098,0xccccbb,10)
    plazaWell(34.46,-13.73,9.28,3.32)
    plazaWell(72.56,-9.84,6.08,4.86)
    squareFurniture()
