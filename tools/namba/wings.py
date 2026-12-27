"""Connections from the south galleries to the north forecourt.

All of these plots are measured from s=10000, on the tangent. The street
grid is already in projected game coordinates. Only pedestrian paving is
included in these assets. Vehicle lanes belong to the street renderer.
"""

def nansanWalk():
    part('Nansan')
    if not fine:
        # From the last motor-vehicle access to the northeast corner
        # of the building. The east edge widens past the small shops.
        walk=[(75.36,-24.45),(94.87,-25.04),(94.87,3.28),(106,12.5),
              (106,51.48),(104.09,56.13),(104.09,98),(107.27,124.48),
              (108.42,166.17),(111,188.78),(116.31,207.06),(116.31,222.93),
              (102.78,235.49),(94.14,221),(94.14,172),(85.18,172),
              (85.18,117.41),(82.09,114.49),(82.09,33.17),(75.36,29.15)]
        solid(walk,.028,.148,0x847e74,11,0xb2aba0,True)
        strip([(89,-24),(90.41,18.4),(90.41,94),(91.98,117.18),
               (93.5,168.72),(96.5,181.35),(102.4,201.8),(103.61,217.54)],.358,.148,.184,0xd1ad58)
        for x in [85.79,91.25]:
            strip([(x,-24.19),(x,107.3)],.203,.148,.176,0x8c8a82)
        for j in range(18):
            y=-20+j*10.64
            a=75.41 if y<28 else 82.2 if y<114 else 85.38
            b=94.65 if y<14 else 103.66
            cap(rect((a+b)/2,y,b-a,.119),.157,0xaca092,11)
        # A narrow line of standing lights by the frontage. Leave the
        # north approach clear where the two crowds meet the arcade.
        for j in range(12):
            y=14.03+16.37*j
            if 95<y<109:continue
            x=101.44 if y<138 else 105.12 if y<188 else 109.1
            box(x,y,3.57,.185,.18,6.85,0x4d5355,10,True)
            box(x-.75,y,6.87,1.7,.26,.23,0x616361,10)
            box(x-1.18,y,6.72,.775,.217,.114,0xffebba,7)
            box(x,y,.53,.365,.36,.762,0x5c5b5b,10,True)
        # A shop return in front of the concourse and hotel. The top of
        # the glass follows the hall cornice. Keep the platform wall, its
        # shop texture and the original railway roof behind the glass.
        p,q=(81.51,34.01),(81.51,114.98)
        for k,z in enumerate([0,6.43,13.29]):
            h=[6.43,13.29,20.54][k]
            room(p,q,z,h,.49,.38,0x666764,0x75939c,3.11,k==0)
        box(80.88,34.19,7.8,1.22,.19,7.14,0x717169,1)
        box(81.24,114.81,7.8,.5,.19,7.14,0x717169,1)
        for j in range(8):
            y=34.28+j*11.48
            box(81.69,y,3.21,.61,.45,6.39,0xd3c9af,1,True)
        for z,c in [(6.49,0xdacbb3),(13.32,0x3e4b56),(20.45,0x65686a)]:
            box(81.66,74.52,z,.81,80.83,.46,c,10,True)
        for i in range(16):box(81.64,34.62+5.29*i,13.5,.18,.135,13.71,0x515e65,10)
        # Ramp-side service doors, below the concourse slab. Floor and
        # mezzanine stop before the Nankai building to the north.
        for i in range(8):
            x=77.79
            y=37.04+i*4.92
            box(x,y,5.86,4.98,4.84,11.72,0x85817b,8,True)
        box(80.85,34.36,11.57,.82,.51,16.47,0x8a8b88,10,True)
        box(78.27,34.34,5.75,5.74,.19,11.5,0xc1b9b3,1,True)
    else:
        for j in range(24):
            y=35.1+j*3.42
            box(81.84,y,6.14,.37,.091,.41,0xb8b5aa,10)
            box(81.76,y,5.39,.14,.31,.28,0xffe6af,7)
        for j in range(20):
            x=102.14
            y=12.8+4.21*j
            box(x,y,.43,.175,.18,.56,0x6b6d68,10,True)
            box(x,y,.761,.184,.182,.114,0xb8b7ad,1)

def westAddition():
    part('WestWing')
    # Enclosed wing connecting the station, the high office and the
    # rounded, stone corner at the beginning of the pedestrian square.
    outer=[(-64.64,87.11),(-32.11,87.11),(-32.11,170.48),(-43.51,170.48),
           (-52.54,162.55),(-58.26,149.3),(-63.27,118.83)]
    for i,(p,q) in enumerate(sides(outer)):
        if not fine:
            room(p,q,0,6.36,.52,.72,0xc7b190,0xb4b9b2,3.42)
            for j in range(4):
                z=6.36+j*4.87
                room(p,q,z,z+4.87,1.04,1.23,0xcfc2ac,0x96a5a8,3.24)
            wall([p,q],25.84,29.42,0xc3b394,1)
            if i>=2:ribs(p,q,5.8,29.4,7.6,0xd7cbb5,.74)
        elif i>=2:
            for j in range(1,max(2,int(length(p,q)//3.43))):
                x,y=along(p,q,3.43*j)
                box(x,y,3.88,.62,.69,7.65,0xd9cab1,1,True)
    if not fine:
        cap(outer,29.42,0x9c988c)
        strip(outer,.37,29.42,30.14,0xd8cdb5,1,False,True)
        strip(outer[2:],2.57,5.22,5.71,0x515355,10,True)
        for z in [10.41,15.28,20.15,25.02]:
            strip(outer[2:],.92,z,z+.29,0xdeccad,10,True)
        box(-47.13,111.45,31.65,23.08,40.33,4.46,0x999a94,8,True)
        box(-47.13,111.45,34.13,23.55,40.67,.5,0xbfbfba,10)
        for j in range(3):
            rooftop(-46.1,98.15+j*11.95,34.38,13.3,8.28,1.82)
        rooftop(-44.37,141.86,29.42,13.12,13.44,4.16)
        rooftop(-41.01,158.48,29.42,10.85,4.86,2.65)
        # The western pavement turns around the extension and links up
        # with Hiroba. No slab crosses the line of the national road.
        foot=[(-71.61,86.32),(-65.68,86.32),(-64.01,118.94),
              (-58.86,149.69),(-53.08,162.87),(-43.9,170.97),
              (-40.14,171.92),(-38.4,236.25),(-49.72,236.03),(-50.42,214.27),
              (-58.13,197.13),(-65.01,178.66)]
        solid(foot,.025,.136,0x878178,11,0xa9a194,True)
        strip([(-68.36,87.4),(-63.95,144.7),(-59.75,171.9),(-49.12,203.61),
               (-44.7,220.7),(-44.7,234)],.31,.136,.174,0xc0a558,4)
        for j in range(7):
            x,y=[(-70.24,98),(-68.94,116),(-66.43,139),(-64.21,160.4),
                 (-59.91,181.9),(-54.89,198.9),(-47.09,220.14)][j]
            box(x,y,3.63,.197,.197,7.1,0x4a5155,10,True)
            box(x+.62,y,7.1,1.68,.31,.173,0x5e6060,10)
            box(x+1.11,y,6.99,.641,.25,.129,0xffdea4,7)

shopBounds=[]
def reserveShop(points):
    if fine:return
    x,y=zip(*points)
    # Include projecting fascias. The game uses this list only for the
    # random, unmapped houses between the shops and the service streets.
    if min(x)>82 and min(y)<107:
        shopBounds.append([round(n,2) for n in (min(x)-.78,max(x)+.78,min(y)-.78,max(y)+.78)])

def nambaOutlet(pts,floors,color,trim,front,*,sign=None,step=3.84,glass=0x84979b):
    # Street-facing bays are divided separately from party walls.
    # Short uncovered setbacks keep the whole sidewalk continuous.
    reserveShop(pts)
    h=floors*step
    for i,(p,q) in enumerate(sides(pts)):
        if i not in front:
            if not fine:wall([p,q],0,h,color,1)
            continue
        if not fine:
            room(p,q,0,step,.21,.72,trim,0xc1b9a4,2.71)
            for j in range(1,floors):
                z=j*step
                room(p,q,z,z+step,1.13,.67,color,glass,3.15)
            strip([p,q],1.21,step-.46,step+.28,trim,10,True)
            if length(p,q)>5.5:ribs(p,q,step,h,5.64,trim,.35)
            if sign and i==front[0]:
                a,b=offset(lerp(p,q,.17),q,.58),offset(lerp(p,q,.83),q,.58)
                strip([a,b],.17,step+.73,min(h-.39,step*2.26),sign,10,True)
                strip([a,b],.21,step+.82,step+1.08,0xffeac6,7)
        else:
            count=max(1,round(length(p,q)/2.74))
            for j in range(count):
                x,y=lerp(p,q,(j+.5)/count)
                box(x,y,step-.66,.51,.49,.27,0xffecbc,7)
                box(*lerp(p,q,j/count),step*.39,.22,.22,step*.78,0xb9b2aa,10,True)
    if not fine:
        cap(pts,h,0x98958c)
        strip(pts,.24,h,h+.47,0xb8b4a8,1,False,True)

def nansanShops():
    part('NansanShops')
    # First row around the two alleys. Keep the footprint of the
    # existing corner buildings beside the last motor-vehicle junction.
    for i,row in enumerate([
        (108.5,15.1,129.6,24.62,4,0xb7a387,0x7d5745,0x954339),
        (108.6,26.1,138.3,36.28,6,0x968776,0xc8b498,0x488e9d),
        (108.6,37.9,122.7,50.64,3,0xbcb1a2,0x564c44,None),
        (106.2,53.71,116.6,64.87,5,0x8f928c,0xa49e85,0xa93d22),
        (106.2,66.34,115.4,78.22,7,0x968781,0x716655,0x426279),
        (106.6,79.87,115.62,96.55,8,0xc3bfaf,0x6c7378,None),
        (168.5,15.32,182.15,51.93,4,0x9c826c,0x665853,None),
        (183.71,16.04,205.85,49.78,6,0xa69e93,0x887963,0x7c4e44),
        (208.12,30.44,222.4,49.88,4,0xbdb2ab,0xa39385,None)]):
        a,b,c,d,n,plaster,trim,sign=row
        x,y=(a+c)/2,(b+d)/2
        nambaOutlet(rect(x,y,c-a,d-b),n,plaster,trim,[3,0] if i<6 else [2,1],sign=sign)
        rooftop(x,y,n*3.84,(c-a)*.48,(d-b)*.52,1.94+i%3*.58)
    # The broad crossing lies in front of the solid corner block. The
    # side lanes lead back to the narrow street east of the shop roofs.
    if not fine:
        solid([(104.36,100.64),(235.91,98),(236.46,104.12),(105.1,108.62)],
              .021,.123,0x847a70,1,0x94897b,True)
        for i in range(11):
            cap(rect(108.33+11.87*i,104.24-i*.291,.27,5.29),.136,0xafa79c)
        cap(rect(183.18,53.14,41.14,3.31),.13,0x8a8277,11)
    # North of the transverse street the alignment kinks to the east.
    for k,(a,b,c,d,n,wallColor,trim) in enumerate([
        (110.2,111.0,147.1,125.1,5,0xa39888,0x886957),
        (110.3,126.61,143.12,136.47,3,0xb29b87,0x92563b),
        (110.85,138.16,142.8,149.73,5,0xe1d6c3,0xcba37b),
        (111.3,153.82,137.91,174.64,6,0x838286,0xbeb1a1),
        (113.89,176.4,142.02,187.69,4,0xcab896,0x6a584e),
        (116.83,189.44,139.95,206.01,7,0xbfb9b0,0x585355),
        (153.4,111.2,180.2,146.3,5,0xb9aaa4,0x675b56),
        (181.83,110.68,207.5,151.88,8,0xb9b7b2,0x4f5f6a),
        (209.24,110,234.32,141.12,6,0xaa9784,0x8b8071),
        (153.6,157.8,168.4,180.66,4,0xbbbbb4,0x955643),
        (169.81,158.45,200.77,183.41,3,0x91806e,0x634937),
        (207.17,158.91,235.92,206.85,7,0xb4b9b4,0x917363),
        (149.64,185.93,172.22,208.14,5,0x8c837b,0xc6b396),
        (173.91,185.84,201.1,208.23,4,0xa38c7a,0x83715e)]):
        x,y=(a+c)/2,(b+d)/2
        ring=[(a,b),(c,b),(c,d),(a+min(.91,(d-b)*.055),d)]
        nambaOutlet(ring,n,wallColor,trim,[3,0] if k<6 else [2,1],
            sign=[0xa24831,0x8b9252,0xe5d09a,0x416277][k%4] if k%3 else None)
        rooftop(x,y,n*3.84,min(15,(c-a)*.6),min(9,(d-b)*.41),1.56+k%4*.39)
        if not fine and k in (0,3,5,7,11):
            box(x+.21,y+.08,n*3.84+3.64,.168,.15,4.12,0x756a5d,10)
            box(x+.21,y+.08,n*3.84+5.45,4.51,.81,.13,0x7e776d,10)

def arcadeWalk():
    part('NankaiArcade')
    # Covered street toward the east. A light-blue entrance fascia,
    # a perforated barrel roof and support posts outside the footway.
    lengthX=119.68
    y=217.21
    if not fine:
        cap(rect(117.87+lengthX*.5,y,lengthX+5,13.27),.134,0xb5a38b,11)
        for k in range(9):
            a=pi*k/9
            b=pi*(k+1)/9
            p=(y+4.67*cos(a),8.18+2.26*sin(a))
            q=(y+4.67*cos(b),8.18+2.26*sin(b))
            x,z=118.86,237.61
            f=[(x,*p),(x,*q),(z,*q),(z,*p)]
            face(f,0x94adb5 if k%3 else 0xdbddd2,14)
            face([(u,v,h-.12)for u,v,h in f[::-1]],0xa9afaf,14)
        for side in [1,-1]:
            box(178.22,y+4.67*side,7.53,119,.316,1.56,0xb0b7bf,1)
            for j in range(13):
                box(119.04+9.86*j,y+side*4.67,3.52,.38,.461,6.76,0xa39882,10,True)
        # The panel under the ribbed vault carries the arcade name.
        # The blue tiles and lettering are drawn by nankaiArcadeSign.
        box(118.69,y,9.23,.47,10.88,2.63,0x829eae,10)
        for side in [1,-1]:
            box(118.61,y+side*5.44,9.23,.64,.084,2.71,0x645d5b,1)
            box(118.61,y,9.23+side*1.32,.64,10.83,.077,0x725a44,1)
    else:
        for x in [120.31+6.78*i for i in range(18)]:
            for j in range(8):
                a,b=j*pi/8,(j+1)*pi/8
                beam((x,y+4.68*cos(a),8.2+2.28*sin(a)),(x,y+4.68*cos(b),8.2+2.28*sin(b)),.144,.128,0x686467)
        for j in range(12):
            box(123.91+9.86*j,y,8.46,2.28,.42,.138,0xffeac2,7)

def rakuzaLots():
    part('Rakuza')
    # The diagonal alley and elevated line constrain the rear of the
    # narrow western plots. Use their actual skewed shared boundaries.
    lots=[
        ([(-117,99.6),(-96.1,99.6),(-94.95,112.85),(-117,113.62)],6,0x90887e,0x50555a,[1,0]),
        ([(-119,115.6),(-94.52,114.84),(-92.85,134.11),(-118.4,134.92)],9,0xa39a89,0x6e675a,[1,3]),
        ([(-128.8,137.14),(-93.12,136.15),(-91.51,150.09),(-128.52,151.1)],5,0xc5b9ad,0x8a8173,[1,0]),
        ([(-129.6,152.72),(-91.61,151.91),(-89.81,170.76),(-129.45,170.99)],7,0x857e76,0x4b5659,[1,2]),
        ([(-124.17,174.12),(-89.18,173.44),(-84.31,192.86),(-125.64,189.11)],8,0xaaa8a2,0x746858,[1,2]),
        ([(-135.7,98.7),(-119.09,99.2),(-120.84,133.1),(-153.5,131.52)],4,0xb1997b,0x6b5043,[3,0]),
        ([(-155.72,134.14),(-132.9,135.9),(-134.19,164.43),(-172.38,164.34)],6,0x8b7464,0xc2a587,[3,0]),
        ([(-173.57,166.56),(-132.96,167.31),(-132.96,193.87),(-187.97,193.93)],9,0x736962,0x9f8472,[3,2]),
        ([(-196.4,206.09),(-162.5,207.18),(-165.02,248.13),(-218.66,243.03)],5,0x978981,0x837668,[0,3]),
        ([(-159.98,209.41),(-130.8,210.33),(-130.96,256.52),(-159.64,253.53)],7,0xb6a38e,0x826543,[0,2]),
        ([(-270.1,112.27),(-234.49,111.48),(-231.3,149.84),(-268.3,156.66)],5,0xbdac9b,0x505456,[0,1]),
        ([(-270.54,158.48),(-231.42,155.34),(-236.36,173.99),(-271.7,182.8)],11,0xd6cbb9,0x877264,[0,1])]
    for i,(ring,n,color,trim,front) in enumerate(lots):
        nambaOutlet(ring,n,color,trim,front,step=3.75,
                    sign=[0xac4c38,0x656f96,0xc5a15d,None][i%4])
        a,b=lerp(*ring[:2],.5),lerp(*ring[2:],.5)
        x,y=lerp(a,b,.5)
        rooftop(x,y,n*3.75,11.3,7.88,2.92,0x898982)
        if not fine and i in [1,3,5,9]:
            box(x,y+2.28,n*3.75+4.15,1.01,2.71,2.06,0x716961,8,True)
            box(x,y+2.28,n*3.75+5.36,1.38,2.99,.36,0xddd8cd,10)
    if not fine:
        # Between the shop line and the inside bend of Midosuji.
        walk=[(-94.13,97.13),(-91.94,116.88),(-89.12,148.16),
              (-86.74,175.34),(-82.58,194.88)]
        strip(walk,1.98,.028,.145,0xa29b91,11)
        for x,y in walk:
            box(x,y,4.21,.219,.219,8.19,0x414d56,10,True)
            box(x+.79,y,8.24,1.88,.4,.19,0x887b69,10)
            box(x+1.29,y,8.09,.856,.33,.152,0xffead4,7)
