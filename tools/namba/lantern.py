"""Hotel and open lawn east of Shin-Imamiya.

The off-centre slots in the white fabric screen and the deep overhang at
the second-floor lounge follow the architect's south elevation photographs.
The existing OSM landmark transform is applied by station-landmark.ts.
"""
def screen(side):
    # A shallow outward bow between attachment points. Build only the rim
    # round each horizontal opening. The window behind is a different layer.
    y0=10.52*side
    for k in range(11):
        x=-54.45+k*9.9
        for j in range(12):
            z=11.52+j*4.08
            a,b=(.59,6.77) if (k+j)%2 else (3.08,9.32)
            lift=1.25 if (k+j)%2 else 1.74
            if not fine:
                bands((x if side<0 else x+9.9,9.7*side),(x+9.9 if side<0 else x,9.7*side),
                      z,z+4.08,0x93a4a9,lambda i:7 if randomizer.random()<.33 else 6,3)
                def pt(t,h):
                    u=h/4.08
                    bow=.43*(1-(2*u-1)**2)*(.73+.27*sin(t*pi/9.9))
                    return (x+t,y0+side*(bow+.117*(t/9.9 if k%2 else 1-t/9.9)),z+h)
                corners=[pt(0,0),pt(9.9,0),pt(9.9,4.08),pt(0,4.08)]
                hole=[pt(a,lift),pt(b,lift),pt(b,lift+1.09),pt(a,lift+1.09)]
                shade=[0xe4e2d9,0xdddbd6,0xf5f4ed,0xe6e5dc]
                for m in range(4):
                    n=(m+1)%4
                    ring=[corners[m],corners[n],hole[n],hole[m]]
                    face(ring if side<0 else ring[::-1],shade[m])
                # Cast shade over the aperture with a metal cill.
                box(x+(a+b)/2,side*10.34,z+lift+.02,b-a,1.247,.092,0xb7b7ac,10)
            elif side<0:
                box(x+.055,-10.674,z+3.54,.073,.077,.97,0xc4c2b6,10)
                box(x+.055,-10.697,z+.35,.071,.079,.67,0x958f88,10)
                box(x+(a+b)/2,-9.771,z+lift+.55,.083,.233,1.226,0x636768,10)

def hotel():
    part('Lantern')
    for faceSide in [-1,1]:screen(faceSide)
    if not fine:
        for d in [-1,1]:
            box(d*54.47,0,35.99,.41,21.34,48.95,0xdfded5,1,True)
            box(d*54.66,0,35.97,.268,4.17,49.01,0xd4d0c6,8,True)
            for z in [12.4+i*4.08 for i in range(12)]:
                box(d*54.76,-6.41,z,.211,4.724,.795,0xb5c2c4,6,True)
                box(d*54.76,6.41,z,.211,4.724,.795,0xb8bdbe,6,True)
        roof=rect(0,0,109.41,21.37)
        solid(roof,60.48,61.023,0xd9d8cf,1,0x989c98)
        strip(roof,.225,61,62.15,0xe3ddd5,10,False,True)
        # The low public floor is recessed below a thin projecting eave.
        box(0,1.5,2.75,107,23,5.58,0x87847e,8,True)
        lobby=rect(0,1,104.5,19.2)
        for k,(p,q) in enumerate(sides(lobby)):
            room(p,q,5.54,10.79,.324,.62,0x4f524f,0xb6bec2,3.76)
            ribs(p,q,5.51,10.72,4.19,0x535657,.115)
        edge=rect(0,-1.81,110.74,28)
        solid(edge,10.79,11.52,0xcecbbd,1,0xc3c8be)
        cap(rim(edge,-.224,True),10.774,0x977654,5,True)
        strip([(-53,-15.76),(53,-15.76)],.23,10.65,10.942,0xe6e3d8,10)
        for k in range(12):
            x=-52.25+k*9.5
            box(x,-11.74,8.146,.279,.32,5.321,0x484f4c,10,True)
            box(x,-11.82,6.223,.46,.47,1.461,0x7d7463,2)
        box(0,1.81,63.43,49.22,13.84,4.813,0xbac2bd,8,True)
        box(0,1.81,65.948,49.57,14.02,.229,0xe0ded3,10,True)
        for d in [-1,1]:
            box(24.121*d,1,8.064,5.1,15.92,4.975,0x998776,2,True)
            box(48.7*d,4,8.064,5.1,3.273,4.975,0x8f836c,2,True)
    else:
        for k in range(22):
            x=-52.3+k*4.987
            box(x,-12.43,10.722,.144,5.61,.19,0x5c5750,10)
            box(x,-12.6,10.577,.105,2.89,.077,0xf1e4cd,7)
        for k in range(22):
            x=-43+k*4.02
            box(x,-6.4,6.34,2.46,1.09,.16,0xbca27d,3)
            box(x,-6.4,5.9,.18,.183,.77,0x343b39,10,True)
    for x in [-46.5,-38,-29,29,38,46.5]:
        rooftop(x,-.97,61.023,6.56,10.3,2.15,0xadb0a9)

def forecourt():
    part('Lawn')
    # Local chainage 8600. Start level with the road to the north of JR
    # and follow the oblique frontage up to the second-floor terrace.
    def point(u,t,h=0):
        low=(94+125*u,-48.86-7.32*u)
        high=(98.77+90.13*u,-38.6+60.82*u)
        return (*lerp(low,high,t),.155+5.37*min(1,t*1.48)+h)
    walk=[.0,.059,.247,.312,.674,.719,.944,1]
    spans=[0,.157,.29,.412,.553,.671,.683,.765,.854,1]
    if not fine:
        for i,(a,b) in enumerate(zip(walk,walk[1:])):
            for j,(p,q) in enumerate(zip(spans,spans[1:])):
                stone=i%2==0 or j in [0,5,6,8]
                c=0xbeb8a6 if stone else (0x839959 if i==3 else 0x8d9c53)
                corners=[point(a,p),point(b,p),point(b,q),point(a,q)]
                face(corners,c,11 if stone else 9)
        for u,d in [(0,-1),(1,1)]:
            for a,b in zip(spans,spans[1:]):
                x,y,h=point(u,a);v,w,k=point(u,b)
                face([(x,y,-.04),(v,w,-.04),(v,w,k),(x,y,h)][::d],0xb4a99c,3)
        for t,d in [(0,1),(1,-1)]:
            a,b=point(0,t),point(1,t)
            face([(*a[:2],-.03),(*b[:2],-.03),b,a][::d],0xa5947b,1)
        # A pair of paved walks cuts the lawn. Beds hold a level root
        # datum even where the path climbs past them.
        for i,(u,t) in enumerate([(.121,.39),(.16,.68),(.37,.54),(.625,.339),
                                  (.78,.291),(.831,.46),(.87,.635),(.917,.762)]):
            x,y,z=point(u,t)
            bed=rect(x,y,5.27 if i%2 else 6.5,2.77,.33+t*.28)
            solid(bed,z-1.29,z+.839,0xa19180,3,0x75834d,True)
            foliage('Lawn',x,y,z+.84,5.67+i%4*.924,2.24+i%3*.21)
            foliage('Lawn',x+1.51,y+.32,z+.84,1.61,.914,'Bush')
        for j in range(8):
            x,y,z=point(.358+j*.033,.739)
            box(x,y,z+.202,1.82,1.57,.402,0x866f57,2,True)
            box(x,y,z+.429,1.973,1.687,.124,0xc2a27f,5,True)
        # Trees and bollards at the southern edge in the wedge by JR.
        for k in range(13):
            x,y,h=point(.034+.077*k,.042)
            box(x,y,h+.296,.124,.155,.866,0x424744,10,True)
            box(x,y,h+.743,.156,.165,.048,0xffe1b8,7)
    else:
        for i in [1,2,4,5]:
            points=[point(walk[i],t,.04) for t in spans]
            for a,b in zip(points,points[1:]):beam(a,b,.103,.081,0xe4d5bc)
        for j in range(9):
            x,y,z=point(.41+.057*j,.917)
            box(x,y,z+.464,.12,.122,.91,0x41433d,10,True)
            box(x,y,z+.976,1.17,1.192,.113,0xab815d,1)
            for k in [-1,1]:box(x+.89*k,y,z+.389,.59,.54,.76,0x63594d,2,True)
