"""Emi Park before renovation, at s = 8800 m in the Grounds mesh.

Public layout (Osaka City, annexes 9 and 12) and the original aerial view
are registered in docs/namba/decisions.md. Ground colours, lamp heights,
facade finishes and furnishings are inferred. No photograph is embedded.
"""

def emiClearing():
    # Surveyed fence shared with the exclusion applied to filler houses.
    ring = json.loads((root.parents[1]/'src/world/north/emi-site.json').read_text())
    if not fine:
        solid(ring,-.14,.132,0x898377,3,False,True)
        cap(ring,.132,0xc7b797,9)
        # Bare ground. Broken margins of coarse fill, no trees on the
        # former school site and no assumption about future construction.
        verge = rim(ring,-3.14,True)
        ribbon(ring+[ring[0]],verge+[verge[0]],.151,0xa89978,9)
        cap([(83,8.8),(121,11.1),(135,15.8),(165,14.2),(173,18.8),(169,31.4),
             (147,27.7),(118,29.1),(100,25.2),(85,26.7)],.16,0xc2b497,9)
        cap([(105,45),(122,33.7),(144,34),(155,40),(160,55),(147,74),
             (140,90.9),(120,90.2),(105,79.1),(109,65.8)],.166,0xcdbd9c,9)
        # Sheet metal enclosure. Make the folds continuous around the
        # angled north-east corner, without doubling the ball-stop net.
        strip(ring,.23,.134,.34,0x898680,3,loop=True)
        strip(ring,.097,.34,2.16,0xd5d4c9,10,loop=True)
        strip(ring,.142,2.16,2.225,0x777d78,10,loop=True)
        # The short paved L at the north-east corner.
        cap([(127.6,104.6),(138.4,107.2),(144.1,96.1),(139.9,95.3),
             (136.5,102.5),(128.3,100.9)],.194,0xb6b3a6,3)
    else:
        for a,b in sides(ring):
            count=math.ceil(length(a,b)/3.65)
            for j in range(count):
                u,v=lerp(a,b,j/count)
                box(u,v,1.24,.154,.152,1.88,0xafb4ac,10,True)
        for x,y in [(130.2,103.5),(133.6,104.25),(137,105),(139,101.6),(140.5,98.35)]:
            turned(x,y,[(.195,.41,.41,0x838782,10),(.23,.39,.39,0x767b78,10)])
            cap(ellipse(x,y,.39,.39,12),.23,0x666b69,10)

def emiHall():
    # 19.10 m along the south face and a 7.20 m end wall. Stairs and
    # entrance at one end, the longer meeting room in three window bays.
    x,y,w,d=39.26,35.58,19.1,7.2
    if not fine:
        box(x,y,3.285,w,d,6.33,0xd8d4c7,1,True)
        box(x,y,6.55,w+.49,d+.46,.245,0x758184,5)
        box(x,y,3.31,w+.18,d+.2,.236,0xb7b9b5,3)
        for m in [-1,1]:
            z=y+3.66*m
            for k in [1.78,4.91]:
                for u,b in [(-7.31,2.87),(-3.15,1.14),(.98,2.8),(4.29,2.8),(7.44,2.78)]:
                    box(x+u,z,k,b,.128,1.38,0x9caeb2,6,True)
            box(x,y+3.76*m,6.716,w+.479,.127,.131,0xd0d0c6)
        box(29.651,y,1.435,.165,1.98,2.59,0x94a5a5,6,True)
        box(29.651,y,4.85,.153,2.4,1.21,0x9da7a6,6,True)
        box(29.014,y,2.876,1.69,3.38,.163,0xb9b5ac,10)
        box(29.19,y,.234,1.22,3.125,.216,0xbfbeb3,3,True)
    else:
        for m in [-1,1]:
            for u in [-9.12,-5.4,-1.01,8.993]:
                box(x+u,y+3.81*m,3.259,.091,.122,6.24,0x83847f,10,True)
            for k in [1.78,4.91]:
                for u,b in [(-7.31,2.87),(-3.15,1.14),(.98,2.8),(4.29,2.8),(7.44,2.78)]:
                    box(x+u,y+3.76*m,k-.705,b+.23,.276,.085,0xa4a397)
            for j in range(4):
                box(x+3.1+1.14*j,y+m*.77,7.08,1.003,1.039,.86,0xc4c7be,1,True)
                box(x+3.1+1.14*j,y+m*.77,7.531,.87,.97,.048,0x6f7676,8)
        for j in range(11):
            box(x-8.74+1.75*j,y,6.695,.058,d+.18,.058,0x96a1a1,10)

def emiShelter():
    x,y=44.35,11.04
    # The city photograph shows a central post, a broad polygonal
    # parasol and a fixed table. The blue climbing hill is asymmetric.
    if not fine:
        box(x,y,.196,5.22,5.06,.14,0xb5aa8c,3,True)
        box(x,y,1.778,.21,.21,3.02,0x5b5148,2,True)
        turned(x,y,[(2.56,2.61,2.61,0x806a4f,2),(2.78,2.64,2.64,0x694f3f,2),
                    (3.51,.146,.146,0xd7b587,4)],8)
        cap(ellipse(x,y,.146,.146,8),3.51,0x90694e)
        cap(ellipse(x,y,2.61,2.61,8),2.56,0x91745b,2,True)
        box(x,y,.91,1.675,1.18,.105,0xb68759,2)
        for m in [-1,1]:
            box(x,y+m*1.1,.698,1.92,.474,.103,0xb78356,2)
            for i in [-1,1]:
                box(x+i*.66,y+m*1.1,.457,.163,.156,.386,0x604e41)
        # Cast stone sandpit with raised kerb.
        path=[(33.21,21.61),(37.22,21.75),(38.4,25.6),(36.79,28.12),(32.21,27.17)]
        cap(path,.173,0xebd3a0,9)
        strip(path,.39,.12,.462,0xc1876d,2,loop=True)
        base=ellipse(44,22.77,3.6,3.27,20)
        top=ellipse(44.5,23.04,2.86,2.44,20)
        upper=[(u,v,1.583+.242*(u-44.5)) for u,v in top]
        for j,p in enumerate(base):
            face([(*base[j-1],.121),(*p,.121),upper[j],upper[j-1]],0x427aa7,10)
            face([upper[j-1],upper[j],(44.5,23.04,1.583)],0xdcc798,3)
    else:
        for j in range(6):
            for b in range(2):
                a=pi*(1.17+.128*j+.057*b)
                u,v=44+3.6*cos(a),22.77+3.27*sin(a)
                wallpoint=(44.5+2.86*cos(a),23.04+2.44*sin(a))
                pu,pv=lerp((u,v),wallpoint,.28+.38*b)
                z=.12+(.28+.38*b)*(1.463+.242*(wallpoint[0]-44.5))
                box(pu,pv,z,.206,.22,.105,0x274f6b)
        # Blue exercise frames by the entrance.
        for x0 in [34.86,35.61]:
            for y0 in [8.96,10.28]:
                box(x0,y0,1.057,.082,.092,1.876,0x39678d,10,True)
            box(x0,9.62,2.015,.082,1.38,.091,0x416e8a,10)

def emiStores():
    # The two short rows run along the inside of the ground's north
    # and west fences, leaving the middle clear.
    def hut(w=3.245,d=2.33,h=2.34):
        if not fine:
            box(0,0,.156+h/2,w,d,h,0xa5aaa1,1,True)
            box(0,0,.206+h,w+.19,d+.24,.16,0x9ba9aa,5)
            box(0,-d/2-.033,.127+h*.43,w-.51,.084,h*.87,0xc4c6bd,8,True)
        else:
            box(0,-d/2-.087,1.11,.053,.058,1.82,0x888e89)
            for m in [-1,1]:box(.116*m,-d/2-.137,1,.069,.1,.322,0x5c6363)
    for j in range(10):
        x=41.7+3.76*j
        rotateSite(x,81.04+(x-32.96)*.28,.273,hut)
    rotateSite(84.63,95,.273,hut,5.844,3.262,2.584)
    for j in range(5):rotateSite(33.76,45.03+3.91*j,pi*.5,hut)
    for x,y in [(34.31,75.77),(47.93,82.61),(72.93,89.71),(90.27,78.1),
                (94.16,52.05),(79.01,44.78),(54.3,42.8),(31.84,63.05),
                (32.83,29.51),(43.48,30.51),(39.55,8.31)]:
        if not fine:
            box(x,y,2.789,.147,.129,5.35,0x636969,10,True)
            box(x,y,5.54,.664,.53,.231,0x929997,10)
        else:
            box(x,y,.477,.374,.364,.682,0x858882,3,True)
            box(x,y,5.402,.584,.396,.092,0xf5f1d9,10)

def emiPark():
    emiClearing()
    emiHall()
    emiShelter()
    emiStores()
