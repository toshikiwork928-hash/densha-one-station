"""Nambanaka seen across Parks. Y=0 at 9800. X=0 at -250.

Four occupied levels below the segmental roof. The long raised strip and
two deep returns on the narrow face are visible from the station viaduct.
"""
def vaultRoof(x,y):
    stone=0xbebab1
    steel=0x817873
    ring=rect(x,y,61.8,100.8)
    if not fine:
        for j,(p,q) in enumerate(sides(ring)):
            if j==2:
                # Recess the ticket windows behind the fluted central bay.
                wall([p,q],.16,5.45,0x777373,6)
                for a in [-14.67,0,14.67]:
                    solid(ellipse(x+a,y+51.16,.885,.88,10),.16,6.7,stone,1,False,True)
                box(x,y+51.54,5.87,38.74,3.39,1.17,stone,1)
                box(x,y+53.25,5.93,18.33,.08,.95,0x567394,10)
                fold=[(x+17.4-2.9*b,y+50.41+(b%2)*1.51) for b in range(13)]
                for k in range(3):
                    z=6.455+3.17*k
                    wall(fold,z,z+.46,0x52565b,6)
                    wall(fold,z+.46,z+3.17,0xd0cfc4,1)
                cap(fold+[(x-17.4,y+50.32),(x+17.4,y+50.32)],15.965,stone)
                wall([p,q],5.45,16.77,0x948f87,3)
                for a in [-25.61,-19.65,19.65,25.61]:
                    box(x+a,y+51.04,8.52,3.04,1.72,16.71,stone,3,True)
                continue
            for k in range(4):
                z=.16+4.1525*k
                room(p,q,z,z+4.1525,1.246,.933,stone,0x929d9d,3.8)
            ribs(p,q,.16,17.1,7.23,0xb7b2a8,1.55)
        for z in [4.37,8.525,12.67]:
            strip(ring[3:]+ring[:3],.96,z-.57,z+.52,0xc9c5bb,1,under=True)
        strip(ring,1.12,16.7,19.92,stone,1,True,True)
        strip(ring,1.24,19.93,20.31,0xa8a99e,10,True,True)
        cap(ring,18.23,0x72695f)
        box(x,y+51.2,18.22,41.6,1.72,2.88,0xcac5b8,1)
        box(x,y+52.16,18.37,15.26,.25,1.08,0x363c40,6)
    # Dark roll-formed roof with metal flashing, a lighter inset cap
    # around the centre opening, and paired gable arches above the eaves.
    def h(u):return 31.7-11.8*(u/31.73)**2
    for j in range(-12,12):
        u,v=[a*31.73/12 for a in (j,j+1)]
        a,b=x+u,x+v
        if not fine:
            face([(a,y-50.97,h(u)),(b,y-50.97,h(v)),(b,y+50.97,h(v)),
                  (a,y+50.97,h(u))],0x665551 if j in [-12,11] else 0x5f5350,10)
            for side in [-1,1]:
                p0,p1=y+49.03*side,y+50.97*side
                points=[(a,p0,18.29),(b,p0,18.29),(b,p0,h(v)),(a,p0,h(u))]
                face(points if side<0 else points[::-1],0x695f5b,3)
                beam((a,p1,h(u)),(b,p1,h(v)),.74,.9,0xd2ccc3)
        elif j>-12:
            box(a,y,h(u)+.073,.121,101.67,.177,steel,10)
    if not fine:
        # The squared upstand hides the curved central roof seam.
        box(x,y,31.25,22.92,55.67,3.41,0xaca59b,10)
        box(x,y,33,21.14,53.8,.262,0x635a59,5)
        strip(rect(x,y,22.58,55.34),.452,32.74,33.47,0xc1bbb1,10,True,True)
    else:
        for k in [-1,0,1]:
            box(x+2.73*k,y+52.4,21.51,.12,.12,6.65,0xe5dfcf,10)
        for k in range(10):
            box(x,y-24.29+k*5.41,33.17,21.42,.151,.153,0x928b80,10)

def arena():
    part('Arena')
    if not fine:
        cap([(-34.67,-52.17),(33.22,-47.59),(37.1,78.79),(-34.71,84.42)],.16,0xbeb6ac,11)
        for x in [-29,-23,-16,-9,9,16,23,29]:
            a,b=x-2.5,70.72+(x%3)*2.89
            box(a,b,.27,2.48,2.42,.22,0x6f644d,9,True)
            foliage('Arena',a,b,.38,6.95,2.23)
    vaultRoof(-2.24,8.65)
