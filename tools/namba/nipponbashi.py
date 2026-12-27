"""The school east of Ebisu-dori. Local origin at s=9300.

Differentiate the orange fins of the 2018 extension, the older pool
building and the long six-storey elevation. The adjustments against the
street, and the periods of the aerial and street sources, are in K7.
"""

def nipponWing(ring,top,n,accent,faces,white=0xe1dfd3):
    assert outline(ring)>0
    step=(top-.145)/n
    if not fine:
        cap(ring,top,0xa9aaa2,1)
        strip(ring,.19,top-.07,top+.478,white,0,loop=True)
    for i,(p,q) in enumerate(sides(ring)):
        if length(p,q)<4.8 or i not in faces:
            if not fine:wall([p,q],.122,top,white,0)
            continue
        length0=length(p,q)
        if not fine:
            for k in range(n):
                z=.136+k*step
                room(p,q,z,z+step,.983,.606,accent,0xb6c4c8,2.94,False)
            fins=round(length0/4.81)
            for j in range(fins+1):
                u=lerp(p,q,(j+.126)/(fins+.252))
                a,b=offset(u,q,.031),offset(u,q,.72)
                c=white if j in (0,fins) else accent
                beam((*a,(top+.17)/2),(*b,(top+.17)/2),.547,top-.159,c,1)
            strip(rim([p,q],.093),.587,top-.899,top-.155,white,1,True)
        else:
            for k in range(n):
                z=.137+k*step
                for t in [.897,step-.59]:
                    strip(rim([p,q],.082),.156,z+t,z+t+.149,0x979799,10)
            for j in [.044,.472,.948]:
                foot=offset(lerp(p,q,j),q,.166)
                box(*foot,.5*top+.094,.112,.126,top-.192,0x7b776d,10,True)

def nipponField():
    # Follow the clipped corners at the junction and the opening to the
    # school court at the north-east. Keep the high net off the pavement.
    edge=[(98.29,27.56),(99.14,3.51),(96.21,-.41),(32.07,-3.91),(28.24,.32),
          (28.279,43.026),(31.46,46.86),(78.341,47.785),(97.783,50.768),(98.05,34.14)]
    if not fine:
        solid(edge,.102,.177,0xb49d79,1,0xe3d0ac,True)
        # edge is clockwise, with its left side outside.
        inset=rim(edge,1.728,True)
        cap(inset,.196,0xf2dbaf,9)
        for i in range(2):
            r=17.61+i*.968
            ends=arc(76,23.62,r,r,-pi/2,pi/2,20)+arc(51.2,23.62,r,r,pi/2,pi*1.5,20)
            strip(ends,.114,.195,.218,0xe7d7b7,15,loop=True)
        for y in [4.52,5.87,7.22]:
            a,b=(39.4,y),(87.5,y)
            beam((*a,.223),(*b,.223),.118,.022,0xe4d7b7)
        # The backstop angles in at the junction. Frame keeps the poles
        # separate from the dry soil and pale chalk at aerial distance.
        for j in [2,3,4,5,6,8]:
            x,y=edge[j]
            box(x,y,4.06,.217,.242,7.826,0x456c65,10,True)
        for x,d in [(32.65,-1),(94.88,1)]:
            for y in [20.1,26.47]:
                beam((x,y,.194),(x,y,2.393),.119,.095,0xefe9dc)
                beam((x,y,2.27),(x+d*1.563,y,.222),.071,.081,0xe7e1d5)
            beam((x,20.04,2.39),(x,26.51,2.39),.125,.129,0xf4efe3)
        for j in range(3):
            x=65.12+j*3.51
            box(x,49.739,1.215,3.43,2.95,2.178,0xa4a8a1,8,True)
            box(x,49.76,2.338,3.484,3.318,.161,0xc4c8bf,5)
        # Low strip, sparse canopies between the footway and the fence.
        for x,y in [(30.684,46.98),(44.87,48.51),(51.12,49.21),(84.3,50.93)]:
            foliage('Nipponbashi',x,y,.132,2.03,1.268,'Bush')
    else:
        for i in range(1,7):
            a,b=edge[i],edge[i+1]
            for z in [1.84,3.718,5.462]:
                beam((*a,z),(*b,z),.044,.042,0x657b70)
    fencePath(edge,7.684,6.61,0x40665e,.177)

def nipponbashi():
    part('Nipponbashi')
    site=[(31.11,-4.98),(106.02,-2.22),(153.43,-8.23),(157.71,-5.32),
          (155.12,54.12),(151.273,122.19),(85.224,119.82),(84.072,55.811),
          (80.62,53.182),(30.75,47.954),(27.396,44.79),(27.541,-1.897)]
    if not fine:
        solid(site,-.087,.132,0xa6a397,3,0xbcaf9c,True)
    nipponField()
    # The south and east wings are one L, with a recessed stair between
    # two classrooms. Their ground levels are independent of the track.
    main=[(104.479,1.53),(131.476,-.356),(131.712,6.629),(134.531,6.452),
          (134.25,-1.324),(144.813,-2.412),(149.187,51.978),(138.409,52.963),
          (134.976,10.16),(105.131,12.291)]
    nipponWing(main,21.17,6,0xcb7758,{0,4,5,7,8})
    old=[(85.67,60.112),(104.593,61.381),(104.186,68.207),(135.956,69.842),
         (135.514,80.486),(113.38,79.44),(111.183,113.86),(86.226,112.33),
         (87.93,75.1),(85.123,74.754)]
    nipponWing(old,13.282,3,0xcf8b75,{0,2,4,5,6,7})
    east=[(140.312,66.758),(150.918,67.414),(147.619,119.054),(137.09,118.28)]
    nipponWing(east,15.059,4,0xd2876d,{0,1,3})
    if not fine:
        # Light walls and the blue-green traces on the open roof. The
        # water surface is deliberately dull, not another emissive window.
        solid(rect(99.42,95.342,20.06,31.722,.055),13.265,13.596,0xb9674e,2,0xca8874,True)
        solid(rect(99.768,95.34,13.21,25.584,.055),13.587,13.703,0xe8ddcc,0,0xe7e0d2,True)
        cap(rect(99.768,95.34,12.59,24.9,.055),13.72,0x508881,14)
        for i in range(5):
            cap(rect(99.768+(i-2)*2.093,95.34,.076,24.762,.055),13.744,0xb6c9ac)
        # The three low passages enclose a court, open to the playground.
        for a,b,w in [((105.73,13.1),(131.86,11.14),2.061),
                      ((132.71,11.65),(136.043,53.29),2.29),
                      ((136.02,53.02),(142.607,53.147),2.099)]:
            beam((*a,4.208),(*b,4.208),w,.237,0xd1ceb6,1)
            count=round(length(a,b)/4.125)
            for j in range(count):
                p=lerp(a,b,j/count)
                box(*p,2.084,.249,.236,3.993,0x8a9588,10,True)
        solid(rect(143.047,59.419,3.269,14.146,-.048),.136,11.32,0xc2bdb3,3,0x8c9092,True)
        for k in range(3):
            wall([(141.604,64.893),(141.103,54.092)],1.264+k*3.34,3.046+k*3.34,0x8a9992,6)
        for j in range(6):
            p=(129.803-.437*j,34.58+3.709*j)
            foliage('Nipponbashi',*p,.132,2.97+(j%2)*1.41,1.521)
        for i in range(3):
            x=115.609+i*4.9
            box(x,5.548,21.84,4.113,4.934,1.35,0xc2bdad,8,True)
            box(x,5.548,22.593,4.48,5.3,.209,0xe4e0cf,10)
    for x,y,z in [(143.21,41.812,21.17),(140.917,12.36,21.17),(99.698,67.593,13.282),
                  (144.211,81.189,15.059)]:
        rooftop(x,y,z-.01,4.942,5.236,2.147)
    fencePath([(144.651,-6.689),(155.497,-7.141),(157.381,-5.186),(152.81,60.794)],2.454,4.54)
