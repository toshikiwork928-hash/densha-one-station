"""South-west approach to Shin-Imamiya. X east, Y north from chainage 8450.

Footprint and fronts from view 7. The railway's March 2026 photograph
shows two levels behind glass, eleven light floors and continuous black
balcony edges. Model the two narrow end walls separately. The plant
room, window illumination and unobserved south elevation are estimates.
"""
def standardCorner():
    part('Hanazono')
    x,y=-27.91,-10.24
    coal,steel,chalk=0x313842,0x464a4d,0xebeadf
    plaza=[(-36.74,-33.04),(-18.33,-33.04),(-18.33,4.73),(-19.37,5.54),(-36.74,6.67)]
    if not fine:
        solid(plaza,0,.172,0x8f9290,3,0xbbb9b2,True)
        cap([(-36.56,-32.85),(-18.49,-32.85),(-18.49,-24.58),(-36.56,-24.58)],.183,0x767776,3)
        # A green strip runs parallel to the train on the hotel side.
        solid(rect(-19.62,-10.35,1.63,22.8),.172,.417,0x858578,3,0x647d44,True)
        for i in range(8):
            foliage('Hanazono',-19.61,-20.18+2.84*i,.42,3.61+(i*7%4)*.45,.89)
            foliage('Hanazono',-19.63,-19.24+2.84*i,.42,.82,.62,'Bush')
        # Seven marked stalls behind the lobby. The drive faces the
        # southern part of the same side street as the garden.
        for j in range(8):
            u=-36.1+2.415*j
            cap(rect(u,-30.11,.112,4.97),.193,0xe8e4dc)
            if j in [1,2,4,6]:
                rotateSite(u+1.21,-30.15,pi*.5,car,0,0,.193,1,
                           [0x697880,0xe3e4da,0xe3d8c4][j%3],j==6)
    else:
        for j in range(7):
            box(-34.9+2.415*j,-32.12,.25,1.33,.18,.136,0xcac7bf,10,True)
        for i in range(9):
            box(-19.976,-20.8+2.62*i,.83,.1,.1,.844,0xb4aa91,10,True)
    lobby=rect(x,y-.31,12.04,25.81)
    for k,(a,b) in enumerate(sides(lobby)):
        count=6 if k%2==0 else 13
        if not fine:
            for z,h in [(.19,3.46),(3.73,6.87)]:
                bands(a,b,z,h,0x839392 if k in [1,2] else 0x535b60,7 if k in [1,2] else 6,count)
            bands(a,b,3.46,3.73,coal,10)
            beam((*a,3.55),(*b,3.55),.24,.29,steel)
            for j in range(count):
                p=lerp(a,b,j/count)
                w=.392 if j==0 else .1
                box(*p,3.56,w,w,6.78,coal,10,True)
        else:
            for z in [1.01,2.72,4.15,6.09]:
                beam((*a,z),(*b,z),.083,.077,coal)
    if not fine:
        # North vestibule, recessed doors, fascia and a projecting edge.
        box(x+.42,2.573,1.671,4.86,.32,3,0xabc1c6,6)
        box(x+.42,3.38,3.35,6.1,2.07,.327,coal,10)
        box(x+.42,4.408,3.343,5.9,.075,.12,0xdcc6a2,7)
        box(x+6.15,-3.72,3.56,1.05,9.27,.19,steel,10)
        box(x-6.24,y+.11,3.58,.426,26.41,6.82,coal,10,True)
        for i in [-1,1]:
            box(x+6.23*i,2.82,3.53,.58,.88,6.76,coal,10,True)
            box(x+6.23*i,-23.1,3.53,.58,.74,6.76,coal,10,True)
        box(x,y,6.981,13.64,27.51,.544,coal,10)
    else:
        for j in range(5):
            box(x+.42+(j-2)*1.183,2.762,1.71,.08,.078,2.983,steel,10)
        for j in range(8):
            box(x+6.001,-20.74+j*2.95,5.28,.17,.078,2.8,steel,10)
    shell=rect(x,y,12.09,25.87)
    outside=rect(x,y,13.42,27.26)
    for floor in range(11):
        z=7.253+floor*2.98
        for k,(a,b) in enumerate(sides(shell)):
            n=9 if k%2 else 1
            if not fine:
                bands(a,b,z,z+.51,chalk,1)
                bands(a,b,z+2.21,z+2.76,chalk,1)
                for j in range(n):
                    p,q=lerp(a,b,j/n),lerp(a,b,(j+1)/n)
                    l,r=(.26,.66) if n>1 else (.58,.673)
                    u,v=lerp(p,q,l),lerp(p,q,r)
                    bands(p,u,z+.51,z+2.21,chalk,1)
                    bands(u,v,z+.51,z+2.21,0x66737c,7 if randomizer.random()<.24 else 6)
                    bands(v,q,z+.51,z+2.21,chalk,1)
                # Side fire door at the north-west corner.
                if k==2:box(x-4.86,y+12.949,z+1.03,.72,.074,2.07,0xa3a295,10)
            elif n>1 and k==1:
                for j in range(n):
                    p=lerp(a,b,(j+.837)/n)
                    box(*p,z+.497,.47,.765,.821,0xccccc2,8)
        if not fine:
            solid(outside,z+2.76,z+2.98,coal,10,0x7b7971)
            strip(outside,.084,z+.919,z+1.055,coal,10,loop=True)
            for k,(a,b) in enumerate(sides(outside)):
                n=9 if k%2 else 5
                for j in range(n):
                    box(*lerp(a,b,j/n),z+.49,.079,.079,.98,coal,10,True)
        else:
            strip(outside,.065,z+.14,z+.213,steel,10,loop=True)
            for k,(a,b) in enumerate(sides(outside)):
                if k in [0,3]:continue
                n=18 if k==1 else 10
                for j in range(n):
                    p,q=lerp(a,b,j/n),lerp(a,b,(j+1)/n)
                    beam((*p,z+.195),(*q,z+.973),.042,.042,steel)
                    beam((*q,z+.195),(*p,z+.973),.042,.042,steel)
    top=7.253+11*2.98
    if not fine:
        strip(outside,.236,top,top+.526,steel,10,loop=True)
        # The roof board is a lattice-backed, cut-out silhouette.
        box(x+5.64,y+1.6,top+1.183,.19,15.68,1.71,steel,8,True)
        for k in range(6):
            a=y-5.79+k*2.91
            beam((x+5.54,a,top+1.95),(x+4.0,a,top),.099,.097,steel)
    else:
        for k in range(19):
            box(x+5.78,y-5.64+k*.795,top+1.29,.17,.49,.973,0xe6e3de,1)
    rooftop(x-2.88,y-5.83,top,4.62,10.11,1.67)
    rooftop(x-3.66,y+3.41,top,2.86,3.22,.87)

def avenue():
    """The strip between the two divided ways in the GSI photograph.
    Pedestrian refuges end before the mouths of the two side streets.
    """
    part('Median')
    def profile(l):
        north=8479.5-(l+19.1)*(21.3/355.6 if l>=-19.1 else 7.2/83.3)
        if l<-102.4:north=8486.7-(l+102.4)*6.5/123.6
        south=8455.6-(l-70.5)*(12.4/173.2 if l<70.5 else 13.6/264.8)
        if l<-102.7:south=8468-(l+102.7)*11/121.6
        return (north+south)*.5-8450,(north-south-11.9)*.5
    def line(x,side=0,inset=.0):
        m,h=profile(x)
        return x,m+(h-inset)*side
    def bed(a,b,inset):
        cuts=[a,a+1.51]+[x for x in [-102.7,-102.4,-19.1,70.5] if a+1.51<x<b-1.51]+[b-1.51,b]
        return [line(x,-1,inset+(.69 if x==a or x==b else 0)) for x in cuts]+[
            line(x,1,inset+(.69 if x==a or x==b else 0)) for x in reversed(cuts)]
    # The outside crossings continue across the gap in the centre.
    # Their edges are L=-22.33 and +40.57 on the wider game alignment.
    for i,(a,b) in enumerate([(-143,-110.3),(-95.1,-24.12),(-7.34,26.12),(42.14,64.9),(76,174)]):
        # Paved margins and weed strip. Retain a hard surface below
        # the overhead station and keep the islands low in the sight line.
        if not fine:
            solid(bed(a,b,.116),0,.23,0xa29d91,3,0xa79e90,True)
            if i!=2:
                solid(bed(a+5,b-5,1.19),.23,.357,0x858276,3,0x667d41,True)
                strip([line(a+5.44),line((a+b)*.5),line(b-5.44)],1.49,.357,.819,0x485f31,13)
                count={1:16,3:3}.get(i,math.floor((b-a-13)/3.91))
                spacing=min(3.91,(b-a-13.6)/max(1,count-1))
                for j in range(count):
                    u=a+7+spacing*j
                    foliage('Median',*line(u),.82,.367+randomizer.uniform(-.08,.14),1.13,'Bush')
            strip(bed(a+.24,b-.24,.356),.153,.23,.302,0xe2ddcf,10,loop=True)
        for sign,t in [(1,a+1.92),(-1,b-1.92)]:
            x,y=line(t)
            if i!=2:
                rail=[line(x+sign*u,-sign,.63) for u in (0,2.6,5.2)]
                fencePath(rail,.88,1.84,0xa1a59f,.23)
            if not fine:
                box(x,y,.75,.141,.135,1.04,0x63655e,10,True)
                box(x,y,1.24,.111,.76,.82,0xffb746,10)
            else:
                for h,d in [(1.08,-.16),(1.4,.16)]:
                    beam((x-sign*.084,y-.17,h+d),(x-sign*.084,y+.17,h-d),.087,.068,0x50524b)
    # Blue-green shoulders along the school and the new hotel. Keep
    # both terminations back from the junctions and raised outer drains.
    if not fine:
        cap(rect(-16.385,-17.48,1.126,30.4),.111,0x548778)
        left,right=(-22.24,-46.52),(-88.22,-63.71)
        ribbon([left,right],rim([left,right],1.19),.111,0x638d77)
