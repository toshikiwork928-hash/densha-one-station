"""Infill for mapped narrow lots. Local 10 x 14 rectangle, front +Y.

A shop-house, deep galleries with a stair spine, a dark tiled apartment
block, and a curtain wall. Roof equipment is kept within the same lot.
"""
def machiya():
    part('Row')
    x,y=4.59,6.46
    ring=rect(0,-.22,2*x,12.31)
    wallpaint=0xd8ccaf
    roof=9.39
    if not fine:
        for i,(p,q) in enumerate(sides(ring)):
            if i==2:
                wall([p,q],0,3.32,0xa9a08d,3)
                box(.49,5.971,1.58,5.2,.091,2.83,0xc3b8a6,8,True)
                box(-3.1,5.978,1.411,1.46,.08,2.65,0x8a9891,6,True)
            else:wall([p,q],0,3.32,0xb8af9e,1)
            for j in range(2):
                z=3.32+3.035*j
                if i%2:
                    a,b=lerp(p,q,.21),lerp(p,q,.477)
                    wall([p,a],z,z+3.035,wallpaint,0)
                    room(a,b,z,z+3.035,1.08,.68,wallpaint)
                    wall([b,q],z,z+3.035,wallpaint,0)
                else:room(p,q,z,z+3.035,.81,.46,wallpaint,0x94a19f,2.4)
        cap(ring,roof,0x98958a,10)
        strip(ring,.132,roof,roof+.42,0xc9c0b4,0,loop=True)
        # Shop awning and inset upper veranda, arched sheet over the back stair.
        face([(-4.43,6.981,2.71),(4.43,6.981,2.71),(4.43,5.92,3.21),(-4.43,5.92,3.21)],0x527b75,5)
        box(0,6.91,2.63,8.86,.111,.2,0x395961,10)
        box(-.57,6.428,6.359,6.38,1.065,.167,0xd5c7a8,10)
        box(-.57,6.905,6.91,6.38,.095,.952,0x808f89,14)
        box(2.26,-4.51,10.14,3.14,2.48,1.5,0xb2ac9e,1,True)
    else:
        for x in [-3.72,-2.17,-.62,.98,2.58]:
            box(x,6.88,6.95,.063,.096,1.17,0x585e63,10)
        box(-.57,6.893,7.511,6.48,.123,.063,0xbcbab3)
        for j in [-1,1]:
            box(j*4.42,6.012,5.973,.141,.128,6.86,0x8f877a)
            box(j*4.42,-3.74,9.897,.09,.1,.98,0x62605c)
        box(3.73,6.03,4.3,.87,.49,2.83,0x985147,1)

def galleries(tall=False):
    count=10 if tall else 5
    part('BrickFlats' if tall else 'Gallery')
    pitch=3.065
    base=3.39
    h=base+pitch*(count-1)
    panel=0x8f7362 if tall else 0xc5bda9
    paint=0xd0cbbf if tall else 0x948c7e
    glass=0x92abb5 if tall else 0xb0bbc1
    ring=rect(0,-.33,9.36,11.7)
    if not fine:
        for j,(p,q) in enumerate(sides(ring)):
            if j==2:room(p,q,.11,base,.32,.62,0x94806a,0xa0aaa9,2.53)
            else:wall([p,q],.11,base,0x9d9484,3)
        box(0,0,.055,9.72,13.72,.11,0xaaa99c,3,True)
        box(-1.85,6.12,2.848,4.95,1.28,.216,0xdcd1b9,10)
        for x in [-4.19,.37]:box(x,6.55,1.466,.172,.21,2.725,0x857866,10,True)
        cap(ring,h,0x888c8d,10)
        strip(ring,.172,h,h+.62,paint,0,loop=True)
        box(2.87,-3.82,h+1.16,2.79,3.41,2.32,0xaaaaa2,1,True)
    for j in range(count-1):
        z=base+pitch*j
        if not fine:
            for k,(p,q) in enumerate(sides(ring)):
                if k%2:
                    u,v=lerp(p,q,.06),lerp(p,q,.26)
                    wall([p,u],z,z+pitch,panel,2)
                    room(u,v,z,z+pitch,.96,.58,panel,glass)
                    wall([v,q],z,z+pitch,panel,2 if tall else 1)
                else:
                    room(p,q,z,z+pitch,.29 if k==2 else 1.09,.46,panel,glass,2.52)
            # Slab, receding jamb, glazed rail and a projecting end screen.
            box(0,6.18,z,9.52,1.39,.224,paint,10)
            box(-4.48,6.14,z+pitch*.52,.361,1.26,pitch-.18,panel,2)
            box(.2,6.779,z+.589,8.94,.123,.957,glass if tall else 0xc0b7aa,14 if tall else 0)
            box(.2,6.786,z+1.115,9.064,.139,.093,0x606864,10)
            if tall:
                box(-.54,6.319,z+pitch*.5,.211,1.251,pitch-.22,0xc7bdad,1)
            # The opposite gallery is shallower and has an external stair.
            box(.48,-6.555,z,8.48,.881,.138,0x868782,10)
            box(.49,-6.891,z+.499,8.38,.109,.866,paint,1)
        else:
            for k in [-3.14,-1.7,.86,2.31,3.72]:
                box(k,6.878,z+.638,.049,.075,1.07,0x606361)
            box(4.27,5.714,z+.456,.65,.374,.61,0xaba694,8)
            beam((-3.69,-6.58,z+.063),(.257,-6.58,z+pitch+.063),.58,.112,0x999993)
            beam((-3.69,-6.869,z+.893),(.257,-6.869,z+pitch+.893),.044,.052,0xe3ddcf)
    if not fine:
        box(0,6.11,h,9.63,1.242,.201,0xcac9bc,10)
        box(-4.196,-6.589,h*.5,.275,.78,h,0x655e57,1,True)
        for k in [-4.73,4.73]:
            box(k,.77,h*.5,.142,2.9,h,paint,2,True)
    rooftop(-1.57,1.87,h,3.89,3.17,.845)

def officeBlock():
    part('Rental')
    h=25.81
    # Two chamfers to carry the window band around a corner.
    pts=[(-4.62,-6.67),(4.62,-6.67),(4.62,4.65),(4.09,5.997),(2.97,6.58),(-4.62,6.58)]
    if not fine:
        for i,(p,q) in enumerate(sides(pts)):
            room(p,q,0,3.9,.19,.65,0x7c7670,0xb5bbc3,2.89)
            for j in range(7):
                z=3.9+j*3.13
                if i==1 or i==0:
                    room(p,q,z,z+3.13,1.17,.42,0xb3a793,0xa6b5bb,4.76)
                else:room(p,q,z,z+3.13,.59,.22,0xb8c0bb,0x839fa8,1.79)
        cap(pts,h,0x9c9e98,10)
        strip(pts,.18,h,h+.8,0xb5b8b5,1,loop=True)
        box(-2.43,-3.24,h+1.27,2.91,4.38,2.54,0x979a96,1,True)
        for j in range(8):
            z=3.9+j*3.13
            strip(pts[2:],.354,z-.114,z+.098,0x9fa5a3,10,True)
    else:
        for x in [-4.51,-2.65,-.74,1.12,2.951]:
            box(x,6.677,h/2,.08,.111,h,0x959995)
        for x in [.14,1.69,3.24]:
            box(x,-5.56,h+.41,1.32,1.74,.813,0xaab2b4,8,True)
    rooftop(1.74,.94,h,3.94,4.06,1.33)

def blockKit():
    machiya()
    galleries()
    galleries(True)
    officeBlock()
