"""Northern access to Parks and street furniture. Drawn from the north aerial."""
def tangent(s,l):
    # The straight on the north side of the existing R375 terminal arc.
    run=s-(9419.908+375*.75)
    return ((375+l)*cos(.75)-375-run*sin(.75),(375+l)*sin(.75)+run*cos(.75))

def car(x,y,z,direction,paint,short=False):
    """One parked car. Local +X points along a parking bay."""
    global P
    t=P;P=lambda a,b,h:t(x+direction*a,y+direction*b,z+h)
    d=3.46 if short else 4.19;w=1.58 if short else 1.78
    if not fine:
        box(0,0,.142,d-.22,w-.224,.29,0x424548,15,True)
        box(0,0,.53,d,w,.594,paint,10,True)
        # Tapered glasshouse and folded bonnet
        a=[(-d*.44,-w*.48),(d*.317,-w*.48),(d*.317,w*.48),(-d*.44,w*.48)]
        b=[(-d*.373,-w*.422),(d*.189,-w*.422),(d*.189,w*.422),(-d*.373,w*.422)]
        h=1.68 if short else 1.47
        cap(b,h,paint)
        for j in range(4):
            face([(*a[j-1],.828),(*a[j],.828),(*b[j],h),(*b[j-1],h)],0x60747e if j%2 else 0x50616b,14)
    else:
        for side in [-1,1]:
            for m in [-1,1]:
                box(m*(d*.5+.013),side*w*.32,.642,.043,.39,.168,0xeeedde if m>0 else 0xac4a33,15)
            box(-.39,side*w*.47,1.13,.091,.097,.66,0x353536,10)
    P=t

def accessDeck():
    part('Arrival')
    # Local origin: s9855, lat -38.5. Ends of the curved approach and
    # straight landing meet at the south joint, 10.18 m over the street.
    z=10.18
    if not fine:
        box(0,48,z-.489,20.5,96,.978,0xb4ae9b,1)
        cap([(-10.18,.012),(10.18,.012),(10.18,95.94),(-10.18,95.94)],z+.014,0x8c908e,15)
        for side in [-1,1]:
            # Return the outer walls into the mouth of the curved drive.
            # Leave a through opening between the two raised edges.
            box(side*6.97,.164,z+.53,6.14,.308,1.06,0xd4c9b9,1,True)
            box(side*6.97,.164,z+1.114,6.22,.35,.108,0xede7d9,10,True)
            joint=[(side*3.57,0),(side*3.74,2),(side*4.21,4.09)]
            strip(joint,.34,z+.018,z+1.08,0xe3cbac,1)
            strip(joint,.39,z+1.08,z+1.16,0xf5e4cf,10)
            strip([(side*3.11,.03),(side*3.23,2),(side*3.68,4.46),(side*4.35,6.56)],
                  .155,z+.022,z+.062,0xf2e7cf)
            box(side*10.07,48,z+.573,.34,96,1.146,0xc1c1b5,1,True)
            box(side*10.07,48,z+1.19,.417,96,.091,0xe2dece,10,True)
            # Kuramae-dori runs obliquely under the first two spans.
            # Stagger the supports on the two sides of its clear opening.
            start=[4,29.43] if side<0 else [1.43,21.8,33]
            for y in start+[48,63,78,94]:
                box(side*8.4,y,4.61,.89,1.27,9.25,0xaba795,1,True)
                box(side*8.41,y,8.65,2.29,2.17,1.14,0xcac3b4,1,True)
            for i in range(18):
                box(side*7.01,29+2.84*i,z+.03,5.02,.086,.03,0xe2dcbf,15,True)
            strip([(side*4.35,6.56),(side*4.35,91)],.145,z+.022,z+.046,0xe5dab3,15)
            # Pink and evergreen verge at the entrance turn
            strip([(side*8.67,2),(side*8.67,25.5)],2.05,z+.01,z+.54,0xb5ad98,1)
            for i in range(8):
                y=3.62+2.82*i
                solid(ellipse(8.67*side,y,.98,1.33,8),z+.54,z+.96,0x758843,9,
                      0xb56266 if i%3==0 else 0x608143,True)
                if i%2:foliage('Arrival',8.67*side,y,z+.96,1.64,1.06,'Bush')
        for x in [-7,7]:
            box(x,4,z+.57,5.98,.24,1.14,0xd7ccb4,1)
        for i in range(3):
            box(0,1.6+3.73*i,z+.046,.147,2.12,.046,0xf6f3e9,15,True)
        box(0,95.78,z+.54,20,.39,1.08,0xe9e1c9,1)
        # Covered payment island and the lift lobby
        for x in [-4.03,.13,4.03]:
            box(x,18.5,z+1.82,.22,.26,3.64,0xd2d1c3,10,True)
            box(x,17.4,z+.68,.63,.65,1.36,0x667c77,10,True)
        box(0,18.6,z+3.74,9.86,5.41,.26,0x87959b,5)
        box(0,18.6,z+3.93,6.28,5.32,.147,0xb9c7cd,14)
        box(6.49,86.7,z+1.85,7.04,11.59,3.7,0xcdbda0,1,True)
        box(6.49,86.7,z+3.91,7.37,11.9,.42,0xdadcd1,10)
        box(2.937,86.7,z+1.64,.12,8.92,3.16,0xc0dad7,6)
    else:
        for x in [-2.1,2.1]:
            for i in range(5):box(x,11.9+i*.57,z+.037,2.91,.28,.032,0xe4e0ce)
            box(x,17.1,z+1.04,3.27,.071,.138,0xde784d,15)
        for side in [-1,1]:
            for k in range(17):
                box(side*8.86,30.42+2.84*k,z+.103,.23,1.29,.128,0xb8b5ae,1,True)
    palette=[0xdae0dc,0x535c61,0xd0c9b0,0x557179,0xe6e8e1,0x546271,0xa04f41]
    for d in [-1,1]:
        for i in [0,2,3,4,6,7,10,12,13,16]:
            if (i+d)%5:
                car(d*6.93,30.42+2.84*i,z+.032,-d,palette[(i*3+2*d)%len(palette)],i%3==1)

def gardenCrown():
    # Leaf sprays face the sky as well as the walkway. Vertical crossed
    # fans alone vanish on the aerial map. Reuse the Koya oak mask.
    part('Crown')
    n=10 if not fine else 4
    for j in range(n):
        a=j*2.39996+(.96 if fine else 0)
        b=cos(a);c=sin(a)
        # The cut ends overlap near the centre. Leave a few longer tips
        # around the outside so adjacent crowns do not form a set of discs.
        w=randomizer.uniform(.555,.758) if not fine else .44
        r=randomizer.uniform(.88,1.27) if not fine else .9
        d=randomizer.uniform(-.32,.046)
        z=randomizer.uniform(.236,.476)
        h=randomizer.uniform(.78,1.13)
        if j%3==2:z,h=.77,.53
        if fine:z,h=.854,1.03
        side=.123*sin(j*6.997)
        face([(b*d+c*w,c*d-b*w,z),(b*d-c*w,c*d+b*w,z),
              (b*r-c*w*1.06,c*r+b*w*1.06,h+side),
              (b*r+c*w*1.06,c*r-b*w*1.06,h+side)],0xffffff)
