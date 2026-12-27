"""Namba Parks. Authoring coordinates come from a hand trace, south at top.

JERDE site-plan_60040, 1275 x 1529. The surface is deliberately not used
as a texture. Cinema roof colour / equipment follow the more recent view 3.
Local X,Y follow the tangent at Namba s=9420, in metres from the railway.
"""
def parkXY(u,v):
    u,v=u/2.29-323,v/2.29-335
    return -226.1-.400*u-.249*v,213.3-.196*u+.502*v

def path(*pairs):
    return [parkXY(*uv) for uv in pairs]

def tile(u1,v1,u2,v2):
    return path((u1,v1),(u1,v2),(u2,v2),(u2,v1))

def oval(u,v,r,t,n=24):
    return path(*ellipse(u,v,r,t,n))

# v, eastern edge, eastern lip, western lip, western edge of garden
# The canyon is open over the plaza. Terrace heights are inferred from
# the aerial photograph and the 2F-9F walk, not as-built elevations.
garden=[
    (175,329,444,509,619),
    (200,329,420,546,622),
    (232,329,401,566,625),
    (262,329,393,572,625),
    (295,329,391,569,625),
    (330,329,405,553,624),
    (366,329,425,539,621),
    (403,329,443,525,615),
    (405,159,444,524,615),
    (458,166,461,520,601),
    (495,172,468,516,582),
    (532,181,469,520,579),
    (561,190,446,551,586),
    (589,200,425,560,589),
    (619,210,429,554,590),
    (645,219,446,538,593),
    (669,228,464,525,600),
    (696,239,475,541,622),
    (726,252,493,562,642),
    (752,264,508,572,655),
    (785,281,522,563,663),
    (820,300,526,556,674),
    (852,324,520,558,685),
    (885,349,518,563,703),
    (916,377,527,583,731),
    (946,401,540,613,748),
    (976,430,541,659,746),
    (1006,456,530,688,741),
    (1035,488,558,707,736),
    (1063,505,604,712,737),
    (1105,526,628,714,744),
    (1145,549,653,715,751),
    (1184,575,672,723,760),
    (1226,614,680,735,773),
]
# roof heights at each new step, including flat landings
eastLevels={175:38.6,330:35.9,403:33.1,669:27.9,785:23.1,885:18.8,
            976:14.6,1063:10.3,1184:8.6}
westLevels={175:38.3,295:35.1,403:32.1,532:28.1,669:23.4,785:18.8,
            976:10.9,1105:8.4}
plaza=6.1
cream=0xe1c49c
clay=0xba855d

def parkBase():
    left=[parkXY(l,v) for v,l,*_ in garden]
    right=path((622,175),(622,382),(696,387),(762,420),(826,501),
               (859,610),(864,789),(845,950),(815,1040),(794,1125),(779,1226))
    if not fine:
        pts=left+path((660,1253),(719,1246))+right[::-1]
        cap(pts,plaza,0xd5bf9e)
        for a,b in sides(pts):
            room(a,b,-.37,plaza,.85,1.12,0xc4ad90,0x91b8c1,5.7)
        # Two-storey forecourt: open sight line from the north, a
        # lightly glazed arcade on the outside of the western curve.
        route=path((740,979),(713,994),(678,1025),(676,1064),(686,1115),(702,1182),(731,1237))
        for a,b in zip(route,route[1:]):
            n=math.ceil(length(a,b)/3.63)
            for i in range(n):
                xy=lerp(a,b,i/n)
                box(*xy,8.93,.22,.22,5.68,0xb0b9b9,10,True)
                p=offset(xy,b,2.3)
                q=lerp(a,b,(i+1)/n)
                beam((*p,11.62),(*offset(xy,b,-2.4),11.62),.15,.24,0xd8ddda)
                # A clear cover over a pale steel space frame. Let the
                # paving show between the ribs instead of a solid panel.
                for d in [-2.25,-.79,.84,2.3]:
                    u,v=offset(xy,b,d),offset(q,a,-d)
                    beam((*u,11.82),(*v,11.82),.177,.17,0xced4cb,10)
                u,v=offset(q,a,-2.29),offset(q,a,2.34)
                beam((*p,11.74),(*v,11.74),.118,.146,0xe2e1d8,10)
                beam((*xy,10.23),(*u,11.74),.117,.126,0xc6cbc8,10)
                beam((*xy,10.23),(*v,11.74),.117,.126,0xc6cbc8,10)
        # Perimeter setback. In-game expressway curves inward here:
        # pull in only the tip, keeping the building and railway tie points.
        for x,y in [(778,986),(781,1033),(771,1102),(765,1160)]:
            p=parkXY(x,y)
            solid(ellipse(*p,2.45,2.45,10),plaza,plaza+.42,0xaa9276,3,0x69824f,True)
            foliage('Parks',*p,plaza+.4,5.7,2.09)

def railSkin(a,b,z,h,level,stone,tones):
    """Wall facing the yard. Narrow courses continue behind the screens."""
    d=length(a,b)
    dx,dy=(b[0]-a[0])/d,(b[1]-a[1])/d
    def xyz(x,y,p):return a[0]+x*dx+p*dy,a[1]+x*dy-p*dx,y
    n=max(1,round(d/6.91))
    if level==1:
        if not fine:
            # The tall green knees spring from the lower shadow band.
            bands(a,b,z,h-1.26,0x76645b,8,n)
            bands(a,b,h-1.26,h-.18,0xe1cfb8,0)
            bands(a,b,h-.18,h,0xf6e7ce,10)
        for i in range(n):
            x=(i+.17)*d/n
            if not fine:
                beam(xyz(x,z,.114),xyz(x,h-.082,.114),.596,.44,0x8abaa1)
                beam(xyz(x,z+1.55,.21),xyz(x,h-.76,.991),.41,.377,0x7ea78f)
                beam(xyz(x,h-.72,.12),xyz(x,h-.72,1.14),.411,.446,0x8aaf9e)
            else:
                beam(xyz(x-.187,z+.04,.35),xyz(x-.187,h-.182,.35),.089,.11,0xa8c6b6)
                beam(xyz(x+.187,z+.04,.35),xyz(x+.187,h-.182,.35),.089,.11,0xa8c6b6)
        return
    if not fine:
        layers=[(.15,0xe2d6ca),(.23,0xd1b590),(.34,0xf9e8c6),(.66,stone),
                (.79,0xe7cfac),(.94,0xe3ded1),(1.,0xc7ac89)]
        base=z
        for end,c in layers:
            top=z+(h-z)*end
            bands(a,b,base,top,c,15)
            base=top
    # Two rows of round apertures. Leave an unbroken stop above them
    # as the upper floors become the tall flanks of the cinema.
    if level>3:return
    y=(z+h)*.5
    for i in range(n):
        x=(i+.66)*d/n
        w=min((h-z)*.409,d/n*.281)
        if not fine:
            tint=0xf6eade if not tones or tones[i%len(tones)]==6 else 0xfff4e6
            strip([xyz(x-w,y,.118)[:2],xyz(x+w,y,.118)[:2]],.257,y-w,y+w,tint,15,True)
            # The near rim projects from the dark, recessed disc.
            for j in range(12):
                u,v=pi*j/6,pi*(j+1)/6
                def at(t,r,p):return xyz(x+cos(t)*w*r,y+sin(t)*w*r,p)
                face([xyz(x,y,.273),at(u,.95,.273),at(v,.95,.273)],0xd3c9c1,15)
                face([at(u,.95,.273),at(u,1,.367),at(v,1,.367),at(v,.95,.273)],0x857e77,10)
        else:
            for k in [-2,-1,0,1,2]:
                t=.304*k
                r=w*math.sqrt(.91-t*t)
                beam(xyz(x-r,y+w*t,.334),xyz(x+r,y+w*t,.334),.075,.066,0x5d5652)
            beam(xyz(x,y-w,.392),xyz(x,y+w,.392),.117,.115,0x514e4d)
            beam(xyz(x-w,y,.391),xyz(x+w,y,.391),.102,.106,0x645f5b)

def strata(a,b,z0,z1,canyon,rail=False):
    d=length(a,b)
    if d<.02:return
    # Saw-cut sandstone ribbons, recessed shopfronts and staggered
    # window panels. Real width glass modules follow the varying bays.
    n=max(1,round((z1-z0)/4.45))
    step=(z1-z0)/n
    if not fine or rail:
        for j in range(n):
            z=z0+j*step
            front=not fine and (canyon or j==0 or j==n-1 or (j==2 and randomizer.random()<.64))
            stone=randomizer.choice([0xe8d1a9,0xe0bd94,0xd8b88e]) if front else 0xe8ceb2
            if rail and j:
                # Keep the same module width and tonal variation as the
                # adjacent retail elevation. The rail side is screened.
                tones=[7 if randomizer.random()<.29 else 6 for k in range(max(1,round(d/4.65)))] if front else []
                railSkin(a,b,z,z+step,j,stone,tones)
            elif fine:
                beam((*a,z+step-.24),(*b,z+step-.24),.36,.41,0xe8d5ba)
            elif front:
                room(a,b,z,z+step,step*.174,step*.275,
                     stone,0xb6cbd0 if canyon else 0x8fb5c5,4.65)
            else:
                bands(a,b,z,z+step*.26,0xb69070,1)
                bands(a,b,z+step*.26,z+step*.88,0xe5c6a3,3)
                bands(a,b,z+step*.88,z+step,0xcca57b,10)
    elif not canyon:
        n=max(1,round(d/4.6))
        for j in range(n):
            x,y=lerp(a,b,(j+.14)/n)
            beam((x,y,z0+.12),(x,y,z0+step*.81),.39,.42,0xd4c5af)
        for z in [z0+step-.32,z1-.27]:
            beam((*a,z),(*b,z),.25,.41,0xdeceb5)

def bank(east):
    levels=eastLevels if east else westLevels
    last=None
    # Build from one bank to the other only at the walk floor, not over
    # the canyon. Each change of level receives one exposed riser.
    for j,(a,b) in enumerate(zip(garden,garden[1:])):
        v=a[0];h=levels.get(v,last)
        if east:
            l,r=1,2
        else:
            l,r=3,4
        A,B=parkXY(a[l],v),parkXY(a[r],v)
        C,D=parkXY(b[l],b[0]),parkXY(b[r],b[0])
        # A-C-D-B is counter-clockwise in the tangent coordinate system.
        if not fine:
            if j==0:strata(B,A,plaza,h,False)
            if j==len(garden)-2:strata(C,D,plaza,h,False)
            if last is not None and last!=h:
                wall([A,B],h,last,cream,3)
            cap([A,C,D,B],h,0xd9c8ae,11)
        strata(A,C,plaza,h,not east,east and 405<=v<976)
        strata(D,B,plaza,h,east)
        last=h

    # Wrap terraces in continuous, visibly raised planting beds.
    # The curved canyon walk remains open; no trees rooted in an atrium.
    marks=[j for j,r in enumerate(garden) if r[0] in levels]+[len(garden)-1]
    for j,k in zip(marks,marks[1:]):
        h=levels[garden[j][0]]
        rows=garden[j:k+1]
        outer=path(*[(r[1 if east else 4],r[0]) for r in rows])
        inner=path(*[(r[2 if east else 3],r[0]) for r in rows])
        curb(inner,h,.92)
        if not east or rows[0][0]>=403:curb(outer,h,1.01)
        if not fine:
            ribbon(rim(inner,(1 if east else -1)*.19),rim(inner,(1 if east else -1)*1.3),h+.056,clay,11)
        if rows[0][0]==403:
            rows=rows[1:];outer=outer[1:];inner=inner[1:]
        # Broad planted mounds alternating with the two-tone walk.
        # Leave the theatre lantern and the eastern service apron clear.
        head=rows[0][0]
        zones=[(.087,.665)]
        if east and head==175:zones=[(.07,.32)]
        elif east and head==405:zones=[(.659,.894)]
        elif east and head==669:zones=[(.059,.28),(.69,.894)]
        elif east and head==785:zones=[(.064,.414),(.671,.928)]
        elif east and head==885:zones=[(.061,.401),(.67,.917)]
        elif east and head>=976:zones=[(.17,.563)]
        elif not east and head==669:zones=[(.136,.32)]
        elif not east and head==785:zones=[(.063,.693)]
        elif not east and head>=976:zones=[(.107,.377)]
        for j,(low,high) in enumerate(zones):
            rng=random.Random(643+rows[0][0]+j)
            start=[];end=[]
            for idx,(a,b) in enumerate(zip(outer,inner)):
                if idx==0:
                    a=lerp(a,outer[1],.151);b=lerp(b,inner[1],.151)
                if idx==len(outer)-1:
                    a=lerp(a,outer[idx-1],.41 if not east and head==785 else .137)
                    b=lerp(b,inner[idx-1],.41 if not east and head==785 else .137)
                start.append(lerp(a,b,low+rng.uniform(-.04,.04)))
                end.append(lerp(a,b,high+rng.uniform(-.045,.045)))
            bed=start+end[::-1]
            if not fine:
                solid(bed,h,h+.56,0xb4a184,3,False,True)
                for n in range(len(start)-1):
                    cap([start[n],end[n],end[n+1],start[n+1]],h+.56,
                        randomizer.choice([0x658249,0x577540,0x87a264,0x567440]),9)
                wide=sum(length(a,b) for a,b in zip(start,end))/len(start)
                for f in ([.17,.50,.81] if wide>11.8 else [.25,.76] if wide>5.76 else [.53]):
                    r=min(3.88,wide*.64)
                    # Broken, overlapping groups. Keep the root inside
                    # its own bed rather than moving it with the crown.
                    pts=[lerp(a,b,max(.12,min(.88,f+rng.uniform(-.19,.18)))) for a,b in zip(start,end)]
                    height=4.15 if head>=976 else 7.48 if r>2 else 4.7
                    plants('Parks',pts,h+.55,3.26,r,height)
            elif j==0:
                strip(end,.16,h+.55,h+.64,0xc4bba0,10)
                for p,q in zip(end,end[1:]):
                    if length(p,q)>5:
                        a,b=lerp(p,q,.25),lerp(p,q,.50)
                        beam((*a,h+.48),(*b,h+.48),.49,.13,0x8b6546,2)

def cinemaPlan():return tile(156,172,325,402)

def cinema():
    # Visible from the front of an approaching up service. The light
    # green upper roof, service parapet and fan deck are distinct levels.
    block=cinemaPlan()
    z=44.3
    cinemaEnd(block[3],block[0])
    cinemaRail(block[0],block[1])
    if not fine:
        cap(block,z,0x9dcabc,1)
        for i,(a,b) in enumerate(sides(block)):
            if i==3:continue
            strata(a,b,-.41,17.8,False)
            if i==0:continue
            wall([a,b],17.8,19.4,0x9c7051,1)
            wall([a,b],19.4,21.9,0xe3c699,0)
            n=math.ceil(length(a,b)/6.4)
            bands(a,b,21.9,39.25,lambda j:0xe0bb8a if j%3 else 0xe7c394,0,n)
            bands(a,b,39.25,42.8,0xe7d0aa,3,n)
            wall([a,b],42.8,z,0xddd6c3,10)
            for j in range(n):
                m=lerp(a,b,(j+.48)/n)
                beam((*m,17.3),(*m,42.89),.36,.39,0xe0c197,0)
        for d,w,h,c in [(z,.39,z+.63,0xbac6bd),(z+.63,.45,z+.77,0xe9e9d9)]:
            strip(block,w,d,h,c,10,loop=True)
        screen=path((155,191),(155,386))
        strip(screen,.58,16.8,17.52,0xaf8964,10,True)
        for j in range(4):
            a,b=path((153,200+j*46),(153,238+j*46))
            bands(a,b,8.41,15.47,[0xb05f46,0x4e716c,0xcda14b,0x886e70][j],14,2)
            for h in [8.42,15.46]:beam((*a,h),(*b,h),.19,.19,0xbeb5a3)
        for u in [209,263,310]:
            p=path((u,399),(u,426))
            strip(p,1.41,33.1,36.8,0xb4bfc1,10)
        # Stepped low roofs alongside the oval.
        for u,v,r,t,h in [(173,425,239,476,34.7),(181,479,229,525,34.2),
                            (207,541,239,594,35.8),(226,600,267,652,37.2)]:
            solid(tile(u,v,r,t),33.1,h,cream,0,0xded9cd,True)
            if h<36:
                rooftop(*parkXY((u+r)*.5,(v+t)*.5),h,4.6,4.2,1.42)
    else:
        # Rail-facing maintenance door, screen frames and service strips.
        for a,b in sides(block)[1:3]:
            for k in range(math.ceil(length(a,b)/10)):
                x,y=lerp(a,b,(k+.08)/math.ceil(length(a,b)/10))
                box(x,y,8.48,.21,.26,16.97,0xb4b3aa)
            beam((*a,20.05),(*b,20.05),.28,.23,0xb7865c)
        for j in range(4):
            a,b=path((153,200+j*46),(153,238+j*46))
            for p in a,b:beam((*p,8.39),(*p,15.54),.19,.19,0xbeb5a3)
            for p in [lerp(a,b,.2),lerp(a,b,.8)]:
                beam((*p,15.5),(*offset(p,b,.91),15.3),.16,.095,0x7b7674)
    # Elliptical drum with visible rib cage, louvred lantern and a
    # recessed glass bowl. Each concentric course has its own elevation.
    loc=lambda a,b:oval(307,556,a,b,32)
    ring=loc(46,81)
    if not fine:
        strip(ring,.74,33.1,41.8,0xabafb1,1,loop=True)
        for z in [34.88,36.09,39.18]:
            strip(ring,.91,z,z+.14,0x6f8285,10,True,True)
        strip(ring,.91,41.8,42.18,0xe7e0cc,10,loop=True)
        cap(ring,38.84,0x758a91,14)
        slit=loc(17,65)
        cap(slit,39.25,0x9eafb1,6)
        for p,q in zip(ring,slit):
            beam((*p,42),(*q,39.18),.25,.27,0x767e81)
        for v in range(501,613,16):
            a,b=path((293,v),(321,v))
            beam((*a,39.31),(*b,39.31),.18,.21,0xddd8c9)
        for p,q in zip(ring[::4],loc(48,83)[::4]):
            beam((*p,33.12),(*q,41.92),.39,.39,0xebd6b2)
    else:
        for a,b,z in [(31,73,40.5),(17,65,39.37)]:
            strip(loc(a,b),.13,z-.08,z+.11,0xb8b7ac,10,True,True)
    # Upper gardens flanking the skylight.
    pts=path((249,457),(282,444),(336,438),(386,457),(396,525),(383,586),(370,643))
    if not fine:
        strip(pts,5.4,33.1,33.79,0x597441,9)
        # Keep this bed independent of draws for the adjacent windows.
        # Row and column of the first control point on the site plan.
        plants('Parks',pts,33.788,3.9,1.83,5.6,rng=random.Random(457249))
        for v in [707,815]:
            u=359 if v==707 else 424
            z=27.9 if v==707 else 23.1
            ring=oval(u,v,29,28)
            solid(ring,z,z+.35,0x98856d,3,0xb58d6b,True)
            rotunda(u,v,z)
    else:
        for p,q in zip(pts,pts[1:]):
            beam((*p,33.53),(*q,33.53),.16,.15,0xc4b496)

def walks():
    # Landings and shaded bridges over the canyon. Span endpoints are
    # drawn from the two lips at each trace station.
    for v,z,width,roof in [(262,22.92,4.3,False),(403,17.35,4,True),
                          (561,23.11,7,False),(752,18.44,3.92,False),
                          (820,14.21,3.7,True),(885,10.15,3.2,True),
                          (946,10.06,3.5,True)]:
        _,_,a,b,_=next(p for p in garden if p[0]==v)
        main=path((a-6,v),(a+(b-a)*.26,v+3),(a+(b-a)*.7,v+4),(b+6,v))
        if not fine:strip(main,width,z-.52,z,0xb98a57,11,True)
        for sg in [-1,1]:
            rail=rim(main,(width/2-.12)*sg)
            curb(rail,z,1.07,True)
            if not fine and roof:
                for i,p in enumerate(rail):
                    box(*p,z+1.83,.14,.14,3.68,0xd6dcd6,10)
                    if i:
                        beam((*rail[i-1],z+3.67),(*p,z+3.67),.14,.12,0xd4d9cf)
        if roof and not fine:
            strip(main,width+.39,z+3.71,z+3.87,0x99b7c2,14,True)
    # Central lift core and its curved white cap over the crossing.
    tower=oval(464,607,29,22,20)
    if not fine:
        cap(tower,33.54,0xd2d2c6,1)
        # White elliptical observation platform and paired curved fins.
        turned(*parkXY(463,607),[(32.42,3.17,2.04,0x95978b,1),
            (34.14,6.76,4.27,0xf2eadb,1),(34.68,7.18,4.67,0xe7e6d8,10)],24)
        cap(ellipse(*parkXY(463,607),7.18,4.67,24),34.68,0xd7d7c6,10)
        for i,(a,b) in enumerate(sides(tower)):
            wall([a,b],plaza,32.73,0xdbd3bf if i<8 else 0x90b7bf,1 if i<8 else 6)
            wall([a,b],32.73,33.54,0xb5a791,10)
            if i%3==0:beam((*a,plaza),(*a,32.81),.23,.21,0xd5c6af)
        strip(oval(460,607,32,24),.54,33.43,34.13,0xf0ead7,0,True,True)
        solid(tile(452,595,476,623),34.68,36.41,0xe9decb,8,0xe4e3d2,True)
        # The northern ramp is an elevated loop entrance. Stay well
        # west of the existing station wall and taper into the podium.
        road=path((447,983),(468,1005),(491,1027),(506,1053),(525,1094),(532,1130),(532,1160),(518,1187),(486,1203)) + [tangent(9847,-40.1),tangent(9851,-38.5),tangent(9855.16,-38.5)]
        strip(road,7.4,9.32,10.18,0x929290,10,True)
        for q in (road[3],road[5],road[7]):
            box(*q,4.57,1.82,2.19,9.51,0xb4aa9b,1,True)
        for side in [-1,1]:
            strip(rim(road,3.57*side),.34,10.16,11.26,0xe3cbac,1)
            strip(rim(road,3.11*side),.17,10.191,10.23,0xf5e8c3,15)
        strip(road[:3],8.25,13.86,14.31,0xd8b990,3,True)
        for s in (-3.88,3.88):strip(rim(road[:3],s),.52,10.17,13.91,0xdcc3a0,3)
    else:
        for a,b in sides(tower)[::2]:
            beam((*a,33.48),(*a,34.65),.14,.14,0xb5b7aa)

def parkTower():
    # 30 storeys to a 150 m crown. Rounded stone-coloured spine
    # towards the railway and a much slimmer, stepped glazed blade.
    blade=path((654,659),(654,706),(660,748),(669,786),(683,824),
               (701,858),(722,887),(740,903),(759,881),(759,959),
               (826,959),(826,659))
    if not fine:
        solid(blade,plaza,16.45,0x8ea4b0,6,False,True)
        for i,(a,b) in enumerate(sides(blade)):
            d=length(a,b)
            if i<7:
                # Sparse, small service windows on the silver convex spine.
                for f in range(27):
                    z=16.45+4.47*f
                    c=0xdad6d3 if (f+i)%4 else 0xdcd9d8
                    wall([a,b],z,z+2.43,c,1)
                    if i in (1,3,5) and f<24:
                        u,v=lerp(a,b,.26),lerp(a,b,.44)
                        wall([a,u],z+2.43,z+3.38,c,0)
                        wall([u,v],z+2.43,z+3.38,0x7896a2,6)
                        wall([v,b],z+2.43,z+3.38,c,0)
                    else:wall([a,b],z+2.43,z+3.38,c,0)
                    wall([a,b],z+3.38,z+4.47,c,1)
            else:
                for f in range(27):
                    z=16.45+4.47*f
                    if i==9:
                        # Projected narrow northern face: inset ribbon
                        # windows and full-height piers on each side.
                        u,v=lerp(a,b,.072),lerp(a,b,.928)
                        for p,q in [(a,u),(v,b)]:wall([p,q],z,z+4.47,0x858589,10)
                        wall([u,v],z,z+1.49,0x736e68,1)
                        bands(u,v,z+1.49,z+2.72,0xc2e5ee,lambda k:7 if (k+f*4)%11==0 else 14,3)
                        wall([u,v],z+2.72,z+4.47,0x766f6c,1)
                        beam((*u,z+1.44),(*v,z+1.44),.158,.145,0xb5bbbc,10)
                    else:
                        wall([a,b],z,z+.79,0x8a969f,10)
                        bands(a,b,z+.79,z+3.76,0xb4c9d2,
                              lambda k:7 if randomizer.random()<.22 else 14,max(1,round(d/5.1)))
                        wall([a,b],z+3.76,z+4.47,0x798287,10)
            c=0xd6d5d4 if i<7 else 0x645e5c
            wall([a,b],137.14,147.78,c,1 if i<7 else 8)
            wall([a,b],147.78,149.12,0xb6b8b5 if i<7 else 0x838991,10)
            if i in (0,7,8,9,10,11):
                beam((*a,plaza),(*a,149.82),.68,.87,0x566170,10)
            if i==9:
                # The top edge folds down over a recessed louvred panel.
                for k in range(1,19):
                    p=offset(lerp(a,b,k/19),b,.15)
                    beam((*p,137.25),(*p,147.73),.135,.193,0x8a8c8b)
                p=offset(a,b,.633);q=offset(b,a,-.633)
                beam((*p,147.81),(*q,147.81),1.176,.62,0xa6afb2)
                v=lerp(p,q,.57)
                beam((*v,147.94),(*q,149.76),.522,.841,0xd6dcdb)
                for u in [p,q]:
                    beam((*u,136.24),(*u,149.7),.91,.86,0xadb4b6)
            if i in (10,11):
                count=math.ceil(d/4.1)
                for k in range(1,count):
                    p=lerp(a,b,k/count)
                    beam((*p,16.45),(*p,137.24),.22,.37,0xadaca8)
        cap(blade,149.12,0x83857e)
        strip(blade,.26,149.12,149.86,0xc7c8c4,10,loop=True)
        solid(tile(688,690,798,797),149.13,149.86,0x687171,8,0x929896,True)
        for p in [parkXY(704,715),parkXY(775,781),parkXY(799,895)]:
            box(*p,150,.23,.23,1.31,0xa5473e,10)
        # West service / parking decks, curved corner, roof plant.
        rear=path((629,401),(607,475),(603,590),(611,641),(833,641),
                  (824,583),(810,534),(784,491),(745,452),(690,416))
        z=29.2
        for a,b in sides(rear):
            for j in range(5):
                h=plaza+(z-plaza)*j/5
                room(a,b,h,h+(z-plaza)/5,1.3,1,0xb6ad9c,0x737477,8.6,False)
        cap(rear,z,0xd0cbb9,1)
        strip(rear,.34,z,z+1.16,0xcebe9d,0,loop=True)
        for u,v,w,d,h in [(646,477,8,14,3.6),(645,595,8.1,7.3,2),(708,544,11,11,2.8),
                           (781,599,8.4,9,3.4)]:
            rooftop(*parkXY(u,v),z,w,d,h)
    else:
        for a,b in sides(blade)[7:]:
            for j in range(8):
                z=16.45+j*1.15
                beam((*a,z),(*b,z),.16,.16,0xa39c8d)

def residence():
    podium=tile(638,146,861,376)
    shaft=tile(692,188,836,312)
    if not fine:
        top=13.2
        for a,b in sides(podium):
            for j in range(4):
                h=3.35*j-.2
                room(a,b,h,h+3.35,.81,.52,0xe4dacc,0xa9b5bc,7.2)
        cap(podium,top,0xd2cdbc,1)
        for j in range(42):
            z=top+3.14*j
            for k,(a,b) in enumerate(sides(shaft)):
                d=length(a,b)
                bands(a,b,z,z+2.87,0xc3dce0,
                      lambda i:7 if randomizer.random()<.19 else 6,max(1,round(d/4.1)))
                wall([a,b],z+2.87,z+3.14,0xe3dace,10)
            # Horizontal projection belongs to the floor plate. Preserve
            # the relief on mobile by modelling a return, not a texture.
            ledge=rim(shaft,1.53,True)
            ribbon(shaft+[shaft[0]],ledge+[ledge[0]],z+.09,0xc5bcae)
            for a,b in sides(ledge):
                wall([a,b],z-.22,z+.09,0xe7dfd1,10)
                wall([a,b],z+.09,z+1.04,0xbbafa3 if j%8 in (0,7) else 0xc6cbca,14)
                wall([a,b],z+1.04,z+1.15,0xeee6da,10)
                if j:
                    p,q=offset(a,b,-1.58),offset(b,a,1.58)
                    cap([a,b,q,p],z-.22,0x857e73,0,True)
        crown=top+42*3.14
        cap(shaft,crown,0xb5aea2,1)
        strip(shaft,.79,crown,crown+2.07,0xe1d6c5,10,loop=True)
        for a,b in sides(ledge):
            for t in [0,.245,.502,.755]:
                p=lerp(a,b,t)
                beam((*p,top-.21),(*p,crown+.16),.46,.49,0xe8e1d7)
        rooftop(*parkXY(758,246),crown,13.6,17,3.55)
        solid(tile(640,309,688,354),top,top+2.7,0xa69d8c,8,0xc1bfb6,True)
        # Stage connection at 2F.
        strip(path((616,292),(638,292)),4.1,plaza-.65,plaza,0xc9b496,10,True)
        for v in [283,301]:
            strip(path((616,v),(638,v)),.19,plaza,plaza+1.14,0xa4b6ba,14,True)
    else:
        for a,b in sides(podium):
            for t in [.09,.24,.39,.54,.69,.84]:
                beam((*lerp(a,b,t),0),(*lerp(a,b,t),13.46),.22,.45,0xd5c9ad,10)

def gardenStairs(east):
    # Each flight starts on an exposed edge of the upper landing and
    # ends in the clear strip beside the next planting bed.
    levels=eastLevels if east else westLevels
    points=[k for k,r in enumerate(garden) if r[0] in levels]
    for a,b in zip(points,points[1:]):
        high=levels[garden[a][0]]
        low=levels[garden[b][0]]
        if garden[b][0]==403:b+=1
        # The connection round the lantern follows its own outer path.
        lo,hi=(1,2) if east else (4,3)
        v,l,e,w,r=garden[b]
        fraction=.808
        if east and v in [405,669]:fraction=.581
        if east and v in [785,885]:fraction=.533
        if not east and v>=976:fraction=.625
        def centre(row):
            return parkXY(row[lo]+fraction*(row[hi]-row[lo]),row[0])
        p=centre(garden[b]);n=max(1,round((high-low)/.185))
        # Landings across abrupt bends occupy the first two plan segments.
        stop=next((k for k in range(b+1,len(garden)) if length(p,centre(garden[k]))>=n*.30),b+1)
        q=along(p,centre(garden[stop]),n*.302)
        rise=(high-low)/n
        hw=min(1.12,abs(garden[b][lo]-garden[b][hi])*.012)
        r1,r2=rim([p,q],-hw),rim([p,q],hw)
        if not fine:
            for j in range(n):
                x,y=lerp(*r1,j/n),lerp(*r2,j/n)
                u,v=lerp(*r1,(j+1)/n),lerp(*r2,(j+1)/n)
                level=high-j*rise
                cap([x,y,v,u],level,0xdbc8aa,11)
                wall([v,u],level-rise,level,0xb89575,0)
            for a,b,sign in [(*r1,-1),(*r2,1)]:
                beam((*a,high+.81),(*b,low+.81),.098,.138,0xd2c0a6)
                beam((*a,high-.03),(*b,low+.02),.18,.46,0xbba48b)
                for f in [0,.33,.66,1]:
                    h=high-(high-low)*f
                    box(*lerp(a,b,f),h+.391,.077,.08,.838,0x7f7666,10)
                # Slots below the sawtooth are concealed by stone cheeks.
                a,b=offset(a,b,sign*.052),offset(b,a,-sign*.052)
                pts=[(*a,low),(*b,low),(*b,low+.087),(*a,high+.087)]
                face(pts if sign>0 else pts[::-1],0xc7af97,3)
        else:
            for j in range(n):
                u,v=lerp(*r1,(j+1)/n),lerp(*r2,(j+1)/n)
                beam((*u,high-j*rise+.011),(*v,high-j*rise+.011),.037,.049,0xb39977,10)

def gardenHead():
    # The southern tip wraps around the open oval. Use the *inside*
    # of this top gallery for the arc, with setbacks on both returns.
    curved=path((444,175),(454,171),(467,169),(482,169),(497,171),(509,175))
    back=path((441,146),(453,142),(467,141),(483,141),(501,144),(516,147))
    for a,b in zip(curved,curved[1:]):
        strata(a,b,plaza,38.3,True)
    if not fine:
        ribbon(curved,back,38.3,0xc7a071,11)
        cap(back+curved[::-1],plaza-.03,0xcdb79a,1,True)
        cap(curved,plaza,0xd5bf9e,11)
        for rows in (back[::-1],[curved[0],back[0]],[back[-1],curved[-1]]):
            for p,q in zip(rows,rows[1:]):strata(p,q,plaza,38.3,False)
        for j in [1,3,5]:
            q=lerp(curved[j],back[j],.62)
            box(*q,39.64,.132,.132,2.68,0x8a7a6f)
            solid(ellipse(*q,1.08,1.08,8),40.77,40.93,0xf1ece2,0,0xf1eddf)
    curb(curved,38.3,1.1);curb(back,38.3,1.1)
    # Stepped raked seating and a curved stage facing the canyon.
    # The west return sits in the top-level stone wall.
    for j in range(6):
        pts=path(*arc(496,269,19+j*4.2,31+j*4.6,-1.13,1.23,13))
        if not fine:
            strip(pts,.82,6.08,6.4+.338*j,0xc8b89c,3)
        else:
            strip(pts,.51,6.4+.338*j,6.5+.338*j,0xa77a4c,2)
    if not fine:
        solid(oval(480,272,28,51),6.1,6.37,0xc0a282,3,0xa7a067,True)
        # Four curved pergola ribs on the upper promenade.
        ring=path(*arc(481,282,122,91,2.644,4.095,12))
        for j,p in enumerate(ring):
            if j%2==0:
                box(*p,40.01,.157,.158,2.82,0x87725a,10,True)
                beam((*p,41.4),(*lerp(p,parkXY(481,282),.124),41.4),.22,.18,0xccae77,2)
        for d in [0,.064,.121]:
            for p,q in zip(ring,ring[1:]):
                a,b=(lerp(t,parkXY(481,282),d) for t in [p,q])
                beam((*a,41.56),(*b,41.56),.21,.16,0xdbcca6,2)

def parks():
    part('Parks')
    parkBase()
    bank(True);bank(False)
    cinema();walks()
    gardenHead();gardenStairs(True);gardenStairs(False)
    gardenCourts()
    part('ParkTower');parkTower()
    part('Residence');residence()
