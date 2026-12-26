"""Minato, May 2021. Make one two-sided concourse in the station atlas.
Local Y points north. The existing railway columns at +/-2 m stay in solid bays.
"""
from math import cos,sin,pi

def minato(begin,local,face,box,fine):
    local(275);begin('Minato')
    wall=0xb6b7b6
    edge=8.5
    depth=3.32
    midpoint=7.4
    height=3.53
    if not fine:
        box(0,0,3,2*(edge-depth),35,6,0xb2b1ab,3)
    for side in [-1,1]:
        west=side<0
        half=3.72 if west else 3.18
        def block(u,v,z,w,d,h,c,i=15):
            box(side*(edge-u),v+midpoint,z,w,d,h,c,i)
        def pipe(u,v,z0,z1,r,c):
            x,y=side*(edge-u),v+midpoint
            for i in range(10):
                a=i*pi/5;b=a+pi/5
                p,q=(x+r*cos(a),y+r*sin(a)),(x+r*cos(b),y+r*sin(b))
                face([(*p,z0),(*q,z0),(*q,z1),(*p,z1)],c,10)
        if not fine:
            block(depth/2,-midpoint,(6+height)/2,depth,35,6-height,wall,1)
            for a,b in [(-17.5-midpoint,-half),(half,17.5-midpoint)]:
                block(depth/2,(a+b)/2,height/2,depth,b-a,height,wall,1)
                block(-.04,(a+b)/2,.23,.08,b-a,.46,0x8b8982,3)
            # Stone nosing, contrasting entrance mat and guidance tiles.
            block(1.4,0,.06,3.83,2*half,.12,0xc0b6a2,11)
            block(.17,0,.124,.73,2*half-.18,.008,0x72665e,8)
            block(1.52,.535,.136,3.99,.34,.014,0xedbd49)
            block(3.30,0,1.77,.035,2*half,3.51,0x635e56,8)
            block(1.64,0,3.46,3.3,2*half,.125,0xe2dfd1,1)
            for k in [-1,1]:
                block(1.6,k*(half-.06),1.76,3.26,.12,3.3,0xe0dbcd,0)
                block(1.38,k*1.71,3.37,1.52,.24,.052,0xfff8ed,14)
                block(3.23,k*1.4,1.5,.085,2.32,2.62,0xb2b6b7,7)
            block(1.4,-half+.16,1.66,1.96,.11,1.84,0xa2bdc5,6)
            # Stainless turnstiles with charcoal reader hoods and rose cheeks.
            for idx in range(4):
                v=(idx-1.5)*1.07
                block(2.44,v,.585,1.12,.31,.91,0xb0b2ac,10)
                block(2.44,v,1.064,1.15,.331,.065,0x35323b)
                block(1.86,v,.87,.052,.304,.286,0xb74a71)
                block(1.827,v,.941,.021,.173,.077,0x383338)
            block(-.128,0,4.19,.262,4.35,.97,0x777771,10)
            block(-.077,-midpoint,5.97,.174,35,.06,0x686b6b)
            if west:
                for v in (-5.66,5.15):
                    pipe(-.175,v,.08,5.98,.108,0x798180)
                block(.53,-half+.22,.61,1.25,.36,.96,0xa59f94,10)
            else:
                for v in (-5.28,-6.41):
                    block(-.31,v,1.78,.62,.85,2.64,0x9b9c94,10)
                    block(-.65,v,1.74,.08,.69,2.28,0xc6c6bb,0)
                block(-.55,0,5.64,1.13,9.73,.34,0x969c9b,10)
                block(-1.12,0,5.64,.071,9.78,.36,0xdbdbd4,10)
        else:
            # Horizontal cladding returns around each opening; avoid coplanar strips.
            for row in range(24):
                z=.52+.23*row
                for a,b in ([(-17.5-midpoint,-half),(half,17.5-midpoint)] if z<height else [(-17.5-midpoint,17.5-midpoint)]):
                    block(-.017,(a+b)/2,z,.034,b-a,.025,0x686d6d)
            for k in [-1,1]:
                block(1.67,k*(half-.148),.26,3.29,.058,.26,0x777168)
                block(.04,k*half,1.84,.234,.091,3.34,0x878b86,10)
                for v in [-5.66,5.15] if west else [-5.28,-6.41]:
                    if west:
                        for z in (1.26,3.5,5.4):
                            if k<0:pipe(-.175,v,z,z+.056,.139,0x515452)
                    else:block(-.696,v+k*.21,1.75,.024,.063,.25,0x535453)
            for v in (-.64,.64):
                block(1.6,v,3.16,.057,.031,.45,0x4e5555)
            block(1.62,0,2.88,.152,1.61,.41,0x3b4655)
            block(1.54,0,2.88,.015,1.5,.303,0xd7d7c6,14)
            for j in range(3):block(.8+.38*j,-half+.234,1.63,.043,.04,1.83,0x6f726e)
            for i in range(11):block(-.49+i*.36,.535,.15,.047,.23,.014,0xd19732)
