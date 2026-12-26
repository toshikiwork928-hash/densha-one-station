"""Moulded platform shells. +X faces track, Y along platform, Z from floor.
Profile and dish lofted independently of colour; see docs/platform-seating.md.
"""
from math import sin, cos, pi

def seating(begin,local,face,box,fine):
    local()
    def fastener(x,y,z,r,h,colour):
        pts=[(x+r*cos(i*pi/3),y+r*sin(i*pi/3)) for i in range(6)]
        for a,b in zip(pts,pts[1:]+pts[:1]):
            face([(*a,z),(*b,z),(*b,z+h),(*a,z+h)],colour)
        face([(*a,z+h) for a in pts],colour)
    if fine:
        begin('Hardware')
        for mount in [-.76,.76]:
            for dx in [-.134,.134]:
                for dy in [-.045,.045]:
                    fastener(dx,mount+dy,.019,.014,.014,0xcad0d1)
            box(0,mount,.055,.124,.091,.072,0x555f65)
        for end in [-1,1]:
            box(0,end*1.019,.336,.095,.008,.072,0x363d42)
        return
    begin('Frame')
    box(0,0,.336,.096,2.03,.074,0x75818b,10)
    for mount in [-.76,.76]:
        box(0,mount,.0095,.33,.15,.019,0x505861)
        # Flared pedestals taper to the central support rail.
        contour=[(-1,-.65),(-.8,-1),(.8,-1),(1,-.65),(1,.65),(.8,1),(-.8,1),(-1,.65)]
        for z,w,h,d in [(.019,.109,.103,.053),(.103,.053,.242,.045),(.242,.045,.299,.085)]:
            for a,b in zip(contour,contour[1:]+contour[:1]):
                def pt(p,s,t):return (p[0]*s,mount+.04*p[1],t)
                face([pt(a,w,z),pt(b,w,z),pt(b,d,h),pt(a,d,h)],0x99a4ab)
    begin('Seats')
    # x, z, width, side bolsters along the normal. Rounded top and waterfall lip.
    profile=[(-.219,.898,.135,.016),(-.217,.886,.181,.022),(-.211,.85,.21,.032),
             (-.19,.711,.222,.045),(-.174,.57,.226,.038),(-.159,.506,.23,.032),
             (-.128,.469,.238,.028),(-.074,.449,.245,.024),(.044,.441,.248,.026),
             (.152,.453,.247,.018),(.201,.455,.234,.013),(.224,.441,.219,.009),
             (.232,.418,.198,.004)]
    for mid in [-.81,-.27,.27,.81]:
        rings=[]
        for i,(x,z,w,dish) in enumerate(profile):
            a,b=profile[max(0,i-1)],profile[min(len(profile)-1,i+1)]
            nx,nz=a[1]-b[1],b[0]-a[0]
            mag=(nx*nx+nz*nz)**.5
            def point(q,t):
                delta=dish*q*q+t
                return (x+nx*delta/mag,mid+q*w,z+nz*delta/mag)
            ring=[point(q,0) for q in (-1,-.73,-.4,0,.4,.73,1)]
            ring+=[point(q,-.021) for q in (1,.73,.4,0,-.4,-.73,-1)]
            rings.append(ring)
        for a,b in zip(rings,rings[1:]):
            for j in range(14):
                k=(j+1)%14
                face([a[j],b[j],b[k],a[k]],0xffffff if j<6 else 0xe0e6ec)
        for pts in [rings[0],rings[-1][::-1]]:
            for j in range(6):
                face([pts[j],pts[j+1],pts[-2-j],pts[-1-j]],0xf9fbff)

        # Each cradle meets the actual underside of the moulding at q=±0.4.
        begin('Frame')
        for j in [9,11]:
            for ra,rb in zip(rings[7:9],rings[8:10]):
                a,b=ra[j],rb[j]
                c,d=(b[0],b[1],.373),(a[0],a[1],.373)
                face([a,b,c,d],0x77848b)
                def edge(r):
                    v,w=r[j],r[j+1]
                    return tuple(x+(y-x)*.35 for x,y in zip(v,w))
                va,vb=edge(ra),edge(rb)
                vc,vd=(*vb[:2],.373),(*va[:2],.373)
                face([vd,vc,vb,va],0x77848b)
                face([d,c,vc,vd],0x535e67)
                if ra is rings[7]:face([a,d,vd,va],0x77848b)
                if rb is rings[9]:face([c,b,vb,vc],0x77848b)
        begin('Seats')
