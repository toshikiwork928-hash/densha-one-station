"""Ishizu. Profile elevations in m above dry datum. No additional road, rail or bridge."""
import json, random
from pathlib import Path
from math import sin,cos,pi

def shore(begin,local,face,box,shrub,fine):
    local()
    edges=json.loads(Path(__file__).with_name('shore.json').read_text())
    for side,line in zip((-1,1),edges):
        rng=random.Random(7216+side)
        begin('South' if side<0 else 'North')
        # The western return runs along the river, then parallel to the
        # bridge support. Tighten the wall in the pinch between the two.
        def offset(x,y):
            if side>0 or x<=-18 or x>=-10:return (0,side)
            if y< -35:return (.16+.32*max(0,min(1,(-y-46)/9)),0)
            t=max(0,min(1,(-x-10)/4.652))
            return (.16*t,t-1)
        for j,((x,y),(u,v)) in enumerate(zip(line,line[1:])):
            # Keep the stone apron buried at both ends, including the opposite route grid.
            def point(t,b,h):
                dx,dy=offset(x,y);du,dv=offset(u,v)
                q=x+(u-x)*t
                # Bury the last few courses in the existing western slope.
                fade=max(0,min(1,(-q-56)/10)) if side<0 else 0
                return (q+b*(dx+(du-dx)*t),y+(v-y)*t+b*(dy+(dv-dy)*t),h-9-1.52*fade**2)
            def strip(a,b,c,d,tone,i=15,l=0,r=1):
                q=[point(l,a,b),point(r,a,b),point(r,c,d),point(l,c,d)]
                face(q if side>0 else [q[1],q[0],q[3],q[2]],tone,i)
            if not fine:
                strip(-1.6,-4.55,-.62,-3.25,0x38453a,9)
                strip(-.62,-3.25,.18,-2.67,0x636a58,3)
                strip(.18,-2.67,3.60,-.215,rng.choice((0xaca899,0xa19e92,0xa29d90,0xb4ad9d)),3)
                strip(3.6,-.215,3.79,-.215,0x7c7668)
                strip(3.79,-.215,3.79,-.072,0x77776f)
                strip(3.79,-.072,3.69,-.072,0x686c61)
                strip(3.69,-.072,3.69,.036,0xa5a195)
                strip(3.69,.036,3.77,.076,0xc3beae)
                strip(3.77,.076,4.5,.076,0xbcb8aa)
                strip(4.5,.076,4.5,-.13,0x888577)
                strip(4.5,-.13,5.12,-.20,0x858066,9)
                strip(5.12,-.20,6.65,-.63,0x736c51,9)
                if j in (0,len(line)-2):
                    k=0 if not j else 1
                    q=[point(k,b,h) for b,h in ((-1.6,-4.55),(3.69,.036),(4.5,.076),(6.65,-.63),(6.65,-4.55))]
                    for a in range(1,4):
                        f=[q[0],q[a],q[a+1]]
                        face(f if side*(k-.5)<0 else f[::-1],0x767365,3)
            else:
                # Expansion joints. Tide stains are part of the masonry atlas.
                if j%3==1:
                    strip(.175,-2.654,3.595,-.199,0x6a675e,15,.48,.51)
                    strip(3.8,.082,4.48,.082,0x777367,15,.48,.51)
            # Small tufts only on the embankment seam. No new freestanding trees.
            if j%5 in (1,2,3) and -56<=x and not (-12<x<5):
                if not fine:
                    shrub(*point(.45,3.67,-.137),.16+rng.random()*.122,rng)
                else:
                    for k in range(24):
                        t=rng.uniform(.07,.91);h=rng.uniform(.14,.40)
                        w=rng.uniform(.008,.021);a=rng.uniform(3.61,3.73)
                        p=point(t-w,a,-.238);q=point(t+w,a,-.238)
                        r=point(t+rng.uniform(-.06,.06),a+rng.uniform(-.21,.15),h-.23)
                        # Each blade has a folded profile rather than coplanar mirrored faces.
                        mid=point(t,a-.052,-.18)
                        col=rng.choice((0x78833e,0x91944a,0x767e37,0xafa267))
                        face([p,mid,r],col,13);face([mid,q,r],col,13);face([q,p,r],0x67703a,13)
