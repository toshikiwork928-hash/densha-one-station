"""Shared station components. Coordinates in the following helpers are (X east, Q south, H up)."""
iron, shadow, stone, paint = 0x52585a, 0x303437, 0xaaa699, 0xe7e3d6
alum, bright, glass, leaf = 0xb0b2ad, 0xeeeae2, 0x83a2a9, 0x6c8186
yellow, blue, wine, red = 0xf6bf34, 0x2f5687, 0xa13e59, 0xb23e36
tin, lamp, white = 0x797972, 0xfff5d5, 0xf5f4ee
# terrain.ts draws these level sites 20 mm below design grade. Seat the
# existing solids 5 mm into that surface without changing their upper faces.
ground_seat = -.020 - .005

def part(name):
    begin(name)
    if not fine:
        kit['pieces'].append(name)

def obstacle(kind, x, q, width, depth):
    if not fine:
        kit['obstacles'].append([kind] + [round(v,4) for v in (x,q,width,depth)])

def label(key, x, q, h, w, d, side='S'):
    if not fine:
        kit['signs'].append([key, x, q, h, w, d, side])

def b(x,q,h,w,d,t,c,i=15):
    box(x,-q,h,w,d,t,c,i)

def span(x0,x1,q0,q1,h0,h1,c,i=15):
    assert x1>x0 and q1>q0 and h1>h0
    b((x0+x1)/2,(q0+q1)/2,(h0+h1)/2,x1-x0,q1-q0,h1-h0,c,i)

def post(x,q,a,t,w,d,c,i=15):
    b(x,q,(a+t)/2,w,d,t-a,c,i)

def panel(points,c,i=15,normal=(0,0,1)):
    # Reflect Q before checking winding. Each atlas face is a tri or quad.
    pts=[Vector((x,-q,z)) for x,q,z in points]
    n=(pts[1]-pts[0]).cross(pts[2]-pts[0])
    if n.dot(Vector((normal[0],-normal[1],normal[2])))<0:
        pts.reverse()
    assert len(pts) in (3,4) and n.length>1e-7
    face(pts,c,i)

def beam(a,t,w,d,c,i=15,sides=4):
    # Straight square or round stock, including oblique stringers and rails.
    p,u=[Vector((x,-q,z)) for x,q,z in (a,t)]
    v=(u-p).normalized()
    n=v.cross(Vector((0,0,1) if abs(v.z)<.995 else (0,1,0))).normalized()
    l=v.cross(n)
    if sides==4:
        rim=[n*(x*w/2)+l*(y*d/2) for x,y in ((1,1),(-1,1),(-1,-1),(1,-1))]
    else:
        rim=[n*(cos(2*pi*j/sides)*w/2)+l*(sin(2*pi*j/sides)*d/2) for j in range(sides)]
    for j,r in enumerate(rim):
        s=rim[(j+1)%sides]
        face([p+r,p+s,u+s,u+r],c,i)
        if sides!=4:
            face([p,p+s,p+r],c,i)
            face([u,u+r,u+s],c,i)
    if sides==4:
        face([p+r for r in reversed(rim)],c,i)
        face([u+r for r in rim],c,i)

def railing(a,t,height=1.02,c=alum,pitch=1.7,screen=False):
    p,u=Vector(a),Vector(t)
    dz=Vector((0,0,height))
    beam(p+dz,u+dz,.053,.053,c,sides=6 if fine else 4)
    beam(p+dz*.50,u+dz*.50,.038,.038,c)
    n=max(1,math.ceil((p-u).length/pitch))
    for j in range(n+1):
        x,q,h=p.lerp(u,j/n)
        post(x,q,h,h+height,.048,.048,c)
    if screen:
        beam(p+dz*.53,u+dz*.53,.024,.70,0x9daba8,10)

def steps(start,end,width,n,colour=0xbcb7ab,edge=yellow,axis='q'):
    # Walk from low to high. Lower flight may be turned across the track.
    x0,q0,z0=start
    x1,q1,z1=end
    for j in range(n):
        t=(j+.5)/n
        z=z0+(z1-z0)*(j+1)/n
        w,d=(width,abs(q1-q0)/n) if axis=='q' else (abs(x1-x0)/n,width)
        x,q=x0+(x1-x0)*t,q0+(q1-q0)*t
        if not fine:b(x,q,z-(z1-z0)/(2*n)-.052,w,d,(z1-z0)/n+.104,colour,10)
        if fine != (j in (0,n-1)):
            b(x-(x1-x0)*.39/n,q-(q1-q0)*.39/n,z+.005,
              w*.94 if axis=='q' else .042,.042 if axis=='q' else d*.94,.01,edge)
    for sign in (-1,1):
        side=Vector((sign*(width/2+.035),0,0) if axis=='q' else (0,sign*(width/2+.035),0))
        a,u=Vector(start)+side,Vector(end)+side
        if not fine:beam(a,u,.086,.37,stone,10)
        if not fine:
            railing(a,u,.94,alum)
        else:
            beam(a+Vector((0,0,.925)),u+Vector((0,0,.925)),.046,.046,0xdbc7a8,sides=6)
    if not fine:beam(Vector(start)-Vector((0,0,.167)),Vector(end)-Vector((0,0,.167)),width,.18,stone,10)

def gate_line(x,q,h,offsets,turned=False):
    def block(l,f,z,w,d,t,c,i=15):
        if turned:b(x-f,q+l,h+z,d,w,t,c,i)
        else:b(x+l,q+f,h+z,w,d,t,c,i)
    for j,l in enumerate(offsets):
        if not fine:
            block(l,0,.073,.34,1.53,.146,shadow)
            block(l,0,.48,.285,1.46,.86,0xb8b4ad,10)
            block(l,0,.934,.313,1.56,.18,wine)
            block(l,0,1.034,.27,1.46,.032,iron)
            block(l,.751,.699,.201,.069,.28,shadow)
            block(l,.791,.76,.077,.02,.039,0xafed8b if j%3 else red,7)
            block(l,.555,1.079,.225,.24,.064,blue)
            if j:
                # A single paddle folded against its housing. Leave the passage clear.
                block(l-.159,.24,.583,.039,.53,.39,wine)
        else:
            block(l,.737,.296,.152,.021,.226,0x847c76)
            block(l,.558,1.118,.135,.138,.018,0x929ec6)
            for side in (-1,1):
                block(l+side*.145,0,.922,.029,1.15,.044,0xd09298)

def ticket(x,q,h,side=1):
    if not fine:
        b(x,q,h+1.02,.54,.95,2.04,0x9a9187,10)
        b(x+.284*side,q,h+1.36,.049,.78,.61,shadow)
        b(x+.316*side,q,h+1.35,.026,.63,.44,0x83a8b1,7)
        b(x+.37*side,q,h+.921,.27,.89,.136,alum)
        b(x+.285*side,q,h+.698,.062,.43,.102,iron)
        b(x+.326*side,q,h+1.85,.033,.86,.24,0xecc089)
    else:
        for j in range(5):
            b(x+.335*side,q+(j-2)*.125,h+1.245,.018,.089,.044,paint)
        b(x+.339*side,q,h+1.437,.024,.53,.041,blue)

def lights(x,q,h,length=1.24,across=False,*,soffit=None):
    if fine:return
    a,d=(length,.19) if across else (.19,length)
    depth=.089
    b(x,q,h,a,d,depth,iron)
    b(x,q,h-.065,a-.04,d-.04,.054,lamp,7)
    if soffit is None:return
    # Two steel hangers and a central conduit in the shared shell. Recess
    # both ends 2 mm into the housing and the actual deck / roof underside.
    top=h+depth/2
    assert soffit>top
    bottom,end=top-.002,soffit+.002
    offset=length/2-min(length*.08,.128)
    for delta in (-offset,offset):
        if across:post(x+delta,q,bottom,end,.086,.056,alum)
        else:post(x,q+delta,bottom,end,.056,.086,alum)
    beam((x,q,bottom),(x,q,end),.036,.036,iron,sides=6)
