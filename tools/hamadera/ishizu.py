"""FY2021 Ishizugawa. Hamadera axes translated to the bridge midpoint.
Two working spans, and a separate, trackless temporary Warren truss.
"""
from math import hypot,cos,sin,pi

def bridge(begin,local,face,box,fine):
    local()
    # Closed polygonal extrusion (plates and rolled bolt heads).
    def plate(x,q,w,c):
        for a,b in zip(q,q[1:]+q[:1]):
            face([(x-w/2,*a),(x-w/2,*b),(x+w/2,*b),(x+w/2,*a)],c)
        for j in range(1,len(q)-1):
            face([(x+w/2,*q[i]) for i in [0,j,j+1]],c)
            face([(x-w/2,*q[i]) for i in [0,j+1,j]],c)
    def bolt(x,y,z,c):
        plate(x,[(y+.026*cos(i*pi/3),z+.026*sin(i*pi/3)) for i in range(6)],.024,c)
    def bar(x,y,z,u,v,w,d,c):
        m=hypot(u-y,v-z)
        a,b=(v-z)/m*d/2,(y-u)/m*d/2
        plate(x,[(y+a,z+b),(u+a,v+b),(u-a,v-b),(y-a,z-b)],w,c)
    rust,edge,deep=0x97493b,0xbe664f,0x622f2a
    begin('Girders')
    for x in [-4.36,0,4.36]:
        w=.38 if x else .15
        for y in [-22.5,22.5]:
            if not fine:
                # The base plate rests on the existing deck at z=.02.
                box(x,y,.10,w,44.84,.16,deep)
                box(x,y,.90,.09,44.84,1.44,rust,10)
                box(x,y,1.66,w,44.84,.08,edge)
                for i in range(16):
                    s=y-22.25+i*44.5/15
                    for side in [-1,1]:
                        d=w/2-.055
                        box(x+side*(.045+d/2),s,.90,d,.063,1.44,edge)
            else:
                for side in [-1,1]:
                    for i in [-1,0,1]:
                        s=y+14.83*i+1.48
                        box(x+side*.056,s,.91,.022,.50,1.39,rust)
                        for u in [-.16,.16]:
                            for h in [.32,.59,.86,1.13,1.4]:
                                bolt(x+side*.079,s+u,h,edge)
    steel,pale,shadow=0x478899,0x8dbdc2,0x315964
    west,east=-11.55,-6.35
    mid=(west+east)/2
    if not fine:
        begin('Bearings')
        for end in [-44.25,44.25]:
            if end<0:
                box(mid,end,-5.675,5.92,1.2,8.85,0xa69e91,1)
            else:
                # The north bank has a road parallel to the track below the
                # western truss. Keep a haunched crosshead above its envelope.
                box(-7.08,end,-6.35,1.62,1.20,7.50,0xa69e91,1)
                q=[(-12.01,-1.25),(-12.01,-1.56),(-7.89,-2.60),
                   (-6.27,-2.60),(-5.89,-1.55),(-5.89,-1.25)]
                for a,b in zip(q,q[1:]+q[:1]):
                    face([(a[0],end-.67,a[1]),(a[0],end+.67,a[1]),
                          (b[0],end+.67,b[1]),(b[0],end-.67,b[1])],0xacaa9e)
                for k in range(1,len(q)-1):
                    for side in [-1,1]:
                        order=[0,k,k+1] if side<0 else [0,k+1,k]
                        face([(q[j][0],end+.67*side,q[j][1]) for j in order],0xbcb6a8,1)
            box(mid,end,-1.04,6.12,1.85,.42,0xc7bdae,1)
            for x in [west,east]:
                box(x,end,-.805,.73,.94,.05,0x525e63)
                box(x,end,-.72,.57,.84,.12,0x37434a)
        begin('Deck')
        box(mid,0,-.34,5.50,90,.64,0x4b6569,10)
        box(mid,0,.01,4.72,90,.06,0x888778,1)
    begin('Truss')
    for x in [west,east]:
        if not fine:
            for h,span,d in [(.294,90,.628),(8.65,80,.46)]:
                for k in [-1,1]:
                    box(x+k*.176,0,h,.045,span,d-.092,steel,10)
                    box(x,0,h+k*(d/2-.023),.492,span,.046,pale if k>0 else shadow)
        for i in range(9):
            s=-40+10*i
            if not fine:
                for direction in [-1,1]:
                    # Offset the ends from the chord centres. Joined by gussets.
                    y=s+direction*5
                    for dx in [-.1725,.1725]:
                        bar(x+dx,s+direction*.18,8.34,y-direction*.23,.68,.044,.31,steel)
                    bar(x,s+direction*.18,8.34,y-direction*.23,.68,.301,.10,shadow)
            for side in [-1,1]:
                u=x+side*.213
                if not fine:
                    plate(u,[(s-.94,7.83),(s+.94,7.83),(s+.53,8.42),(s-.53,8.42)],.037,pale)
                else:
                    for y in [-.46,-.19,.19,.46]:
                        for h in [7.96,8.24]:bolt(u+side*.031,s+y,h,shadow)
        for s in range(-45,46,10):
            a,b=max(-45,s-.55),min(45,s+.55)
            for side in [-1,1]:
                u=x+side*.213
                if not fine:plate(u,[(a,.608),(b,.608),(b,1.025),(a,1.025)],.037,steel)
                else:
                    for y in [-.35,-.11,.11,.35]:
                        if -45<s+y<45:bolt(u+side*.031,s+y,.8,pale)
    if not fine:
        begin('Lacing')
        for i in range(9):
            s=i*10-40
            box(mid,s,8.65,4.803,.26,.30,pale)
            if i==8:continue
            for sign in [-1,1]:
                # Paired diagonals use separate levels at the crossover.
                local(mid,6118+s+5,-sign*.46365)
                box(0,0,8.65+sign*.061,.14,10.96,.106,shadow)
                local()
