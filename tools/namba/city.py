"""Namba City and the first blocks east of the platforms. Ground datum.

Kuramae-dori runs through the station obliquely. First keep its actual
paved axis (osm-town.ts) clear, then close the two halves of the shop
floor around the passage. XY on the final tangent, y=0 at s=10000.
"""

def passageAxis(x):
    return -117.36-(x+64)*72.34/146

def shopGround(p,q,paint,service=False,flush=False):
    # The shop or service-room floor underneath the original rail deck.
    n=max(1,round(length(p,q)/9.67))
    for j in range(n):
        a,b=lerp(p,q,j/n),lerp(p,q,(j+1)/n)
        if not fine:
            closed=service and j%3<2
            if closed:
                wall([a,b],0,4.71,0x948f86,8)
            else:
                room(a,b,0,4.71,.41,.82,paint,0x8b979a,2.42)
            wall([a,b],4.71,5.37,paint,1)
            room(a,b,5.37,9.34,1.03,1.18,paint,0x738589,2.98,False)
            if flush:
                continue
            if length(a,b)>4:
                x,y=lerp(a,b,.043),lerp(a,b,.957)
                strip([x,y],.536,3.68,4.47,0x646362 if closed else
                      [0x867564,0x7e827e,0x7e5748,0x515d64][j%4],10,True)
            ribs(a,b,0,5.43,6.9,0xbbb6a8,.47)
        else:
            for t in [.236,.485,.738]:
                x,y=lerp(a,b,t)
                box(x,y,1.97,.149,.15,3.79,0x656367,10,True)
                box(x,y,6.85,.14,.14,2.73,0x666c6b,10)
                if not flush and (not service or j%3==2):
                    box(*offset((x,y),b,.272),3.61,.41,.41,.136,0xffebc1,7)

def cityPassage():
    part('CityPassage')
    x0,x1=-27,75
    # Distance from the road centre to the shop windows is 9.42 m.
    # The road itself, its drains and paint are a single Three.js street.
    k=math.hypot(1,72.34/146)
    def end(x,u):
        return x,passageAxis(x)+k*u
    a,b,c,d=end(x0,-9.42),end(x1,-9.42),end(x1,9.42),end(x0,9.42)
    # Under the projecting gallery and the west approach the existing
    # shop fronts sit behind the new frame, without a second cornice.
    for p,q,service,flush in [
        ((x0,-240),(x1,-240),False,False),((x1,-240),b,False,True),
        (c,(x1,34),False,True),((x0,75),(x0,1.7),True,False),
        ((x0,1.7),(x0,-49.9),True,True),((x0,-49.9),d,True,False),
        (a,(x0,-240),False,False)]:
        shopGround(p,q,0xc2baa7 if not service else 0xa59f93,service,flush)
    if not fine:
        # Solid party walls against the hotel and Nansan annex.
        wall([(x1,34),(x1,75),(x0,75)],0,9.34,0xa59f93)
        # Slatted ceiling, deep portal beam and spandrel windows on both
        # faces. Store soffits meet this surface above the pedestrian walk.
        cap([a,b,c,d],5.64,0x75716a,10,True)
        for i,(p,q) in enumerate([(b,c),(d,a)]):
            wall([p,q],5.64,6.27,0xc2b8a5,1)
            bands(p,q,6.27,8.39,0x728488,6,11)
            wall([p,q],8.39,9.34,0xb8b09f,1)
            for z,paint in [(5.62,0x566258),(8.38,0x8f8b81)]:
                strip([p,q],.82,z,z+.251,paint,10,True)
            ribs(p,q,6.23,8.44,1.51,0x96938b,.134)
            for side in [-1,1]:
                x=x1-.21 if not i else x0+.21
                box(*end(x,8.89*side),4.68,.92,.71,9.32,0xc4bdad,1,True)
        for side in (-1,1):
            u,v=4.37*side,9.452*side
            start=-58 if side==1 else -51
            curb0,curb1=end(start,u),end(77.82,u)
            solid([curb0,curb1,end(77.82,v),end(start,v)],
                    .028,.169,0x7d776f,1,0xa39b8d,True)
            strip([curb0,curb1],.24,.169,.218,0xc1b6a4,11)
            strip([end(-43,6.51*side),end(76,6.51*side)],
                  .358,.169,.209,0xd5b45a,4)
            for j in range(11):
                x=-21+j*8.93
                pos=end(x,8.83*side)
                box(*pos,2.73,.628,.657,5.51,0x877871,1,True)
                box(*pos,4.86,.77,.85,1.16,0x716961,10)
                box(*pos,.521,.705,.714,.87,0x635b56,8,True)
        for y in [-5.34,-2.43,2.43,5.34]:
            strip([end(-26.88,y),end(74.88,y)],.29,5.4,5.64,0x4b4f4e,10,True)
        for j in range(14):
            x=-24+j*7.41
            for side in [-1,1]:
                strip([end(x,5.34*side),end(x+1.76,5.34*side)],
                      .219,5.31,5.402,0xffde9e,7,True)
    # At the street, separate the recessed underpass bays from the open
    # doorway. Keep a covered corridor between every pier and the curb.
    for p,q in [(c,d),(a,b)]:
        for j in range(12):
            h,m=lerp(p,q,j/12),lerp(p,q,(j+1)/12)
            if not fine:
                room(h,m,.08,5.65,.42,1.36,0x8c7964,0x968c7e,2.43)
                fascia=[offset(h,m,.12),offset(m,h,-.12)]
                strip(fascia,.37,4.03,4.91,0x6f5342 if j%4 else 0xa69574,10,True)
            else:
                for t in (.178,.411,.686,.91):
                    x,y=lerp(h,m,t)
                    box(x,y,2.16,.154,.166,3.94,0x504c49,10,True)
                    box(*offset((x,y),m,.47),5.55,.197,.186,.194,0xffe1a3,7)
    if fine:
        for j in range(42):
            x=-25.41+j*2.36
            strip([end(x,-8.6),end(x,8.6)],.096,5.566,5.64,0x595652,10,True)

def roundCorner():
    # Nambanaka 2. The older, much taller cylindrical front is gone.
    # Keep the measured low envelope. Three open edges retreat up the
    # stairs, each with a solid lower band and a rolled diagonal reveal.
    def pt(t,inset=0):
        a=t*pi*.5
        return (75.46+(4.99-inset)*sin(a),-160.81-(13.66-inset)*cos(a))
    def ring(inset):
        x=pt(1,inset)[0]
        return [pt(j/15,inset) for j in range(16)]+[(x,-150.27),(75.46,-150.27)]
    if not fine:
        wall([(75.46,-150.27),pt(0)],0,11.53,0xb8b6ad,1)
        for k,z in enumerate([.16,3.91,7.65,11.4]):
            rim0=ring(0)
            solid(rim0,z,z+.36,0xbdbbb5,10,0xc4c0b4)
            strip(rim0[:-1],.35,z+.053,z+.19,0xd9d5cd,10,True)
            if k:
                strip([*ring(.22)[5:-1]],.14,z+.34,z+1.14,0x747d82,14)
            if k==3:continue
            dark=ring(1.41)
            wall(dark,z+.36,z+3.745,0x544f4b,6)
            for j in range(5):
                y=-161.92+2.69*j
                box(79.38,y,z+1.97,.368,.427,3.22,0xb7b0a3,1,True)
                box(79.36,y,z+3.49,.61,.79,.395,0x858179,10)
                box(79.68,y,z+3.31,.393,.315,.186,0xffddac,7)
            # Each row starts with a curved solid wall. Vary the cut
            # over height to get the round corner and deep soffit.
            for r in range(7):
                def opening(u):
                    return .269+.127*k+.274*(1-math.sqrt(max(0,1-u*u)))
                a,b=r/7,(r+1)/7
                for j in range(10):
                    x,y=j/10,(j+1)/10
                    A,B=opening(a),opening(b)
                    z0=z+.36+3.386*a
                    z1=z+.36+3.386*b
                    face([(*pt(x*A),z0),(*pt(y*A),z0),(*pt(y*B),z1),(*pt(x*B),z1)],
                         0xc6c3b8,1)
                face([(*pt(A),z0),(*pt(A,1.35),z0),(*pt(B,1.35),z1),(*pt(B),z1)],
                     0x8d8a80,1)
        strip([pt(j/15,1.12)for j in range(9,16)]+[(79.33,-150.37)],
              .28,11.82,12.47,0x6f7070,10)
        cap(ring(.11),11.81,0x999891)
        solid(ring(-.217),12.48,12.71,0xbebbb0,10,0xdbd9d1)
        # On the south side of the junction the entrance has a separate
        # round stair enclosure and high slits beside the ventilation row.
        solid(ellipse(76.53,-203.71,1.14,2.39,16),0,13.73,0xb8ae99,1,0xc7bead,True)
        box(76.37,-203.71,13.82,2.53,4.77,.186,0xd0c7b7,10)
        box(75.85,-209.85,8.19,.23,6.69,1.27,0x4b5258,6)
        for i in range(15):
            y=-216.27-i*1.28
            box(75.85,y,5.78,1.09,1.21,1.07,0xb9baac,10)
            box(76.45,y,5.78,.147,.787,.71,0x596165,8)
        for i in range(4):
            y=-235.4+i*5.61
            box(75.53,y,3.72,.69,5.38,1.36,[0x745858,0xb55d32,0x955342,0x3c546a][i],10)
    else:
        for z in [4.21,7.95,11.7]:
            edge=ring(.19)
            strip(edge[5:-1],.109,z+.808,z+.94,0x61666b,10,True)
            for x,y in edge[6:-1:2]:
                box(x,y,z+.41,.101,.11,.834,0xbfc0b8,10)
        # Tenant boards on brackets under the curved name. The individual
        # stores change. Keep the shadows and individually framed faces.
        for k in range(4):
            t=.023+.082*k
            for row,z in enumerate([5.26,6.31]):
                a,b=pt(t,-.112),pt(t+.068,-.112)
                strip([a,b],.158,z,z+.68,0x908e88,10,True)
                p,q=lerp(a,b,.065),lerp(a,b,.935)
                strip([offset(p,q,.086),offset(q,p,-.086)],.033,z+.046,z+.634,
                      [0xe3dcc9,0xb7b4ab,0x81493f,0x565673][(k+row)%4],10,True)
        # Recessed railings over the stair opening carry coloured panels.
        for t,u,z,c in [(.459,.752,4.34,0xcc9b49),(.702,.972,8.13,0x3e6390)]:
            strip([pt(t+(u-t)*j/6,.108)for j in range(7)],.067,z,z+.632,c,10,True)
        for y in [-205.46,-202]:
            box(77.22,y,10.63,.172,.61,3.45,0x575559,6)
        for j in range(10):
            box(77.996,-172.32+j*1.121,2.32,.39,.153,4.53,0x95968f,10,True)

def cityFront():
    part('CityFront')
    roundCorner()
    # The guide strip and the curb turn with the northbound service
    # street. Keep the south corner open across the entrance walk.
    kerb=[(77.829,-182.738),(80.07,-183.47),(80.628,-182.706),(81.41,-178.73),(82.86,-146.3),(84.62,-107.41),
          (86.34,-72.1),(84.17,-39.18),(83.39,-25.27)]
    if not fine:
        solid([(75.39,-175.832),(77.824,-177.047),*kerb,(75.39,-24.59)],
              .03,.152,0x777169,1,0xa3a096,True)
        strip(kerb,.196,.152,.21,0xb7b8b2,1)
        strip([(80.98,-175.43),(81.57,-155),(81.86,-144.83),
               (80.59,-118.51),(80.59,-26.37)],.35,.152,.19,0xc4a658,4)
        # Low parapets and utility rooms rise to the sides of the car
        # deck. No second roof over the existing parking spaces.
        box(75.52,-85.96,10.78,.863,117.74,2.83,0xbcb29c,1)
        box(75.48,-85.96,12.25,.974,117.86,.151,0xd7d3c4,10)
        for i in range(7):
            y=-138.43+i*16.78
            box(75.84,y,7.72,1.28,13.67,3.37,0x817568 if i%3==1 else 0xb3ab97,1)
            box(76.59,y,7.42,.284,11.69,1.81,0x536474,6)
            box(76.09,y,5.36,1.97,14.71,.296,0x585753,10)
        # Ground-level loading doors and pilasters wrap the east edge
        # of the concourse beyond the vehicle approach.
        for i in range(5):
            y=-19.62+i*10.52
            box(75.38,y,3.91,.411,.43,7.82,0xc4bda8,1,True)
            box(75.60,y+4.79,5.36,.97,9.61,.26,0x717069,10)
        solid([(75.34,-239.46),(77.51,-239.46),(78.43,-220.49),
               (79.11,-198.84),(79.17,-194.67),(78.867,-193.411),
               (77.829,-192.674),(77.825,-198.171),(75.34,-196.94)],.027,.151,0x8b8378,11,0x9c968d,True)
        strip([(76.92,-237.84),(77.84,-219.82),(78.56,-199.47)],.245,.151,.19,0xc7b168,4)
        for i in range(5):
            y=-229.56+i*5.22
            x=77.41+i*.146
            box(x,y,.627,.137,.133,1.05,0x656264,10,True)
            box(x,y,.921,.149,.148,.18,0xd8c693,10)
        for x,y in [(81.13,-176.42),(81.72,-145.96),(83.12,-120.18),
                    (84.21,-91.22),(84.83,-64.21),(82.71,-36.3)]:
            box(x,y,5.71,.276,.284,11.21,0x6e6b64,10,True)
            box(x-.15,y,8.48,1.81,.149,.144,0x706c66,10)
            box(x-.24,y,10.24,1.68,.18,.12,0x807b72,10)
            box(x-.23,y,7.71,.73,.84,1.15,0x7d7c78,10)
        for j in range(24):
            y=-141.89+4.72*j
            x=81.76+(y+141.89)*.043 if y<-72 else 84.75-(y+72)*.067
            box(x,y,.584,.15,.156,.86,0x4e5050,10,True)
            box(x,y,.914,.157,.166,.122,0xc5b9a3,10)
    else:
        poles=[(81.13,-176.42),(81.72,-145.96),(83.12,-120.18),
               (84.21,-91.22),(84.83,-64.21),(82.71,-36.3)]
        # Only the soft curves between the street poles. No crossing
        # over the railway or stretching a wire through the corner drum.
        for a,b in zip(poles,poles[1:]):
            for d,z in [(.64,8.6),(.39,10.38),(-.96,10.38)]:
                def cable(t):
                    x,y=lerp(a,b,t)
                    return x+d,y,z-.69*sin(t*pi)
                for i in range(5):beam(cable(i/5),cable((i+1)/5),.046,.043,0x3a3b3b)
        for i in range(7):
            y=-138.43+i*16.78
            for j in range(4):
                box(76.78,y-4.47+2.98*j,7.46,.119,.159,2.1,0x98999a,10)
                box(76.75,y-4.47+2.98*j,5.16,.18,1.06,.128,0xffe8b1,7)
        for i in range(15):
            y=-216.27-i*1.28
            for t in [-.193,0,.193]:
                box(76.532,y,5.78+t,.062,.78,.058,0xa39389,10)
# Nansan and the east side of the terminal. The surveyed roads curve
# toward each other. Use the obtuse corner, rather than setting identical
# houses square to the tracks. The gaps at the rear are short alleys.
cityBlocks=[
    # Between the station approach and the narrow oblique lane.
    ([(92.66,-63.5),(101.47,-59.21),(101.71,-53.77),(92.49,-53.65)],4,[3,0]),
    ([(114.38,-50.94),(120.25,-48.1),(120.11,-38.39),(114.62,-39.54)],3,[0,2]),
    ([(141,-39.6),(149.12,-35.34),(148.6,-20.99),(141.04,-22.85)],5,[0,2]),
    ([(90.94,-131.39),(96.12,-131.21),(101.61,-118.37),(91.39,-118.03)],4,[3,0,1]),
    ([(91.5,-116.2),(102.66,-116.54),(107.85,-105.26),(91.82,-105.29)],5,[3,1]),
    ([(91.97,-103.61),(108.57,-103.51),(114.53,-91.56),(92.2,-91.54)],7,[3,1]),
    ([(92.44,-89.73),(104.61,-89.77),(104.13,-85.83),(96.17,-80.57),(92.48,-77.98)],3,[4,3,0]),
    ([(105.08,-134.46),(125.62,-134.33),(126.09,-118.06),(113.4,-117.83)],6,[3,1,0]),
    ([(114.47,-115.74),(126.29,-115.93),(126.85,-99.97),(122.85,-99.98)],3,[3,1]),
    # Mouth of Kuramae-dori at Nambanaka 2.
    ([(89.04,-184.71),(99.51,-187.07),(99.31,-179.11),(89.71,-177.16)],7,[3,0]),
    ([(87.37,-219.38),(99.53,-225.54),(100.96,-201.14),(87.43,-197.59)],5,[3,0,2]),
    ([(101.64,-226.5),(110.82,-232.06),(113.58,-223.56),(101.9,-222.74)],4,[2,0]),
    ([(112.73,-233.42),(126.39,-241.28),(134.9,-214.45),(119.79,-208.7)],8,[2,0]),
    ([(87.28,-250.53),(107.74,-251.37),(107.47,-241.67),(87.16,-230.17)],4,[2,3]),
    ([(163.3,-222.4),(179.93,-241.95),(180.24,-208.77),(164,-208.57)],6,[0,1]),
    ([(189.96,-247.88),(216.38,-250.63),(215.9,-231.45),(189.78,-231.55)],4,[0,3]),
    ([(190.14,-229.53),(218.34,-229.72),(221.24,-207.1),(190.33,-210.47)],3,[3,2]),
    # The far side of the bent north-south street.
    ([(167.36,-144.17),(185.31,-144.41),(185.42,-125.11),(167.28,-125.2)],4,[0,3]),
    ([(187.3,-144.86),(200.75,-145.1),(194.57,-124.73),(187.33,-124.97)],6,[1,0]),
    ([(166.72,-123.11),(193.37,-123.05),(188.22,-107.79),(166.52,-107.91)],5,[1,3]),
    ([(166.4,-105.71),(187.71,-105.82),(183.52,-92.49),(166.06,-92.45)],4,[1,3]),
    ([(166.09,-90.5),(182.54,-90.57),(176.3,-71.38),(165.93,-71.46)],7,[1,2,3]),
    ([(202.21,-119.8),(211.4,-119.95),(212.45,-98.26),(195.54,-98.04)],5,[3,1]),
    ([(194.47,-95.94),(212.32,-96.22),(213.83,-79.01),(188.96,-78.86)],8,[3,1]),
    ([(188.49,-77.11),(213.92,-77.12),(214.71,-63.43),(183.67,-63.21)],3,[3,1]),
    ([(178.46,-56.78),(193.59,-56.71),(193.4,-29.17),(177.72,-36.04)],6,[2,3]),
    ([(195.41,-58.46),(205,-58.85),(205.19,-25.06),(195.69,-29.01)],4,[2,1]),
    ([(165.78,-52.6),(175.38,-52.68),(175.57,-36.58),(165.9,-41.15)],3,[2,0]),
    # Second frontage beyond the red-and-white corner, against the
    # retained measured property at 9832.8 m.
    ([(89.62,-175.32),(93.57,-175.33),(93.51,-156.72),(90.24,-156.68)],7,[3])
]

def parcelFan(ring,z,i):
    # Leave a real margin to the sloping walls of triangular lots.
    a,b=zip(*ring)
    x,y=sum(a)/len(a),sum(b)/len(b)
    u,v=min(6.4,(max(a)-min(a))*.236),min(4.73,(max(b)-min(b))*.187)
    for (x0,y0),(x1,y1) in sides(ring):
        dx,dy=x1-x0,y1-y0
        p=dx*(y-y0)-dy*(x-x0)-.76*hypot(dx,dy)
        scale=min(1,p/(abs(dx)*v+abs(dy)*u))
        u*=scale
        v*=scale
    if min(u,v)<1:return
    if i%4==0:
        rooftop(x,y,z,u*1.37,v*1.41,1.12+.36*(i%5),0xc2bcb3)
        if not fine:
            box(x-.43*u,y+.15*v,z+2.81,.173,.139,5.61,0x666359,10,True)
            box(x-.43*u,y+.15*v,z+5.61,1.34*u,1.21*v,.163,0xa8aca8,10)
    else:rooftop(x,y,z,2*u,2*v,1.55+.294*(i%6),0x9d9a93)

def jewelShop(ring,n,step):
    # The blue corner seen obliquely across Nambanaka 2. The deep
    # mullions change direction as they pass each of the slab edges.
    h=n*step
    for i,(a,b) in enumerate(sides(ring)):
        if i in (1,2):
            if not fine:wall([a,b],0,h,0xa49c92,1)
            continue
        if not fine:
            for j in range(3):
                room(a,b,j*step,(j+1)*step,.52,.81,0x80746b,0xc5bbaa,2.61,j==0)
            strip([a,b],1.46,step-.64,step+.25,0x6d5645,10,True)
            if not i:cap(ring,h,0xa8a59b)
        for j in range(4):
            z=(3+j)*step
            nodes=[lerp(a,b,v) for v in [0,.32,.66,1]]
            cuts=[lerp(a,b,v) for v in [0,.17+.31*(j%2),.51+.31*(j%2),1]]
            for r in range(3):
                p,q,u,v=nodes[r:r+2]+cuts[r:r+2]
                if not fine:
                    face([(*p,z),(*q,z),(*v,z+.5*step),(*u,z+.5*step)],
                         [0x96aaba,0x60798d,0xb8c9cf][(j+r)%3],14)
                    face([(*u,z+.5*step),(*v,z+.5*step),(*q,z+step),(*p,z+step)],
                         [0x8a9ba6,0x597893,0x7996a6][(j+r)%3],14)
                    for t in [z,z+step]:
                        beam((*p,t),(*u,z+.5*step),.16,.16,0x3e454c)
                elif (j+r)%2==0:
                    beam((*u,z+.5*step),(*v,z+.5*step),.174,.149,0x333a3d)
            if not fine:
                beam((*a,z),(*b,z),.174,.17,0x373b3e)
                beam((*b,z),(*b,z+step),.23,.22,0x3a3833)
    if not fine:strip(ring,.39,h,h+.61,0x35393a,10,False,True)

def redCornerShop(points,n,step):
    # Broad white panels on the short face. Above the red entrance
    # canopies the parking levels have horizontal openings of unequal
    # depth. The angular blue windows belong to the next frontage.
    h=n*step
    for i,(a,b) in enumerate(sides(points)):
        if i not in [0,3]:
            if not fine:wall([a,b],0,h,0xa39e94,1)
            continue
        if not fine:
            room(a,b,0,step,.46,.74,0xe1dccf,0x76858a,2.63)
            for j in range(1,n):
                z=step*j
                if j in (1,2,4):
                    room(a,b,z,z+step,.83,1.12,0xd9d4c7,0x454546,2.9,False)
                else:
                    wall([a,b],z,z+step,0xe0dccc,1)
                strip([a,b],.138,z-.082,z+.016,0xbdb8ab,10)
            strip([a,b],.937,step-.377,step+.46,0xe8e1cd,10,True)
            strip(rim([a,b],.48),.085,step-.19,step+.33,0xc34235,10)
            p,q=(.55,.995) if i==0 else (.06,.19)
            strip(rim([lerp(a,b,p),lerp(a,b,q)],.178),.28,step+.48,h-.41,0xb53731,10,True)
        else:
            for k in range(6):
                x,y=offset(lerp(a,b,(k+.52)/6),b,.217)
                box(x,y,1.57,.108,.122,3.03,0x7f7d78,10)
            for j in range(1,n):
                z=step*(j+.5)
                p,q=lerp(a,b,.036),lerp(a,b,.964)
                strip(rim([p,q],.336),.067,z-.23,z+.23,0xeee7d9,10)
    if not fine:
        cap(points,h,0xb4af9e)
        strip(points,.316,h,h+.483,0xe2dccc,10,False,True)
        a,b=points[:2]
        # The white guard rail stands clear of the south zebra crossing.
        p,q=rim([lerp(a,b,.339),lerp(a,b,.981)],1.112)
        strip([p,q],.347,.143,.41,0xbeb9ae,1,True)
        strip([p,q],.158,.58,.897,0xd8d6cb,10,True)
        for j in range(5):
            x,y=lerp(p,q,(j+.08)/4.16)
            box(x,y,.591,.164,.189,.699,0xf3eede,10)
            strip(rim([lerp(p,q,(j+.02)/4.16),lerp(p,q,(j+.14)/4.16)],.112),
                  .067,.598,.877,0xbd522f,10)

def streetCrossing():
    # Kerbs follow the two local pitches. The gaps between them are
    # the four zebra crossings drawn by north/markings.ts.
    wide=[(115.43,-195.03),(99.61,-189.03),(88.12,-186.32),
          (86.08,-185.16),(86.74,-179.1),(88.96,-131.51),
          (91.47,-78.05)]
    short=[(84.27,-215.28),(84.78,-198.09),(85.07,-195.63),
           (87.76,-195.96),(99.14,-198.66),(114.63,-204.72)]
    if not fine:
        solid([*wide,(92.92,-78.05),(91.09,-133.12),(90.17,-155.92),
               (89.6,-176.61),(89.15,-184.6),(100.35,-187.15),
               (115.44,-191.69)],.026,.151,0x978f83,1,0xaaa493,True)
        solid([*short,(114.51,-207.03),(99.64,-201.156),(87.31,-197.64),
               (87.2,-215.31)],.025,.153,0x918b86,1,0xa19f93,True)
        for edge in [wide,short]:
            strip(edge,.173,.149,.206,0xbebcae,10)
        # Keep the kerb cuts at the crossing ends clear. A narrow band
        # on the inner half of each walk turns in advance of the junction.
        strip([(98.62,-187.81),(88.02,-185.34),(87.16,-184.34),
               (87.67,-178.96),(89.56,-137.4)],.243,.151,.179,0xd0ad55,4)
        strip([(85.41,-214.67),(85.98,-197.47),(86.51,-196.96),
               (98.63,-199.81)],.236,.153,.18,0xd2b259,4)
        for j in range(16):
            y=-170.17+5.71*j
            x=87.15+(y+170.17)*.0468
            strip([(x+.11,y),(x+1.49,y-.06)],.057,.151,.161,0x8d877f,11)
    # Street signal heads stand on the corners. These are separate from
    # the aspect system for trains. Leave the undersides above the road.
    heads=[(80.16,-181.53,1,0),(87.52,-183.27,0,-1),
           (86.23,-196.22,-1,0),(78.56,-196.07,0,1)]
    for i,(x,y,ux,uy) in enumerate(heads):
        h=5.65+.24*(i%2)
        def p(u,v=0,z=None):
            a=x+ux*u+uy*v
            b=y+uy*u-ux*v
            return (a,b) if z is None else (a,b,z)
        if not fine:
            solid(ellipse(x,y,.114,.114,8),.15,h+.75,0x79756b,10,0x646459,True)
            box(x,y,.582,.283,.278,.859,0x96928a,10)
            beam(p(0,0,h+.479),p(2.693,0,h+.479),.136,.153,0x7d7b73)
            for u in [1.47,2.467]:
                beam(p(u,0,h+.26),p(u,0,h+.529),.09,.095,0x706d66)
            strip([p(1.14),p(2.806)],.239,h-.293,h+.293,0xc4c6be,10,True)
            for j in range(3):
                u=1.453+.51*j
                lit=j==(2 if i%2 else 0)
                c=(0xdd5b42 if i%2 else 0x49a292) if lit else 0x242b2c
                def circle(k,r):
                    a=k*pi/5
                    return p(u+cos(a)*r,.14,h+sin(a)*r)
                for k in range(10):
                    face([p(u,.14,h),circle(k,.162),circle(k+1,.162)],c,7 if lit else 8)
        else:
            # Individual hoods, support struts and a pedestrian head.
            for j in range(3):
                u=1.453+.51*j
                strip([p(u-.202,.183),p(u+.202,.183)],.326,h+.167,h+.22,0x545359,10,True)
            beam(p(0,0,h+.69),p(1.53,0,h+.486),.069,.072,0x5e5f5c)
            strip([p(-.169,.185),p(.169,.185)],.175,2.591,3.325,0x464a46,10,True)
            strip([p(-.079,.28),p(.079,.28)],.04,2.752,3.028,0x939c8e,10)
    if fine:
        # Two independent take-offs on the south face of the crossarm.
        # A common point at the pole centre buried both wires in the shaft.
        b=(87.52,-183.27,6.64)
        for d in [0,.237]:
            a=(81.79-d,-176.51,8.48)
            def feed(t):
                return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,
                        a[2]+(b[2]-d-a[2])*t-.38*sin(pi*t))
            for j in range(6):beam(feed(j/6),feed((j+1)/6),.041,.043,0x474543)

def nambanakaEast():
    part('NambanakaEast')
    streetCrossing()
    plaster=[0xa49a8c,0xb3b4b3,0xcfc7b5,0x817777,0xb09e86,0xa29b95,0xaca79a]
    cornice=[0x735144,0x7a7472,0xb6a791,0x625751,0x596777]
    sign=[0xa04331,0x5d7695,0xa79553,0x82554b,None,None]
    for i,(points,levels,front) in enumerate(cityBlocks):
        pitch=[3.79,3.53,3.88,3.46,3.93,3.64][i%6]
        if i in (9,28):
            reserveShop(points)
            (redCornerShop if i==9 else jewelShop)(points,levels,pitch)
        else:
            nambaOutlet(points,levels,plaster[(i+levels)%7],cornice[(i+2)%5],front,
                step=pitch,sign=sign[(i+levels+1)%6],glass=[0x88a1a4,0x8e9593,0x75685f,0x7691a2][i%4])
        top=levels*pitch
        parcelFan(points,top,i)
        if not fine:
            a,b=sides(points)[front[0]]
            if i in (10,12):
                # A horizontal fascia turns the corner, above the lower
                # shop floor on the approach from the south.
                for j in front:
                    line=list(sides(points)[j])
                    for z,c in [(3.62,0xaf3f2c),(4.58,0xf0e9d6),(8.12,0xb43f36)]:
                        strip(line,.89,z,z+.77,c,10,True)
            if i in (3,7,11,14,19,20,22):
                # Open rooftop advertising frame. Blank on the rear
                # side, a narrow stripe on the face toward the street.
                p,q=lerp(a,b,.151),lerp(a,b,.859)
                p,q=offset(p,q,-.91),offset(q,p,.91)
                for t in (.08,.5,.92):
                    box(*lerp(p,q,t),top+.78,.17,.163,1.56,0x656464,10,True)
                strip([p,q],.36,top+1.43,top+4.68,0xa8a59b,10,True)
                strip([offset(p,q,.236),offset(q,p,-.236)],.116,top+1.72,top+2.66,
                      sign[i%4],10,True)
    # The imported survey encloses this full row in a single footprint
    # at 9895.9. Retain its eye line and setback. Break the continuous
    # featureless roof at the side alleys and the adjacent measured lots.
    def row(x,y):return (147.143+.999921*x-.012547*y,-150.452+.012547*x+.999921*y)
    for i,(s,t,d,n) in enumerate([(9.1,21.2,16.59,4),(22.84,31.69,14.23,3),
            (33.46,41.33,16.19,6),(43.03,55.21,15.91,4),(56.98,72.03,14.34,5),
            (73.61,84.84,16.58,3)]):
        ring=[row(.35,s),row(d,s),row(d,t),row(.35,t)]
        pitch=3.58+.159*(i%3)
        nambaOutlet(ring,n,plaster[(i+3)%7],cornice[(i+4)%5],[3,1],
            step=pitch,glass=0x849399 if i%2 else 0x8197a4,sign=sign[i])
        parcelFan(ring,n*pitch,i+5)
    if not fine:
        frontage=[row(-8.33,8.28),row(.13,8.28),row(.13,85.11),row(-7.4,85.11)]
        solid(frontage,.03,.147,0x938b7d,11,0x938f88,True)
        for j in range(13):
            p,q=row(-6.67,9.14+6.08*j),row(-.11,9.14+6.08*j)
            strip([p,q],.103,.148,.176,0xaca99c,11)
        for j in range(5):
            x,y=row(-4.39,12.75+j*15.5)
            box(x,y,2.87,.18,.177,5.61,0x575759,10,True)
            box(x+.53,y,5.72,1.51,.38,.169,0x645f5a,10)
            box(x+.78,y,5.59,.77,.267,.121,0xf6e7c8,7)
