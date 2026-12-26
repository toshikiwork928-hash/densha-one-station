"""Wakayama ferry facility. Coordinates x along frontage, y away from road.
The 26 x 17 m reservation contains the threshold, return walls and walkway.
Reuses the recessed entrance, window and post profiles from Hamadera
entries.py (11b70ce). Door & panel divisions are illustrative."""
from math import pi,sin,cos

def ticket(face,box,fine):
    wall=0xd8d7cd; steel=0x757974; sill=3.22
    def post(x,y,a,b,r,colour):
        for j in range(8):
            u=j*pi/4;v=u+pi/4
            l,t=(x+r*cos(u),y+r*sin(u)),(x+r*cos(v),y+r*sin(v))
            face([(*l,a),(*t,a),(*t,b),(*l,b)],colour)
    def window(x,z,w,h):
        if fine:
            for i in (-1,0,1):box(x+i*w/4,-7.324,z,.05,.034,h,0xb6bab8)
            return
        box(x,-7.21,z,w+.16,.104,h+.18,0x787c79,10)
        box(x,-7.29,z,w,.034,h,0xaabdc1,6)
        box(x,-7.25,z-h/2-.08,w+.31,.30,.082,0xc9c9c1,10)
    if not fine:
        # Leave a return for the linkage at x>5.3, y=5.2 on the upper floor.
        box(0,2,sill/2,26,13,sill,wall,0)
        box(0,-2.1,5.31,26,10.2,4.18,wall,0)
        box(-3.9,5.75,5.31,18.2,5.5,4.18,wall,1)
        box(0,0,-.155,26.1,17.1,.5,0x828583,3)
        for side in (-1,1):
            box(8*side,-5.85,1.61,10,2.7,sill,wall,0)
            box(8*side,-7.255,.27,10,.11,.54,0x909184,3)
            for j in (5,10):window(j*side,1.92,3.75,1.33)
            box(2.94*side,-5.85,1.61,.12,2.7,sill,0xb2b2ab,1)
            box(1.43*side,-4.53,1.49,2.84,.064,2.78,0x445158,7)
            box(1.43*side,-6.06,3.16,.18,1.6,.055,0xe6e5d5,14)
            post(side*3.14,-8.18,.083,3.12,.102,steel)
            box(side*13.03,-2.4,5.43,.11,8.7,1.54,0x516e7b,6)
        box(0,-7.55,3.19,9.6,1.9,.182,0xa7a797,10)
        box(0,-8.48,3.2,9.6,.11,.26,0x405e6c,10)
        box(0,-6.08,.103,5.8,3.17,.055,0xb4afa3,11)
        box(0,-6.92,.139,.3,3.06,.012,0xe5bc39)
        # Leave the incoming gallery roof clear under the top slab.
        box(0,0,7.57,26.48,17.45,.34,0xbec0b4,3)
        for i in range(9):window((i-4)*2.835,5.42,2.52,1.64)
        for x in (-12.95,12.95):box(x,0,7.86,.18,17.1,.29,0xbdbeb0)
        for y in (-8.5,8.5):box(0,y,7.86,25.72,.18,.29,0xbdbeb0)
        for i in range(10):box(0,-7.62+i*1.68,7.786,25.65,.069,.088,0x999d96,10)
    else:
        for side in (-1,1):
            for x in (5,10):window(x*side,1.92,3.75,1.33)
            post(side*12.83,-7.4,.03,7.51,.071,0x828581)
            for i in range(7):box(13.11*side,-6.62+1.39*i,5.42,.065,.061,1.65,0xd7dad2)
        for i in range(9):window((i-4)*2.835,5.42,2.52,1.64)
        for x in [-2.82,-1.44,0,1.44,2.82]:box(x,-4.595,1.5,.054,.055,2.78,0xc4c9c7)
        for z in [.23,1.16,2.86]:box(0,-4.61,z,5.67,.058,.065,0x969e9f)

def industrial(face,emit,fine):
    # At 56 m the jambs and caps still remain inside the original 20 cm
    # eaves allowance. Compress only the projection beyond the mass wall.
    def project(t):
        return t if abs(t)<=4 else (4+(abs(t)-4)*.12)*(1 if t>0 else -1)
    def box(x,y,z,w,d,h,c,i):
        l,r=project(x-w/2),project(x+w/2)
        a,b=project(y-d/2),project(y+d/2)
        emit((l+r)/2,(a+b)/2,z,r-l,b-a,h,c,i)
    # 8 m square unit. Scale to the mapped footprint. The gable stays in OSM.
    for side in (-1,1):
        for turn in (False,True):
            def panel(x,y,z,w,d,h,c,i=10):
                if turn:box(side*y,x,z,d,w,h,c,i)
                else:box(x,side*y,z,w,d,h,c,i)
            if not fine:
                panel(0,4.025,.37,8,.053,.74,0x7c7e78,3)
                panel(0,4.018,5.85,7.65,.05,.86,0x617b83,6)
                for x in (-3.9,0,3.9):panel(x,4.057,3.75,.115,.115,7.5,0xbdbdb4)
                panel(0,4.07,7.34,8,.158,.24,0x696e70)
                if not turn:
                    panel(0,4.053,2.18,3.72,.12,4.36,0x646964)
                    panel(0,4.13,2.11,3.54,.05,4.22,0x929693)
                    panel(0,4.135,4.36,4,.19,.19,0x626967)
            else:
                for j in range(8):
                    panel(-3.5+j,4.056,5.85,.054,.03,.84,0xbebeb7)
                if not turn:
                    for j in range(17):panel(0,4.16,.235*(j+1),3.5,.016,.021,0x616966)
