"""North-east of the JR crossing. Local origin s=8600.

Views 7 and 8, GSI 2017 and Osaka 3D city model (Project PLATEAU,
2025 edition), 51357480 and adjacent tile. The curved wall, open cores
and elbows are fitted to the existing roads. Exterior from the street
references in docs/namba/decisions.md. No imported photos or meshes.
"""

def terraceEdge(path,z,level,depth,c,glass=False):
    # The inner edge lies on the apartment wall. Continuous mitres
    # avoid the cracks between the curved balconies at long range.
    outer=rim(path,depth)
    inner=rim(path,depth-.15)
    if not fine:
        ribbon(path,outer,z+.126,0xa39a91)
        for i in range(len(path)-1):
            cap([path[i],outer[i],outer[i+1],path[i+1]],z-.158,0xa7978a,15,True)
        wall(outer,z-.158,z+.167,c,2)
        wall(outer,z+.167,z+1.117,0x9da5a7 if glass else c,14 if glass else 2)
        wall(inner,z+.126,z+1.117,0xb2a198,1,True)
        ribbon(inner,outer,z+1.117,0xddc9b4)
        for i in (0,-1):
            wall([path[i],outer[i]],z-.158,z+.126,c,1,i==-1)
            wall([inner[i],outer[i]],z+.126,z+1.117,c,1,i==-1)
        for p,q in zip(path,path[1:]):
            # Short mortared returns at both sides of the lift landing.
            room(p,q,z+.041,level,.227,.47,c,0xb6c4cb,3.4)
    else:
        for p,q in zip(outer,outer[1:]):
            count=max(1,round(length(p,q)/4.68))
            for k in range(count):
                u=lerp(p,q,(k+.5)/count)
                x,y=offset(u,q,-.69*depth)
                if length(p,q)>4.1:
                    box(x,y,z+.788,.11,.11,1.43,0x7f7265,10,True)
            beam((*p,z+1.173),(*q,z+1.173),.054,.053,0x756655,10)

def cornerLanding(p,q,z,h,c):
    # Only the projecting stack to the left has full-height doors.
    # The tile return on its right has a single wide clerestory.
    a,b,d=[lerp(p,q,t) for t in (.521,.742,.751)]
    room(p,a,z,h,.36,.281,c,0xc7d2d8,2.81)
    wall([a,b],z,z+1.474,c,2)
    wall([a,b],z+2.495,h,c,2)
    wall([a,b],z+1.474,z+2.495,0xd7dddd,7 if randomizer.random()<.27 else 6)
    wall([b,d,q],z,h,c,2)

def terraceWing(outlinePoints,top,partitions,levels,lobby,colour,roofColour,landing=False):
    # Each selected edge has a true open gallery projecting from the core.
    # The others are blind tile, doors or service windows.
    pairs=list(zip(outlinePoints,outlinePoints[1:]+outlinePoints[:1]))
    assert outline(outlinePoints)>0
    chosen=set()
    for start,stop,depth,glaze in partitions:
        chosen.update(range(start,stop))
        edge=[pairs[start][0]]+[pairs[i][1] for i in range(start,stop)]
        for j in range(levels):
            rise=(top-lobby)/levels
            z=lobby+j*rise
            terraceEdge(edge,z,z+rise,depth,colour,glaze)
    if not fine:
        cap(outlinePoints,top,roofColour,1)
        strip(outlinePoints,.184,top-.024,top+.782,colour,2,loop=True)
        for i,(p,q) in enumerate(pairs):
            if length(p,q)>6.2:
                room(p,q,.159,lobby,.55,.71,0xa26d58,0xc7cbd0,3.22)
            else:wall([p,q],.128,lobby,colour,2)
            if i in chosen:continue
            if length(p,q)>5.41 and i%3!=1:
                for j in range(levels):
                    z=lobby+(top-lobby)*j/levels
                    if i==0 and landing:cornerLanding(p,q,z,z+(top-lobby)/levels,colour)
                    else:room(p,q,z,z+(top-lobby)/levels,1.289,.71,colour,0x9dabae,3.78)
            else:wall([p,q],lobby,top,colour,2)
    else:
        for i,(p,q) in enumerate(pairs):
            if length(p,q)<6.2:continue
            for j in range(1,round(length(p,q)/2.61)):
                xy=lerp(p,q,j/round(length(p,q)/2.61))
                box(*xy,lobby*.5,.166,.162,lobby-.272,0x584f47,10,True)
            if i not in chosen and length(p,q)>7.01:
                point=offset(lerp(p,q,.07),q,.134)
                box(*point,top*.5,.135,.128,top,0x846256,10,True)

def southRound():
    part('Round')
    # The chamfer turns into a convex balcony on the diagonal street.
    # Only the low plinth spans the light court on the east.
    brick=0xe8aa91
    arcSouth=arc(56.296,7.06,17.617,19.75,-pi/2,-.742,7)
    wallLine=[(44.63,-15.11),(55.68,-14.49),*arcSouth,(68.81,-1.65),
              (72.94,1.16),(67.39,9.31),(67.16,12.21),(63.35,11.75),
              (63.17,14.29),(58.58,13.86),(58.79,10.91),(52.87,10.15),
              (51.44,22.26),(58.36,23.66),(57.65,29.02),(54.17,28.67),
              (54.01,30.65),(44.51,29.61),(44.67,28.49),(39.91,27.93)]
    end=len(wallLine)
    terraceWing(wallLine,47.98,[(2,9,1.19,False),(11,12,.871,True),
                 (end-4,end-3,.96,True),(end-1,end,1.528,False)],14,4.37,brick,0x817f7c,True)
    start,finish=wallLine[-1],wallLine[0]
    if not fine:
        # Three interrupted stretches of grey rails on the orange return.
        for i in range(14):
            z=4.37+i*3.115
            for a,b in [(.141,.205),(.639,.747),(.859,.949)]:
                strip(rim([lerp(start,finish,t) for t in (a,b)],1.652),.126,z+.17,z+1.164,
                      0x94979b if a>.22 else 0x91735e,14)
            # One balcony stack, separately slabbed, around the angled end.
            box(48.063,-15.564,z,4.897,1.935,.241,0xbb9a87,2)
            strip([(45.716,-14.978),(45.716,-16.434),(50.408,-16.434),
                   (50.408,-14.746)],.159,z+.089,z+1.146,0xbfc7c4,14)
            box(48.063,-16.435,z+1.148,4.878,.182,.098,0x63574d,10)
        for t in [.055,.527,.917]:
            x,y=lerp(start,finish,t)
            box(x-1.062,y-.12,2.269,.836,.792,4.246,0x996451,2,True)
        for t in [.226,.633,.823]:
            x,y=lerp(start,finish,t)
            box(x-1.666,y-.18,23.918,.128,.138,47.429,0xb29883,10,True)
        box(45.03,-15.15,24.032,.922,1.46,47.921,brick,2,True)
        for x,y in [(50.652,-15.29),(55.27,-14.64)]:
            box(x,y,2.216,.548,1.18,4.298,0xad7f69,2,True)
        box(52.661,-15.163,3.974,5.248,1.19,.401,0xa58671,3)
        # Low corner columns, tiled gate cheeks, entrance and bike canopy.
        solid([(40.37,10.56),(45.01,11.24),(44.33,17.43),(39.43,16.87)],
              .127,.237,0x96897e,3,0xcbb096,True)
        box(41.45,13.89,3.835,5.07,6.23,.45,0xa26a54,2)
        box(42.198,13.84,2.023,1.226,5.51,3.354,0x544840,6,True)
        for y in [11.17,16.64]:
            box(39.404,y,1.93,.61,.592,3.632,0x995e4a,2,True)
        # Stairhead against the inner end, three stepped service galleries.
        box(47.57,23.92,49.49,5.89,7.61,3.02,0xbd7b5d,2,True)
        box(47.57,23.92,51.14,6.31,7.91,.33,0xbdaca2,1)
        box(56.38,5.4,48.69,10.12,3.372,1.41,0xa5978e,3,True)
        box(56.38,5.4,49.47,10.33,3.594,.183,0xdbd4c8,1)
        for x,y in [(46.5,4.1),(47.67,-9.35),(63.58,.337)]:
            solid(ellipse(x,y,1.18,1.18,8),47.953,49.845,0x99968a,10,0xcfcabe,True)
        # Short building below the court, clearly lower than both wings.
        solid([(53.63,11.72),(57.62,12.12),(57.24,14.81),(62.19,15.01),
               (61.74,20.93),(52.63,20.12)],.124,9.91,0xb7b0a5,1,0x858784,True)
    else:
        for j in range(14):
            base=4.37+j*3.115
            for t in [.232,.537,.78,.963]:
                q=offset(lerp(start,finish,t),finish,.507)
                box(*q,base+.63,.72,.811,.76,0xc9beb0,8)
            for k in range(6):
                box(45.706+.941*k,-16.527,base+.618,.073,.072,1.074,0x716356,10)
            a,b=rim([lerp(wallLine[0],wallLine[1],t) for t in (.518,.745)],.044)
            for z in [1.46,2.52]:beam((*a,base+z),(*b,base+z),.092,.078,0x805f4c)
            for t in [0,.5,1]:box(*lerp(a,b,t),base+1.98,.082,.097,1.059,0x765a4a,10)
        for i in range(5):
            box(39.78+.159*i,13.96,.233+i*.052,.219,4.177,.093,0xc4b59f,1)
    rooftop(52.44,-6.49,47.959,3.72,4.66,1.71)

def northElbow():
    part('Elbow')
    # The north row reads as two return wings joined at one landing.
    brick=0xd99b7e
    outlineN=[(54.62,66.78),(62.87,41.03),(70.02,43.39),(64.68,61.77),
              (71.59,64.02),(74.61,52.098),(77.81,53.293),(74.88,64.62),
              (93.68,70.21),(91.06,79.27),(68.72,72.648),(69.33,70.07),
              (67.91,69.57),(68.79,65.778),(66.74,65.125),(65.42,69.95)]
    terraceWing(outlineN,42.84,[(0,1,1.58,False),(9,10,1.342,False),(15,16,1.22,False)],
                13,4.1,brick,0x96958d)
    if not fine:
        for a,b in [(0,1),(9,10),(15,0)]:
            u,v=outlineN[a],outlineN[b]
            offsets=[.095,.412,.815] if a!=15 else [.404,.74]
            for i in range(13):
                low=4.1+i*2.98
                for t in offsets:
                    p,q=rim([lerp(u,v,t-.065),lerp(u,v,t+.065)],
                            1.653 if a==0 else 1.449 if a==9 else 1.321)
                    wall([p,q],low+.203,low+.964,0x8c9296,14)
            for v0 in [.28,.51]:
                x,y=offset(lerp(u,v,v0),v,1.718 if not a else 1.524)
                box(x,y,21.51,.12,.134,42.348,0xc7ac8f,10,True)
        for a,b,h in [(1,2,43.056),(2,3,42.82),(8,9,43.08)]:
            u,v=outlineN[a],outlineN[b]
            for k in range(14):
                p,q=rim([lerp(u,v,.321),lerp(u,v,.49)],.056)
                z=.942+k*2.984
                wall([p,q],z,z+1.024,0xafc2c3,7 if (k+a)%4==1 else 6)
        # The two lift overruns follow each wing. The centre is an open
        # slot through which slim service landings turn back on themselves.
        for x,y,w,d in [(61.76,54.866,5.64,9.61),(78.119,70.52,10.01,4.34)]:
            solid(rect(x,y,w,d,.308),42.816,45.61,0xb57055,2,0x91877d,True)
            solid(rect(x,y,w+.35,d+.32,.308),45.527,45.815,0xddd1c1,1,None,True)
        for j in range(14):
            z=1.71+j*2.967
            beam((66.53,60.48,z),(72.49,62.28,z+.03),1.435,.36,0xaba49c,1)
            beam((66.42,59.74,z+.81),(72.51,61.61,z+.85),.109,1.04,0xb88772,1)
        # Street doorway and folded metal peak.
        p,q,r=(55.31,53.841),(54.419,56.521),(53.562,59.192)
        lo=[(*p,3.341),(*q,4.598),(*r,3.341)]
        hi=[(x+3.95,y+1.247,z+.098) for x,y,z in lo]
        for j in range(2):
            quad=[lo[j],lo[j+1],hi[j+1],hi[j]]
            face(quad[::-1],0xb1ada1,10);face([(x,y,z-.131) for x,y,z in quad],0x666762)
            beam(lo[j],lo[j+1],.134,.101,0xd1cabc,10)
        face(lo,0xa3a49b,8)
        for xy in [p,r]:
            box(*xy,1.76,.34,.36,3.21,0x92634e,2,True)
    else:
        for k in range(13):
            for a,b in [(0,1),(9,10)]:
                u,v=outlineN[a],outlineN[b]
                for t in [.18,.349,.575,.713]:
                    x,y=offset(lerp(u,v,t),v,.715)
                    box(x,y,4.76+k*2.98,.721,.63,.683,0xbfbcb8,8)
    rooftop(86.49,73.71,42.812,3.624,3.139,1.384)

def officeDiagonal():
    part('Diagonal')
    # Data label: business use, seven floors, measured height 46.2 m.
    # Distinguish the shuttered base and screened upper wall. No claim
    # about an exact window schedule on the concealed service side.
    plinth=[(88.61,7.51),(99.62,15.63),(101.86,12.61),(105.08,15.03),
            (81.39,48.054),(67.22,37.93)]
    warm=0xb5a399
    if not fine:
        solid(plinth,.136,5.151,0x928982,3,0x84796e,True)
        for p,q in sides(plinth):
            if length(p,q)>12:
                wall(rim([lerp(p,q,.131),lerp(p,q,.859)],.085),.236,4.183,0x8d8e86,8)
        for k in range(6):
            z=5.151+k*5.61
            for i,(u,v) in enumerate(sides(plinth)):
                if i in (0,3,5):
                    room(u,v,z,z+5.61,1.913,1.26,0xa18e88 if i==5 else warm,0xbabec0,3.58)
                    strip(rim([u,v],.082),.23,z+.162,z+.39,0xa79c92,10)
                else:wall([u,v],z,z+5.61,warm,1)
        for i in (3,5):
            u,v=plinth[i],plinth[(i+1)%6]
            for j in range(7):
                p,q=rim([lerp(u,v,(j+.22)/7),lerp(u,v,(j+.383)/7)],.101)
                strip([p,q],.33,4.832,39.02,0xc7b5a8,3)
        solid(plinth,38.794,39.359,0x8b827a,10,0x967f71,True)
        roof=rim(plinth,-.954,True)
        solid(roof,39.35,42.07,0xaba399,8,0x949391,True)
        strip(roof,.173,42.05,42.38,0xc0b3a8,1,loop=True)
        solid(rect(82.941,32.34,9.61,9.52,.63),42.064,45.818,warm,1,0x9d9d92,True)
        solid(rect(82.941,32.34,10,9.89,.63),45.79,46.22,0xc8c2b6,10,0x8a8d8b,True)
    else:
        for k in range(6):
            z=5.151+k*5.61
            for i in [0,3,5]:
                u,v=plinth[i],plinth[(i+1)%6]
                for p in [.341,.659]:
                    x,y=offset(lerp(u,v,p),v,.097)
                    box(x,y,z+2.76,.104,.131,5.24,0x807871,10)
    rooftop(90.41,19.541,42.044,5.194,6.543,1.762)

def serviceRow():
    part('Alley')
    # Five narrow buildings turn the corner towards the north wing.
    blocks=[
        ([(36.7,33.69),(42.78,34.23),(41.53,43.53),(44.95,44.07),
          (44.36,50.66),(35.31,49.67)],7,20.1,0xbfad98),
        ([(45.68,43.95),(54.12,44.71),(53.65,47.31),(50.94,47.16),
          (50.74,50.26),(45.21,50.14)],6,17.51,0x817873),
        ([(49.37,33.63),(57.37,34.57),(54.88,43.22),(48.77,42.51)],6,17.4,0xb6b2a1),
        ([(35.26,51.81),(42.73,52.67),(38.83,65.87),(33.23,64.13)],4,13.7,0x9d7b66),
        ([(44.84,52.66),(52.08,53.228),(46.97,68.786),(40.11,66.726)],8,29.4,0x9b9589)]
    for j,(ring,n,h,c) in enumerate(blocks):
        if not fine:
            for i,(p,q) in enumerate(sides(ring)):
                if length(p,q)<5.87:
                    wall([p,q],.118,h,c,3)
                    continue
                for k in range(n):
                    z=.12+k*(h-.12)/n
                    room(p,q,z,z+(h-.12)/n,.61 if k else .318,.581,c,0xc3cac8,3.08)
                    if i==len(ring)-1:
                        wall(rim([p,q],.055),z+.11,z+.58,0x736a62,8)
            cap(ring,h,0x706c69,5 if n<5 else 1)
            strip(ring,.119,h-.048,h+.541,c,1,loop=True)
        else:
            p,q=ring[-1],ring[0]
            for i in range(1,n):
                a,b=rim([p,q],.189)
                beam((*a,i*h/n),(*b,i*h/n),.219,.146,0xbbb4aa)
        (x,y)=[(39.59,40.29),(48.71,46.81),(52.38,38.16),(37.74,57.99),(46.01,59.12)][j]
        rooftop(x,y,h-.026,2.91,2.59,1.45)
    # Low shed to the east has a folded roof and follows a separate
    # access yard, visible beside the white hotel wall in view 7.
    shell=[(90.24,39.455),(111.52,53.01),(118.55,41.03),(123.31,44.04),
           (106.84,72.61),(101.232,68.973),(104.29,63.67),(100.71,61.83),
           (96.21,68.22),(87.92,58.18),(90.16,55.04),(82.45,50.1)]
    if not fine:
        solid(shell,.089,7.43,0xb2a696,1,0x8f9290,True)
        strip(shell,.188,7.356,7.837,0x9e978e,10,loop=True)
        for j in range(6):
            x,y=lerp((91.19,42.9),(107.23,53.52),j/5)
            solid(rect(x-2.148,y+3.2,2.732,8.976,.58),7.4,8.11,0x9d9995,10,
                  0x8d9aa0 if j%3 else 0xa4adb0,True)
        # The short return ends before the diagonal service building.
        solid([(102.06,24.672),(115.85,33.85),(108.42,45.35),(94.46,36.744)],
              .118,8.136,0xaea79e,8,0x988d7e,True)
    else:
        for u,v in sides(shell):
            if length(u,v)>5:
                a,b=rim([u,v],.07)
                beam((*a,4.26),(*b,4.26),.113,.288,0x837362,10)
    rooftop(105.76,34.84,8.11,6.8,4.93,1.73)

def tileStreet():
    # Keep this surface under the buildings. The track-side street
    # already exists. Follow the bend rather than extending a rectangle
    # into the rail side or out to the hotel opposite.
    part('TileSite')
    west=[(37.46,-26.6),(36.19,-5.04),(35.47,26.54),(32.346,64.71)]
    north=[west[-1],(83.561,79.96),(90.774,81.991),(108.774,87.47),(118.51,78.71)]
    east=[north[-1],(127.06,44.556),(122.29,27.924),(37.46,-26.6)]
    diagonal=(37.46,-26.6),(122.29,27.924)
    if not fine:
        # Low slab, a separate edge kerb and a pedestrian return near
        # the lobby. Keep planting on the surface of the footway.
        solid((west+north[1:]+east[1:-1])[::-1],.02,.125,0x8c8980,3,0xb3ab9f,True)
        strip(west,.183,.114,.229,0xd1c4b7,10)
        strip(north,.19,.116,.215,0x9f9b8b,10)
        strip(diagonal,.217,.113,.203,0xafaa9d,3)
        strip([(38.76,-24.149),(77.83,.804),(119.34,27.51)],1.27,.12,.151,0xc5b2a2,11)
        # Three distinct trees at the line-side entrance. Longer hedge
        # inside the fence, behind the second wing.
        for x,y in [(40.39,-11.99),(39.667,-7.957),(38.026,6.41),(36.157,35.12),
                    (34.28,55.97),(78.31,8.83),(74.514,15.879),(57.61,44.98)]:
            foliage('TileSite',x,y,.125,3.867,1.227)
        for j in range(8):
            x,y=lerp((50.1,68.71),(63.91,72.815),j/7)
            foliage('TileSite',x,y,.125,.978,.722,'Bush')
    else:
        for t in [.055,.23,.443,.671,.911]:
            x,y=lerp(west[1],west[2],t)
            box(x+.271,y,.514,.105,.102,.86,0x878e8b,10,True)
            box(x+.271,y,.945,.115,.111,.058,0xdfdfdc)
    fencePath([(47.806,68.801),(64.215,73.663)],1.493,2.044,0x757a72,.111)

def ebisunishi():
    southRound()
    northElbow()
    officeDiagonal()
    serviceRow()
    tileStreet()
