"""Reusable garden trees. Separate trunk and irregular crowns, with near-only branch tips."""
from math import cos, sin, pi
from random import Random

def grove(begin,local,face,shrub,fine,variants=(0,1)):
    for v in variants:
        # Author variants apart for the occlusion bake. The runtime recentres each trunk.
        local(6*v)
        begin('Tree'+str(v))
        rng=Random(111+v)
        def branch(start,end,r0,r1):
            circles=[]
            for (x,y,z),r in ((start,r0),(end,r1)):
                circles.append([(x+cos(a*pi/3)*r,y+sin(a*pi/3)*r,z) for a in range(6)])
            lo,hi=circles
            for j in range(6):
                k=(j+1)%6
                face([lo[j],lo[k],hi[k],hi[j]],(0x6c5943,0x796448,0x624d38)[j%3],9)
        if not fine:
            branch((0,0,-.045),(.03,-.03,.53),.094,.059)
            branch((.03,-.03,.53),(-.07,.04,1.28),.061,.035)
            branch((-.07,.04,1.28),(.06,.02,1.64),.036,.017)
            for i in range(5):
                a=i*pi*.4;dx,dy=cos(a),sin(a)
                branch((.20*dx,.20*dy,-.024),(0,0,.21),.036,.027)
        for i in range(10):
            a=i*2.4+.39*v;r=(.445-i*.034)*(.73 if v else 1)
            x,y=cos(a)*r,sin(a)*r
            z=.95+.097*i+v*.018*i
            size=.292+.065*sin(a+.44)
            if not fine:
                branch((.022,-.022,.54+.075*i),(x,y,z),.032-.001*i,.016)
                shrub(x,y,z,size,rng)
            if fine:
                shrub(x+cos(a+.74)*size*.78,y+sin(a+.74)*size*.78,z+.035,size*.56,rng)
                for j in range(18):
                    b=a+j*2.4
                    dx,dy=cos(b),sin(b)
                    px,py=x+dx*size*.87,y+dy*size*.87
                    h=z+size*rng.uniform(-.45,.46)
                    left=(px-.047*dy,py+.047*dx,h)
                    right=(px+.047*dy,py-.047*dx,h)
                    tip=(px+.103*dx,py+.103*dy,h+.059)
                    fold=(px,py,h+.046)
                    face([left,fold,tip],0x788b49,13)
                    face([right,tip,fold],0x899e52,13)
                    face([right,left,tip],0x536432,13)
