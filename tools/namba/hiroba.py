"""The pedestrian forecourt of the Nankai building and the SkyO side.

The GSI photo predates pedestrianisation. Paving and edge objects follow
the newer Nankai north-side photo, not the obsolete central taxi loop.
"""

def northFront():
    # Set-back two-storey pale blue crown with vertical bronze caps.
    # This is still part of the Nankai object, measured from s=10000.
    if not fine:
        ring=rect(25.47,174.47,78.34,17.2)
        for i,(p,q) in enumerate(sides(ring)):
            if i==0:continue
            wall([p,q],33.13,35.22,0x969c92,1)
            for k in range(2):
                z=35.22+4.47*k
                bands(p,q,z,z+4.43,0xbde8e2,14,round(length(p,q)/2.36))
                beam((*p,z+.06),(*q,z+.06),.21,.22,0x566261)
            ribs(p,q,34.98,44.61,2.65,0x576462,.14)
        cap(ring,44.16,0x799896,5)
        strip(ring,.41,44.1,44.59,0x718e8e,10,True,True)
        box(25.14,176.31,44.91,58.96,1.48,.83,0x556b38,9,True)
        for k in range(5):box(-2+12.91*k,176.11,45.42,10.44,1.71,1.1,0x687a43,9)
        # Porch under the north arcade. Ceiling lights stay within the
        # footprint. Stone niches hold the clock and station sign.
        for x in [-6.1,49.72]:
            box(x,189.14,19.55,6.63,.72,16.47,0x496258,10)
            for side in [-1,1]:
                box(x+side*3.53,189.56,20.32,.55,.84,18.38,0xb2a58d,1)
            box(x,189.46,32.06,7.09,1.51,5.62,0xd5c8ad,1)
            box(x,189.47,34.96,7.69,1.78,.48,0xc6b799,10)
            if x>0:
                # The department-store display is not a second clock.
                # Two cloth panels suggest a changing exhibition. Do not
                # reproduce a particular ad or a seasonal date.
                box(x,189.59,19.55,6.47,.17,16.47,0xd9d4b9,1)
                for j,c in enumerate([0x6e98ab,0xebe4d8]):
                    u=x+(-1 if j==0 else 1)*1.43
                    box(u,189.71,18.77,2.66,.09,11.92,c,10)
                    for k in range(5):
                        box(u,189.794,21.51-k*1.47,.763,.11,1.19,
                            0xe6e8e0 if not j else 0xa5352a,15)
                box(x,189.69,12.49,5.59,.118,1.12,0x707d95,10)
                box(x,189.64,26.74,6.23,.74,3.35,0xdfd6c3,1)
                continue
            # Stone voussoirs follow the clock opening.
            for j in range(15):
                a,b=j*pi/15,(j+1)*pi/15
                p=(x+cos(a)*2.77,189.8,34.96+sin(a)*2.68)
                q=(x+cos(b)*2.77,189.8,34.96+sin(b)*2.68)
                beam(p,q,.87,1.48,0xcbbca0,1)
                face([(x,190,34.96),(x+cos(a)*2.71,190,34.96+sin(a)*2.61),
                    (x+cos(b)*2.71,190,34.96+sin(b)*2.61)][::-1],0xb5a98d,1)
        for x in range(-9,66,5):
            box(x,189.18,6.21,3.57,.21,.105,0xffe2ac,7)
        for x in [-13.16,-5,14,31,47,64]:
            box(x,188.62,2.91,.79,.87,5.84,0x706e65,1,True)

def plazaSeat(x,y,angle):
    def bench():
        if not fine:
            for a in (-1.28,1.28):box(a,0,.394,.22,.661,.437,0x645f52,10,True)
            box(0,0,.655,3.31,.707,.13,0xaa8558,2)
        else:
            for k in range(4):box(0,-.227+k*.151,.746,3.41,.114,.057,0xb89978,2)
    rotateSite(x,y,angle,bench)

def hiroba():
    part('Hiroba')
    # North edge in local metres from s=10208.
    if not fine:
        ground=[(-40,-36.1),(-30.57,-36.1),(-25.8,-24.4),(-13.45,-19.86),
                (67.11,-19.86),(79.8,-25),(84,-36),(94,-36),(94,13),
                (71,25.9),(-38,28.4)]
        solid(ground,.024,.166,0x857d74,11,0xb4aa9e,True)
        cap([(-34.5,-10.5),(92.6,-13),(92.6,15.87),(-34.5,16.4)],.179,0xc3b69e,11)
        for k in range(13):
            x=-30.6+10.08*k
            cap(rect(x,1.5,.319,28.22),.196,0xaaa497,11)
        for y in [-7.71,-.81,6.28,13.34]:
            cap(rect(27.4,y,121.2,.25),.203,0xafa68f,11)
        strip([(-35.18,-13.63),(49.4,-15.56),(77.25,-16.2),(89.5,-24.63),(89.86,-35.21)],.321,.175,.222,0xceaa56,4)
        strip([(-32.8,20.96),(51.67,19.13),(75.85,19.22)],.311,.186,.223,0xb89b56,4)
        # Small groves to the west, lamps in two rows and inset gratings.
        for x,y in [(-27.1,9.2),(-21.3,13.8),(-14.3,9.9),(-8.3,14.8),(-6.7,7.1),
                    (-26.54,-4.4),(73.41,9.6),(79.14,11.7)]:
            cap(rect(x,y,3.71,3.71),.223,0x665e51,9)
            foliage('Hiroba',x,y,.223,6.53+1.28*sin(x),2.87)
        for i in range(7):
            x=-30+i*17.7
            for y in [-9.6,17.76]:
                box(x,y,4.82,.164,.17,9.33,0x5f6562,10,True)
                box(x,y,.551,.38,.39,.766,0x494d4c,10,True)
                for d in [-1,1]:
                    box(x+d*.49,y,9.51,1.128,.191,.174,0x555953,10)
                    box(x+d*.915,y,9.4,.52,.37,.108,0xffefce,7)
        for i in range(13):
            x=-32.42+i*8.74
            box(x,24.28,.75,.377,.383,1.17,0x737876,10,True)
            box(x,24.28,1.11,.39,.39,.098,0xccccbb,10)
    for x,y in [(-23,3),(-17,3),(-11,3),(5.1,13.8),(24.5,13.8),(43,13.8),(64,13.8)]:
        plazaSeat(x,y,.014)
