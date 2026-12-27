"""Small construction tools shared between the traced sites. Local metres."""

def length(p,q):return math.dist(p,q)

def along(p,q,t,z=None):
    x,y=lerp(p,q,t/length(p,q))
    return (x,y,z) if z is not None else (x,y)

def offset(p,q,b):
    x,y=q[0]-p[0],q[1]-p[1]
    f=b/math.hypot(x,y)
    return p[0]+y*f,p[1]-x*f

def rim(pts,b,closed=False):
    # Mitre with a finite bevel at path turns.
    out=[]
    for j,p in enumerate(pts):
        u,v=pts[j-1],pts[(j+1)%len(pts)]
        if j==0 and not closed:out.append(offset(p,v,b))
        elif j==len(pts)-1 and not closed:out.append(offset(p,u,-b))
        else:
            a,d=offset(p,v,b),offset(p,u,-b)
            t=lerp(a,d,.5)
            k=min(1.75,(abs(b)/max(.001,length(p,t)))**2)
            out.append(lerp(p,t,k))
    return out

def sides(pts):
    if outline(pts)<0:pts=pts[::-1]
    return list(zip(pts,pts[1:]+pts[:1]))

def strip(pts,w,z,h,c,i=10,under=False,loop=False):
    # Continuous walls, no coplanar end plates on consecutive pieces.
    a,b=rim(pts,w/2,loop),rim(pts,-w/2,loop)
    if loop:
        a=a+[a[0]];b=b+[b[0]]
    else:
        wall([b[0],a[0]],z,h,c,i)
        wall([a[-1],b[-1]],z,h,c,i)
    wall(a,z,h,c,i);wall(b,z,h,c,i,True);ribbon(a,b,h,c)
    if under:
        for j,p in enumerate(a[1:]):
            cap([a[j],b[j],b[j+1],p],z,c,15,True)

def arc(cx,cy,rx,ry,a,b,n):
    return [(cx+rx*cos(a+(b-a)*i/n),cy+ry*sin(a+(b-a)*i/n)) for i in range(n+1)]

def bands(p,q,z,h,c,i=6,n=1):
    xy=p
    for k in range(n):
        uv=lerp(p,q,(k+1)/n)
        wall([xy,uv],z,h,c(k) if callable(c) else c,i(k) if callable(i) else i)
        xy=uv

def room(p,q,z,h,sill=.45,t=.29,c=0xc4b6a1,glass=0xd8e3e5,pitch=4.2,lit=True):
    n=max(1,round(length(p,q)/pitch))
    bands(p,q,z,z+sill,c,1)
    bands(p,q,z+sill,h-t,glass,
          lambda k:7 if lit and randomizer.random()<.29 else 6,n)
    bands(p,q,h-t,h,c,10)

def rooftop(x,y,z,w,d,h,base=0x999586):
    # Screened plant room, folded rain cap and extract fan
    if not fine:
        box(x,y,z+h*.5,w,d,h,base,8,True)
        box(x,y,z+h+.1,w+.35,d+.36,.2,0xe4dfcd,10)
        for j in [-1,1]:
            a,b=x+j*w*.24,y
            r=min(d*.33,w*.17)
            solid(ellipse(a,b,r,r,10),z+h+.2,z+h+.47,0x9c9d96,10,0x575c5c,True)
    else:
        for j in [-1,1]:
            for k in [-1,0,1]:
                box(x+j*w*.24,y+k*d*.105,z+h+.49,min(d*.51,w*.28),.067,.052,0xb6bab8)

def curb(pts,z,h=.98,metal=False):
    if not fine:
        strip(pts,.22,z,z+h-.11,0x8b928f if metal else 0xe5c897,14 if metal else 1)
        strip(pts,.27,z+h-.11,z+h,0xd7d7ce,10)
    else:
        for a,b in zip(pts,pts[1:]):
            n=math.ceil(length(a,b)/2.6)
            if metal:
                for k in range(n):
                    box(*lerp(a,b,k/n),z+h*.51,.075,.084,h*1.02,0x676d67,10,True)
            beam((*a,z+h+.066),(*b,z+h+.066),.068,.068,0x606668)

def plants(name,points,z,spacing=3.7,rad=2.2,height=5.1,rng=None):
    # Carry the unused part of a spacing through corners, to prevent stacks.
    if fine:return
    if rng is None:rng=randomizer
    left=spacing*.48
    for p,q in zip(points,points[1:]):
        d=length(p,q)
        while left<d:
            a,b=along(p,q,left)
            r=rng.random()
            if r<.20:foliage(name,a,b,z,height*.29,rad*.73,'Bush')
            elif r<.28:foliage(name,a,b,z,height*1.18,rad*.81,'Spire')
            else:foliage(name,a,b,z,height*(.57+.59*r),rad*(.65+.34*r))
            left+=spacing*rng.uniform(.79,1.18)
        left-=d
