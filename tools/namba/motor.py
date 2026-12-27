"""The north drive in the tangent frame of the station parking deck.

The overhead photograph shows a light S curve between the garden and
the payment lanes. Control points constrain the two thresholds and avoid
the footway underneath. The first point is already inside the podium.
"""
def accessLine():
    a=(9814,-51.35)
    b=(9843.5,-44.7)
    def cubic(p,q,r,s,n):
        for i in range(n):
            t=i/n
            yield tuple((1-t)**3*x+3*t*(1-t)**2*y+3*t*t*(1-t)*z+t**3*w
                        for x,y,z,w in zip(p,q,r,s))
    return [
        *cubic((9785,-59.62),(9796.6,-57.65),(9802,-51.4),a,16),
        *cubic(a,(9825,-51.31),(9835,-53.6),b,20),
        *cubic(b,(9847.5,-40.512),(9850.58,-38.5),(9854.69,-38.5),13),
        (9854.69,-38.5),(9855,-38.5)
    ]

def arrivalDrive():
    road=[tangent(*q) for q in accessLine()]
    z=10.18
    # The tunnel cuts the retail wall at an oblique angle. Close the
    # wedges beside the opening, leaving the full deck width available.
    left,right=(rim(road,o) for o in (4.01,-4.01))
    if not fine:
        strip(road,7.4,9.32,z,0xbdb9b1,1,True)
        for side in (-1,1):
            rail=rim(road[14:],3.57*side)
            strip(rail,.34,z-.02,z+1.08,0xe3cbac,1)
            strip(rail,.39,z+1.08,z+1.16,0xf5e4cf,10)
            strip(rim(road,3.11*side),.158,z+.012,z+.05,0xf9f1dd)
        # The stems alternate across the span to keep the footway continuous.
        for j,l in [(15,-.85),(24,-1.94),(36,.42)]:
            center=road[j]
            u=offset(center,road[j+1],l)
            box(*u,4.36,1.25,1.37,8.88,0xb8afa1,1,True)
            a,b=[offset(center,road[j+1],r) for r in (-2.87,2.87)]
            beam((*a,8.956),(*b,8.956),1.26,.773,0xc5bdae,1)
        strip(road[3:15],8.46,13.86,14.42,0xd8b990,3,True)
        for lane in (left,right):
            strip(lane[3:15],.56,9.28,13.91,0xdcc3a0,3)
        # Concrete shoulders at the two oblique returns. No window
        # panels extending into the drive behind the mouth.
        for p,q in [(parkXY(456,1006),left[7]),(parkXY(505,1063),right[14])]:
            strip([p,q],.344,9.23,14.49,0xd5b897,1,True)
        beam((*left[14],14.16),(*right[14],14.16),.69,.43,0xf1dcc3,1)
        for i in range(5,len(road)-2,3):
            a,b,c=road[i:i+3]
            strip([a,b,lerp(b,c,.43)],.137,z+.012,z+.05,0xfff7e9)
        # Japan drives on the left. The deck is at the north end of the line.
        for j in (13,30,40):
            for direction in (-1,1):
                lane=rim(road,-1.62*direction)
                a,b=lane[j-direction],lane[j+direction]
                p,q=lerp(a,b,.11),lerp(a,b,.89)
                t=lerp(p,q,.62)
                strip([p,t],.194,z+.012,z+.049,0xf7f4e6)
                cap([offset(t,q,.504),q,offset(t,q,-.504)],z+.049,0xf7f4e6)
    else:
        for i in (5,8,11,13):
            a,b=rim(road,1.67)[i],rim(road,-1.67)[i]
            beam((*a,13.817),(*b,13.817),.18,.105,0xf6f4e8,7)
        for j in (15,27,38,45):
            a,b=[rim(road,d)[j] for d in (-3,3)]
            strip([a,b],.074,z+.014,z+.026,0x8b8880)
        for lane in (left,right):
            a=lane[14]
            for j in range(7):
                h=z+.12+.283*j
                beam((*a,h),(*a,h+.28),.485,.745,0xf6d78d if j%2 else 0x67625c,10)
