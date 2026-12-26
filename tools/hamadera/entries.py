"""Ishizu entrances in May 2021. Axes: x toward track, y along front, z above grade."""
from math import cos,sin,pi

def entries(begin,local,face,box,fine):
    for n in range(4):
        high=n<2;east=n%2==1
        key=('Ishizu' if high else 'Suwa')+('East' if east else 'West')
        local(n*20);begin(key)
        centre=(0,2.58,-4.62,0)[n];half=(3.65,2.23,2.18,3.46)[n]
        sill=3.22 if high else 3.12
        wall=0xd8d7cd if high else 0xe3e1d9
        top=7.5 if high else 4.5
        frame=0xa09f98; steel=0x757974
        def post(x,y,a,b,r,colour):
            for j in range(8):
                u=j*pi/4;v=u+pi/4
                l,t=(x+r*cos(u),y+r*sin(u)),(x+r*cos(v),y+r*sin(v))
                face([(*l,a),(*t,a),(*t,b),(*l,b)],colour)
        def window(y,z,w,h):
            box(-.19,y,z,.104,w+.16,h+.18,0x787c79,10)
            box(-.25,y,z,.034,w,h,0xd9e4e5,6)
            box(-.22,y,z-h/2-.08,.30,w+.31,.082,0xc9c9c1,10)
            for i in (-1,0,1):box(-.284,y+i*w/4,z,.034,.05,h,0xb6bab8)
        if not fine:
            # Deep reveals. No dummy wall through the opening.
            box(6.52,0,top/2,6.96,26,top,wall,0)
            box(1.52,0,(top+sill)/2,3.04,26,top-sill,wall,1)
            for a,b in ((-13,centre-half),(centre+half,13)):
                box(1.52,(a+b)/2,sill/2,3.04,b-a,sill,wall,0)
                box(-.055,(a+b)/2,.27,.11,b-a,.54,0x909184,3)
            box(1.38,centre,.059,3.17,2*half,.118,0xa4a394,11)
            box(1.54,centre,sill-.06,3.04,half*2,.118,0xa3a199,1)
            box(3.023,centre,1.58,.03,half*2,3.09,0x4c4943,8)
            for side in [-1,1]:
                y=centre+side*(half-.05)
                box(1.52,y,sill/2,3.04,.099,sill,0xb2b2ab,1)
                box(2.967,centre+side*half*.49,1.44,.08,half*.82,2.45,0x868e8f,7)
                box(1.27,centre+side*half*.59,sill-.154,1.54,.164,.051,0xf6f2e4,14)
            gates=4 if half>3 else 2
            for i in range(gates):
                y=centre+(i-(gates-1)*.5)*1.14
                box(2.155,y,.57,1.03,.275,.90,0x919697,10)
                box(2.155,y,1.045,1.05,.294,.05,0x3f4649)
                box(1.633,y,.902,.029,.256,.142,0xad5169)
            box(.91,centre+.59,.123,2.16,.30,.009,0xe5bc39)
            box(4.98,0,top+.077,10.38,26.35,.154,0x746f65,5)
            box(-.175,0,top-.027,.074,26.38,.209,0x895745 if high else steel,10)
            if n==0:
                box(-.06,-7.1,5.91,.12,11.8,3.03,0xbcb5a7,1)
                box(-.079,-7.1,4.36,.158,11.8,.10,0x827868)
                box(-.062,5.89,5.384,.124,14.2,4.27,0xeeeae0,1)
                window(-5.4,6.24,2.36,1.02)
            if n==1:
                box(-.085,-4.47,5.36,.17,10.8,4.25,0xd9d8cd,1)
                for y in (centre+half+.51,centre+half+1.75):
                    box(-.119,y,3.75,.238,.78,.86,0xa5a69d,10)
                    for j in range(3):post(-.071,y+j*.148,.075,3.33,.039,0xa6a8a6)
            if n==2:
                for y in (.4,4.4,9.56):window(y,2.06,3.1,1.6)
                for y in (-8.2,6.13):post(-.123,y,.05,4.39,.069,0xb9b8ad)
            if n==3:
                box(-.92,0,3.54,1.84,8.67,.13,0x79838a,5)
                box(-1.83,0,3.54,.076,8.72,.21,0x556671,10)
                for y in (-3.98,3.98):
                    box(-1.55,y,1.79,.19,.19,3.40,0xc0beb8,10)
                    box(-1.55,y,.21,.28,.28,.25,0x6b747b)
        else:
            # Finish strips, anti-slip thresholds and drainpipes.
            for i in range(2):
                box(.12+.26*i,centre,.124,.039,2*half-.31,.008,0x74716b)
            for i in range(9):box(.29+i*.21,centre+.59,.131,.05,.274,.009,0xb38b2c)
            for y in (-12.71,12.71):
                post(-.189,y,.002,top-.023,.059,0x898d89)
                for h in (.32,2.56,4.06):box(-.13,y,h,.26,.168,.058,0xa7a8a2)
            if high:
                for i in range(57):
                    y=-12.8+i*.455
                    if n==1 and not -9.82<y<.9:continue
                    if n==0 and y< -1.15:continue
                    box(-(.137 if n==0 else .18),y,5.49,.026,.046,3.82,0xb8b5aa)
            else:
                for i in range(27):box(-.034,-12.89+i*.99,4.27,.072,.039,.38,0xb0afa5)
                if n==2:
                    for y in (.4,4.4,9.56):
                        for j in range(17):post(-.35,y-1.46+j*.1825,1.22,2.93,.014,0xbab9b1)
                        box(-.35,y,2.97,.054,3.24,.084,0xb9bbb6)
