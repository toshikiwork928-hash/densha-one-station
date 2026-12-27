"""Road side of Imamiyaebisu. Keep the route 25 underpass open.

The station frontage occupies one bay on the north side. The bridge lies
between the two concrete frames which also support the neighbouring shops.
"""
def blueSpan():
    part('BlueSpan')
    blue,deep=0x255b8c,0x193c5b
    if not fine:
        box(0,0,-.826,.174,29.49,1.674,blue,10)
        for z in [-1.665,.017]:
            box(0,0,z,.429,29.55,.122,deep,10)
        for j in range(17):
            y=-14.46+j*1.808
            box(0,y,-.814,.386,.107,1.57,0x376592,10)
        for j in [-1,1]:
            box(0,9.18*j,-.842,.318,.864,1.582,0x2b5277,10)
            box(0,14.68*j,-1.787,.422,.396,.181,0x525e59,10)
    else:
        for j in [-1,1]:
            for y in [-9.48,-8.88,8.88,9.48]:
                for k in range(6):box(j*.166,y,-.223-k*.247,.039,.049,.057,0x5490ae,10)

def ebisuDoor(p,q,door=False):
    """The dark framing is outside the cream and sandstone wall."""
    ink=0x4f5355
    a,b=offset(p,q,.19),offset(q,p,-.19)
    mirror=abs(q[0]-p[0])<.5
    z=5.58
    if not fine:
        if door:
            wall([p,q],.073,3.89,0x605e55,1)
            wall([p,q],3.89,7.23,0xc9bfaf,1)
            lip=[offset(p,q,.471),offset(q,p,-.471)]
            strip(lip,.99,3.74,3.91,ink,10,True)
            strip([lerp(a,b,.06),lerp(a,b,.94)],.421,4.39,4.51,0xd35e28,10)
        else:
            wall([p,q],.073,2.83,0x87827b,3)
            wall([p,q],2.83,z,0xd3aa8a,1)
            wall([p,q],z,7.23,0xd7cabb,1)
        wall([p,q],7.23,8.12,0xacaaa1,1)
        wall([p,q],8.12,10.81,0xe4dfd2,0)
        # Set the high spandrel in front of the flared pier head.
        upper=[offset(p,q,.64),offset(q,p,-.64)] if mirror else [p,q]
        wall(upper,10.81,12.73,0xe4dfd2,0)
        if mirror:ribbon([p,q],upper,10.81,0xb7aea1,1)
        box(*a,3.096,.43,.43,6.01,ink,10,True)
        for z0,width,h in [(.356,.68,.53),(5.12,.67,.24),(5.45,.77,.18)]:
            box(*a,z0,width,width,h,ink,10)
        prev=None
        for k in range(11):
            t=k/10
            spot=(*lerp(a,b,t),5.139+1.816*math.sqrt(1-(t*2-1)**2))
            if prev is not None:beam(prev,spot,.252,.249,ink,10)
            prev=spot
        strip([p,q],.754,7.25,7.61,ink,10,True)
        strip(upper,.291,12.51,12.78,0xa5a59d,1)
        for t in [.22,.73]:
            u=lerp(p,q,t)
            if mirror:box(*u,9.84,.322,1.69,2.13,0x909795,8)
            else:box(*u,9.84,1.69,.322,2.13,0x909795,8)
    else:
        for t in [.071,.912]:
            u,v=lerp(a,b,t),lerp(a,b,t+.032)
            strip([u,v],.17,.24,5.69,ink,10)
        for y0 in [.89,2.68,4.48]:
            box(*a,y0,.47,.47,.061,0x676c70)
        for t in [.25,.5,.75]:
            u,v=lerp(p,q,t),lerp(a,b,t)
            beam((*v,7.21),(*u,6.6),.064,.078,0xe8e6df,10)

def ebisuGate():
    part('EbisuGate')
    # s=8986. Face three arches to the south and two more to the
    # parallel sidewalks. Avoid the road opening and the actual columns.
    if not fine:
        box(9.04,-.76,.136,24.03,18.96,.132,0xbab3a7,3,True)
        box(9.07,1.505,12.7,25.58,15.09,.134,0x98998e,10,True)
        box(9.07,-8.635,12.7,25.58,1.17,.134,0x98998e,10,True)
        for x,side in [(-3.191,-1),(21.327,1)]:
            for y in [-9.2,9.05]:box(x+.31*side,y,11.765,.667,.138,1.946,0xc6c3ba,0)
        wall([(21.327,9.05),(-3.191,9.05)],.18,12.72,0x9b9283,1)
    cuts=[-3.191,3.04,9.12,15.09,21.327]
    for j in range(4):
        ebisuDoor((cuts[j],-9.22),(cuts[j+1],-9.22),j==2)
    for j in range(3):
        a=-9.22+j*6.09
        ebisuDoor((21.327,a),(21.327,a+6.09))
        ebisuDoor((-3.191,a+6.09),(-3.191,a))
    if not fine:
        # Ticket office windows and doors, ticket gates and guide strip.
        for x in [9.61,10.82,12.06,13.3,14.55]:
            box(x,-9.48,.78,.28,.562,1.14,0x77756d,1,True)
            box(x,-9.55,1.41,.27,.554,.208,0x91988c,10)
        box(12.1,-9.37,4.93,4.67,.37,1.29,0xebe1d3,1)
        box(12.1,-10.027,.222,5.36,.42,.045,0xdda837,10,True)
        for x in [6.98,17.27]:
            box(x,-9.8,2.412,.21,.17,4.47,0x554e47,10,True)
            box(x,-9.86,3.84,.77,.161,1.77,0x535f62,1)
            box(x,-9.95,4.11,.55,.053,.69,0xd8d3bf,10,True)
    else:
        for x in [10.18,11.38,12.7,13.91]:
            box(x,-9.44,.761,.802,.152,.794,0xb78760,1)
        for x in [10.01,11.48,12.99,14.38]:
            box(x,-9.31,3.48,1.21,.371,.091,0xfae2b9,7)

def ebisuExterior():
    blueSpan()
    ebisuGate()
