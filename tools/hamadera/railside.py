"""Repeating railway sections. Blender Y runs along the railway.
Staggered starts leave no coincident end caps between consecutive bays.
"""
def railside(begin,local,face,box,fine):
    def strip(a,b,col,slot=15,v=-5,w=5):
        x,z=a;u,h=b
        face([(x,v,z),(x,w,z),(u,w,h),(u,v,h)],col,slot)
    local(306);begin('RailRoof')
    if not fine:
        # 6.2 m overall. Ridge fold, rolled drip edge, return, pale soffit.
        outline=[(-3.1,-.20),(-3.1,.02),(-3.04,.075),(0,.295),(3.04,.075),(3.1,.02),(3.1,-.20),(3,-.2),(3,-.135),(0,.063),(-3,-.135),(-3,-.2),(-3.1,-.20)]
        colours=[0x59686e,0xa3aba6,0xb7b5a5,0xadb2af,0xb3b9af,0x66737b,0x575d5c,0x474844,0xc5bdad,0xc5bdad,0x474844,0x595b5a]
        for i,(a,b) in enumerate(zip(outline,outline[1:])):
            strip(b,a,colours[i],5 if i in (2,3,8,9) else 10)
        # Continuous stringers and lighting channels. Crossbeams remain
        # attached to their existing columns in the station generator.
        for side in (-1,1):
            box(side*2.986,0,-.259,.19,9.994,.17,0x53626c,10)
            box(side*1.88,0,-.12,.15,9.994,.104,0x8e918b,10)
            box(side*1.88,1.65,-.202,.188,2.58,.06,0xebeadd,14)
        box(0,0,-.044,.18,9.994,.18,0x888b85,10)
    else:
        for y in (-3.9,-1.9,.1,2.1,4.1):
            for sign in (-1,1):
                line=[(0,.015),(sign*2.95,-.182),(sign*2.95,-.123),(0,.077)]
                for a,b in zip(line,line[1:]+line[:1]):
                    strip(a,b,0x858682,10,y-.03,y+.03)
        for sign in (-1,1):
            box(sign*3.091,0,-.188,.014,9.994,.044,0xb6b9ae,10)
            for j in range(6):
                box(sign*3.081,j*1.64-4.1,-.285,.035,.073,.103,0x6a7074,10)
    # Platform return: outer x=0. Top and white strip stay on the boarding mesh.
    local(318);begin('RailEdge')
    if not fine:
        points=[(-.13,0),(-.13,.19),(-.18,.29),(-.18,1.12),(-.10,1.18),(-.10,1.26),(-.025,1.26),(0,1.285),(0,1.465),(-.032,1.51)]
        colours=[0x6b655e,0x827f77,0x74736e,0x53524b,0x42423e,0x494944,0x887f70,0xd2cabc,0xe2ded4]
        for i,(a,b) in enumerate(zip(points,points[1:])):
            strip(a,b,colours[i],3 if i==2 else 11)
        for y in [-3.75,-1.25,1.25,3.75]:
            box(-.114,y,.686,.152,.23,.978,0x9b9a8c,3)
    else:
        for y in range(-4,5):
            box(-.0005,y,1.375,.002,.021,.179,0x756f65)
        for z in (.84,.948):
            box(-.116,0,z,.028,9.996,.04,0x474846)
    # Viaduct parapet keeps the old track-side envelope and a narrow
    # weather-darkened joint below a chamfered coping. X=0 is the outer edge.
    local(324);begin('RailWall')
    if not fine:
        path=[(-.25,.02),(-.25,.154),(-.211,.21),(-.211,.954),(-.195,.984),(-.239,1.006),(-.239,1.12),(-.205,1.15),(-.028,1.15),(0,1.12),(0,.02)]
        colours=[0x686964,0x918e83,0xb0aaa0,0x5f605d,0x63655d,0xacaaa1,0xc3c0b3,0xccc8bb,0xbbbaae,0x99978d]
        for i,(a,b) in enumerate(zip(path,path[1:])):
            strip(b,a,colours[i],0 if i in (2,9) else 11)
        for y in (-2.5,2.5):
            box(-.218,y,.59,.024,.046,.786,0x79786f,10)
    else:
        for y in (-4,-1.5,1.5,4):
            for z in (.36,.81):
                box(-.216,y,z,.013,.054,.054,0x7b7770)
        box(-.2495,-1.1,.104,.002,.61,.08,0x4b4d49)
    # Apartment roof: a mitred flashing, drained terrace and a shadow line
    # over the existing slab. Keep the tank and stair penthouse clear.
    local(336);begin('RailCoping')
    def ring(inset,z):
        a=5-inset
        return [(-a,-a,z),(a,-a,z),(a,a,z),(-a,a,z)]
    def band(p,q,tone,slot):
        a,b=ring(*p),ring(*q)
        for i in range(4):
            j=(i+1)%4
            face([a[i],a[j],b[j],b[i]],tone,slot)
    if not fine:
        lip=[(.04,0),(.04,.255),(.002,.266),(.002,.315),(.036,.33),(.206,.33),(.23,.30),(.23,.262),(.188,.253),(.188,.03),(.39,.03)]
        for a,b,c in zip(lip,lip[1:],[0x92918a,0x4e514f,0x757d7d,0xc2c2bd,0xebe9df,0xacb1a9,0x80817e,0x5e6262,0x878682,0x666b6b]):
            band(a,b,c,10 if a[1]>.25 else 3)
        face(ring(.39,.03),0x98988d,0)
    else:
        for sign in (-1,1):
            for j in (-3,-1,1,3):
                box(sign*4.88,j,.337,.215,.026,.014,0x7b807e,10)
                box(j,sign*4.88,.337,.026,.215,.014,0x7b807e,10)
