"""Track hall of the terminal, local z measured from the deck (platform 1.51).

The vents and pavement are fitted to separate roof bays. The visible soffit
is continuous below the car park. The high translucent strips toward the
concourse have their own upper and lower surfaces. Only the underside shows
the crossed rods in photo 1. Local +Y points toward the buffers.
"""

def soffit():
    part('Soffit')
    # A twelve by twenty metre bay between two longitudinal girders.
    if not fine:
        for k in range(5):
            color=[0x867d71,0x7d766a,0x837b70,0x898071,0x7c776f][k]
            cap(rect(0,-8+k*4,12,4),9.5,color,10,True)
        for y in [-8,-4,0,4,8]:
            box(0,y,9.381,11.83,.114,.238,0x9b968b,10)
            box(0,y,9.251,11.82,.176,.035,0xb7ad9c,10)
        for x in [-3.74,0,3.74]:
            box(x,0,9.253,.169,19.62,.101,0x978e7c,10)
        for k in [-1,1]:
            beam((-5.51,k*9.53,9.124),(5.51,-k*9.53,9.124),.052,.059,0xb9b4a5)
            box(k*4.21,0,8.969,.164,19.51,.196,0xb6ab98,10)
            box(k*4.21,0,8.843,.204,19.49,.061,0xe7dcbf,10)
    else:
        for x in [-3.94,-3.73,3.73,3.94]:
            box(x,0,9.244,.04,19.65,.047,0x706459,10)
        for k in [-1,1]:
            for y in [-8.3,-5.6,-2.6,0,3.1,5.9,8]:
                box(k*4.2,y,9.232,.204,.094,.493,0x948d7a,10)

def vault():
    part('Vault')
    if not fine:
        for d in [-1,1]:
            pts=[(d*6,9.68),(d*3.4,10.28),(d*1.96,11.18),(0,11.43)]
            for j,((x,h),(u,z)) in enumerate(zip(pts,pts[1:])):
                outer=[(x,-9.99,h),(u,-9.99,z),(u,9.99,z),(x,9.99,h)]
                outer=outer[::-1] if d==1 else outer
                # Smoky daylight strips flank the opaque cream crown.
                face(outer,0x91a6ac if j==1 else 0xdacdb4,14 if j==1 else 5)
                face([(a,b,c-.176) for a,b,c in outer[::-1]],0xdacdba if j!=1 else 0xedebd7,7 if j==1 else 10)
                for side in [-1,1]:
                    y=9.931*side
                    gap=[(x,y,9.5),(u,y,9.5),(u,y,z-.1),(x,y,h-.1)]
                    face(gap if side*d>0 else gap[::-1],0x847e70,10)
                for y in [-9.698,0,9.698]:
                    beam((x,y,h-.209),(u,y,z-.209),.15,.154,0xa89f8c,10)
            box(d*3.46,0,10.32,.133,19.96,.167,0x8f8b7c,10,True)
            for y in [-6.6,-3.3,0,3.3,6.6]:
                beam((d*3.4,y,10.287),(d*1.96,y,11.196),.071,.072,0xb5ad9e)
        box(0,0,11.445,.29,19.92,.081,0x9a958c,10,True)
    else:
        for d in [-1,1]:
            for x,z in [(2.68,10.762),(1.85,11.218),(4.14,10.119)]:
                box(d*x,0,z,.082,19.89,.132,0x9b9586,10,True)

def roofLot():
    part('RoofLot')
    # Cover from s=9760..9940 and L=-26..74; local origin s=9850, L=24.
    z=9.965
    if not fine:
        cap(rect(0,0,100,180),z,0x626b68,10)
        for d in [-1,1]:
            box(d*49.84,0,9.774,.31,180,.56,0xb4b5a7,1)
            box(d*49.78,0,z+.448,.338,179.35,.896,0xd1c6b2,1,True)
            box(d*49.78,0,z+.971,.391,179.35,.15,0x8c938f,10,True)
            box(0,d*89.82,9.78,99.45,.36,.56,0xb4b5a7,1,True)
            box(0,d*89.72,z+.495,99.49,.41,.99,0xb1b5a9,1,True)
        # Two banks around the transverse drive. Retain an access lane
        # on the west and the plant room to the south east.
        for x in [-38.2,38.2]:
            cap(rect(x,.42,.18,159),z+.018,0xdab35e)
            for y in [-69,-26,18,59]:
                cap(rect(x+3.37,y,.15,9.47),z+.019,0xd9d7bb)
        for y in [-84.3,-3.4,68.8]:
            cap(rect(0,y,79.4,.171),z+.019,0xe5e2c5)
        for x in [-46.61,46.61]:
            for y in [-78,-58,-33,-12,8,28,47,67,84]:
                box(x,y,z+2.35,.112,.112,4.7,0x7c807c,10,True)
                box(x,y,z+4.8,.68,.304,.22,0xeee8ce,7)
        for x,y,w,d in [(-30,79,21,13),(1,80,22.3,13.4),(31.1,79,17.36,14.9),
                        (-43.2,4.1,7.3,8.5),(-44.2,31.9,5.3,38),
                        (45.2,-73.51,6.8,17.32)]:
            box(x,y,z+1.77,w,d,3.54,0xb0ae9c,1,True)
            box(x,y,z+3.72,w+.51,d+.51,.362,0xb4b1a4,5)
            box(x,y-d*.5-.121,z+1.54,w*.74,.255,2.68,0x586464,6,True)
        # Roof expansion strips over the end hall.
        for i in range(5):
            y=-82+i*15.16
            for d in [-1,1]:
                box(34.83*d,y,z+.337,.27,14.98,.683,0x888a81,10,True)
        for x in [-32.7,-16.3,0,16.3,32.7]:
            for y in [-46.3,30.13]:
                box(x,y,z+2.094,.172,.161,4.18,0x9e9e90,10,True)
                box(x,y,z+4.13,.437,1.07,.14,0xf4eed1,7)
    else:
        for d in [-1,1]:
            for k in range(36):
                box(d*49.84,-88+k*4.989,z+.736,.46,.209,1.465,0xb7b5ab,10,True)
        for y in [-6.3,68.31]:
            for x in [-26,24]:
                for k in range(9):cap(rect(x+k*.6,y,.307,3.71),z+.036,0xded9c6)
        for i in range(15):
            x=-36.61+i*5.07
            box(x,-89.54,9.224,.141,.783,1.517,0xbcb5a6,10)
        for x in [-38,-6,26]:
            for j in range(4):box(x+j*3.5,81.725,z+4.376,2.47,2.04,.94,0x7d8582,8,True)

def carRow():
    # Reuse two paired rows. Narrow tails read as single cars in Low.
    part('Motor')
    parking(1,11,0,22)
    part('MotorB')
    parking(1,11,0,632)

def hall():
    soffit()
    vault()
    roofLot()
    carRow()
