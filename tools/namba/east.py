"""East of the fifth-road fan. Views 2 and 4, lots in the aligned OSM extract.

The high cream stair and recessed landings break the line of the wall in
the cab view. The rear of the blocks and their exact elevations are inferred.
"""
def northStair(floors,pitch,top,x,y,rise=3.86):
    # Two oblique flights and a half landing in an open, 6.4 m wide bay.
    pale=0xf5eee0
    if not fine:
        for dx in [-3.04,3.04]:
            box(x+dx,y+.83,top*.5,.31,1.87,top,pale,1,True)
        box(x,y-.12,(top+rise)/2,6.19,.28,top-rise,0x797172,3,True)
    for i in range(floors):
        base=rise+i*pitch
        if not fine:
            box(x,y+.854,base,6.08,1.67,.21,pale,1)
            box(x-2.51,y+1.634,base+.498,.917,.12,1.08,pale,1,True)
            box(x+2.36,y+.855,base+pitch/2,1.32,1.63,.24,pale,1)
            box(x+2.36,y+1.62,base+pitch/2+.51,1.36,.14,1.11,0xc7c2b7,1)
        for d in [-1,1]:
            z=base+pitch*(1+d)/4
            front=(x+1.81*d,y+.853+d*.405,z+.047)
            rear=(x-1.76*d,front[1],z+pitch/2+.06)
            if not fine:
                beam(front,rear,.789,.226,0xdbd8ca,1)
                beam((front[0],front[1]+.388,front[2]+.852),
                     (rear[0],rear[1]+.388,rear[2]+.852),.066,.083,0x929494)
            else:
                for j in range(1,10):
                    xx,yy,zz=lerp(front,rear,j/10)
                    box(xx,yy,zz+.105,.364,.812,.073,0xc7c7c0,1)
                    if d==1 and j%3==0:
                        box(xx,yy+.361,zz+.454,.048,.045,.783,0x989492,10)
    if not fine:
        box(x,y+.746,top,6.58,2.15,.31,pale,1)

def eastFlats(high):
    # Behind the crossing, two different openings towards the railway.
    n,p,paint=(14,3.07,0xc8b4a9) if high else (6,3.24,0xaea8a0)
    w,d=(16.64,16.32) if high else (23.94,16.65)
    a=w*.5;b=d*.5
    top=3.86+n*p
    northStair(n,p,top,.5-a+3.11,b-1.86)
    if not fine:
        box(.86,-.16,1.88,w-1.72,d-3.34,3.95,0x776a66,3,True)
        box(.04,0,3.788,w+.18,d+.055,.29,0xe0dee0,10)
        # Core, corridor end and the vertical white parapet over the street.
        box(.88,-.075,(top+3.86)*.5,w-1.76,d-3.82,top-3.86,paint,1,True)
        box(a-.375,.128,(top+3.86)*.5,.802,d-2.63,top-3.86,paint,3,True)
        box(-a+7.17,b-1.21,(top+3.86)*.5,.717,2.28,top-3.86,0xe0dad1,1,True)
        for dx in [-a+.24,-a+7.28,a-.27]:
            box(dx,b-.222,top/2,.39,.42,top,0xefe9dc,1,True)
        for dx in [-a+.28,-a+4.58,a-.49]:
            box(dx,-b+1.027,top/2,.42,1.991,top,paint,1,True)
        for y in [-b+1.4,b-2.48]:
            box(-a+.72,y,(top+3.86)/2,1.65,.305,top-3.86,0xe8ded2,1,True)
        # Open dark shop windows between the street columns.
        room((-a+.825,b-1.78),(-a+.825,-b+1.62),.135,3.64,.31,.53,0x5a514e,0xb8d7e0,2.7)
        for k in range(5):
            box(-a+.394,-b+1.98+(d-4.255)*k/4,1.898,.655,.638,3.51,0x8b8781,3,True)
    for j in range(n):
        base=3.86+j*p
        if not fine:
            room((-a+1.729,b-1.957),(-a+1.729,-b+1.945),base,base+p,.127,.39,paint,0xbcb7ae,3.21)
            room((a-.718,b-1.952),(-a+7.41,b-1.952),base,base+p,.367,.36,paint,0xe0d7cc,3.07)
            room((-a+1.78,-b+1.802),(a-.693,-b+1.802),base,base+p,.393,.318,paint,0xe2dcce,3.93)
            box(-a+.911,-.253,base,2.058,d-3.51,.264,0xf4ebe0,1)
            box(-a+.047,-.253,base+.534,.171,d-3.51,.865,0xbca9a0 if high else 0x92999a,14)
            box(-a+.035,-.253,base+1.011,.181,d-3.51,.108,0xe3ddd3,10)
            for y in [-b*.44,.22,b*.47]:
                box(-a+.972,y,base+p*.49,1.62,.193,p-.05,0xebded3,1,True)
            box(3.67,b-1.044,base,w-7.35,2.19,.325,0xf3ede3,1)
            box(3.68,b-.066,base+.693,w-7.39,.164,1.09,paint,3,True)
            box(3.68,b-.061,base+1.252,w-7.39,.263,.088,0xefe9e1,10)
            box(.03,-b+.996,base,w-.52,1.93,.23,paint,1)
            box(.03,-b+.146,base+.679,w-.52,.155,1.136,0xaaa5a5,14,True)
        else:
            for k in range(14):
                box(-a-.061,-b+1.632+k*(d-3.9)/13,base+.572,.068,.051,.91,0xb4afab,10)
            for x in [a-1.83,a-4.72]:
                box(x,b-1.49,base+.53,.763,.77,.804,0xcac8bf,8)
    if not fine:
        box(0,0,top,w+.43,d+.321,.339,0xd5cabb,1)
        strip(rect(0,0,w-.17,d-.14),.21,top+.142,top+.982,0xe4dfd2,1,loop=True)
        box(-a+4.62,b-2.168,top+1.845,7.94,3.63,3.44,paint,1,True)
        box(-a+4.62,b-2.168,top+3.689,8.25,4.056,.25,0xeeeadf,1)
        if high:
            box(-a+4.8,b-2.135,top+5.69,.111,.105,3.86,0x716e6e,10)
            for i in range(3):
                box(-a+4.8,b-2.135,top+7.437-.37*i,1.574,.086,.068,0x878482,10)
    rooftop(a-4.05,-2.06,top+.163,5.082,3.95,2.42 if high else 1.29)

def eastNarrow(w,d,n,style):
    # Lanes on the other side of 橋脚. Set back the glazed side from
    # the lift at the end of the gallery, as seen through the portal.
    pale,dark,step=[(0xd7d5cc,0x82746c,3.17),(0xccb3ad,0x7c615d,3.12),
                    (0xc7c6c0,0xadaba5,3.08)][style]
    a,b=w/2,d/2
    top=3.95+step*(n-1)
    if not fine:
        box(.326,-.45,top/2,w-.664,d-.92,top,pale,1,True)
        box(.288,b-.557,top*.51,w-.545,1.054,top*1.02,dark,3,True)
        box(-a+.931,b*.317,top*.51,1.836,b*.52,top*1.02,pale,1,True)
        box(-a+.392,b-.292,top/2,.742,.515,top,0xefe6d8,1,True)
        box(-a+.296,-b+.256,top/2,.456,.42,top,pale,1,True)
        box(-a+.282,0,3.68,1.58,d+.023,.317,dark,10)
        room((-a+.61,b-.515),(-a+.61,-b+.23),.14,3.51,.42,.34,0x6d6b65,0xd6e2dd,3.38)
        for i in range(n-1):
            z=3.95+step*i
            room((a-.295,b-.014),(-a+.843,b-.014),z,z+step,.938,.654,
                 dark if style==1 else pale,0xe8d2cc,2.94)
            for left,right in [(b-.537,.581*b),(.051*b,-b+.222)]:
                bands((-a+.592,left),(-a+.592,right),z+.152,z+step-.58,0xc1bfc1,
                      lambda k:7 if (i*3+k)%7==1 else 6,max(1,round((left-right)/3.1)))
                box(-a+.353,(left+right)/2,z,.796,left-right,.26,0xece8e0,1)
                box(-a+.025,(left+right)/2,z+.704,.149,left-right,1.15,dark,14 if style==1 else 1)
            if style==1:
                box(-a+.02,b*.559,z+1.17,.148,b*.786,.138,0xebe5d9,10)
        box(0,0,top+.058,w+.176,d+.145,.238,0xdbcfc5,1)
        strip(rect(.042,0,w-.27,d-.22),.15,top+.168,top+1.046,pale,1,loop=True)
        box(a*.423,b*.318,top+2.12,a*.91,b*.56,3.91,pale,3,True)
        box(a*.423,b*.318,top+4.13,a*.99,b*.64,.24,0xe1d9ce,1)
    else:
        for dx in [-a+.952,a-.492]:
            box(dx,b+.073,top/2,.102,.11,top,0xb6b7b2,10)
        for j in range(n-1):
            base=3.95+j*step
            for m in range(3):
                box(-a+.041,-b*.368,base+1.521+.144*m,.086,b*.746,.06,0x908e85,10)
    rooftop(.1,-b*.457,top+.157,min(w*.74,4.5),2.8,1.59)

eastExtents={}
def eastRow():
    part('EastRow')
    for s,l,angle,draw,args in [
        (9465.3,59.471,8.427,eastFlats,(False,)),
        (9432,64.07,4.806,eastFlats,(True,)),
        (9420.9,44.27,2.386,eastNarrow,(15.64,4.52,11,2)),
        (9415.02,53.28,-1.455,eastNarrow,(28.84,4.75,12,0)),
        (9403,44.345,-1.455,eastNarrow,(15.86,11.52,12,1)),
        (9392.3,42.292,-1.455,eastNarrow,(16.23,4.28,11,2))]:
        x,y=arcSite(s,l) if s>=9419.908 else (l,s-9419.908)
        first=len(V)
        theta=max(0,s-9419.908)/375-math.radians(angle)
        rotateSite(x,y,theta,draw,*args)
        eastExtents.setdefault((s,theta),set()).update((x,y) for x,y,z in V[first:])
    # The WebGL cross-pair test sees this whole row as a single mesh.
    # Keep each pair of buildings apart even at the roof and on detail.
    def gap(A,B,t):
        u,v=cos(t),sin(t)
        a=[x*u+y*v for x,y in A];b=[x*u+y*v for x,y in B]
        return max(min(a)-max(b),min(b)-max(a))
    for (s,a),A in eastExtents.items():
        for (r,b),B in eastExtents.items():
            if s>=r:continue
            clear=max(gap(A,B,t) for t in (a,b,a+pi/2,b+pi/2))
            assert clear>.12,(s,r,clear)
