"""Station-local paved thresholds and existing approach lanes. X positive towards platform."""
from math import cos,sin,pi
from random import Random

def forecourts(begin,local,face,box,shrub,grove,fine):
    for n,key in enumerate(('IshizuWest','IshizuEast','SuwaWest','SuwaEast')):
        begin('Court'+key);local(220 if n==3 else 100+32*n)
        rng=Random(7810+n)
        def pad(x0,x1,y0,y1,z,c,tile=15):
            face([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],c,tile)
        gate=(0,2.58,-4.62,0)[n]
        back=.725 if n==0 else -.205
        foot=(.17,-4.38,-4.15,-4.4)[n]
        if n==3:
            # Foot access through the gap between the two existing parcels.
            # It is not a driveable street. Stop under the road edge at .09.
            for i in range(14):
                x0=-41.5+i*1.7
                if not fine:
                    pad(x0,x0+1.7,7.47,9.53,.086,0xb8b3a6,11)
                    for y in (7.33,9.67):
                        pad(x0,x0+1.7,y-.14,y+.14,.085,0x837d70,12)
                elif i not in (0,13):
                    for y in (7.415,9.585):
                        box(x0+.85,y,.092,1.683,.097,.083,0x999487,10,True)
        if n==0:
            # Share the branch and crown generator with the riverside gardens.
            for kind,cy in enumerate((-8.5,7.4)):
                def crown(pts,c,tile):
                    face([(-13.4+2.32*x,cy+2.32*y,.19+2.16*z) for x,y,z in pts],c,tile)
                def foliage(x,y,z,r,rng):
                    shrub(-13.4+x*2.32,cy+y*2.32,.19+z*2.16,r*2.32,rng)
                grove(lambda *_:None,lambda *_:None,crown,foliage,fine,[kind])
        if not fine:
            # Keep the original 17.4 x 56 m paved reserve. Existing roads cross
            # its surface at .09 / .102 m and must remain the upper surface.
            for a in range(6):
                for b in range(18):
                    pad(-17.8+2.9*a,-17.8+2.9*(a+1),-28+56*b/18,-28+56*(b+1)/18,
                        .081,rng.choice([0x797775,0x767775,0x797878]),12)
            for a in range(14):
                pad(foot,back,-14+2*a,-12+2*a,.112,rng.choice((0xbbb4a4,0xbdb6a7,0xb8b2a5)),11)
            pad(foot,back,gate+.44,gate+.74,.125,0xe4bc42)
            if n==0:
                # Long rounded planted island on the broad west forecourt. The
                # outer side remains flush with the mapped lane to the west.
                def ring(r,h):
                    return [(-13.4+cos(a*pi/10)*r,dy+sin(a*pi/10)*r,h)
                        for dy,start in ((7.9,0),(-8.6,10)) for a in range(start,start+11)]
                bands=[ring(3.14,.073),ring(3.13,.22),ring(3.05,.255),ring(2.89,.255),ring(2.89,.177)]
                for row,(lo,hi) in enumerate(zip(bands,bands[1:])):
                    for j in range(len(lo)):
                        face([lo[j-1],lo[j],hi[j],hi[j-1]],(0x918c80,0xbebaa6,0xd0cbb7,0x706951)[row],11)
                for j,a in enumerate(bands[-1]):
                    face([(-13.4,0,.19),bands[-1][j-1],a],0x84794e,9)
                for y in (-8.5,7.4):
                    for j in range(13):
                        a=2*pi*j/13
                        shrub(-13.4+1.67*cos(a),y+1.3*sin(a),.61,.52+rng.random()*.22,rng)
                for j in (-1,1):
                    for b in range(12):
                        shrub(-13.4+j*rng.uniform(1.86,2.22),-4.72+b*.82,rng.uniform(.41,.54),rng.uniform(.41,.64),rng)
            else:
                # Short tiled approaches inside the same parcel. Avoid new
                # raised edges at vehicle crossings and historic lane mouths.
                for sign in (-1,1):
                    for i in range(4):
                        y0=sign*(14+i*2.4)
                        pad(foot,-.4,min(y0,y0+sign*2.4),max(y0,y0+sign*2.4),.095,0xa09d91,11)
                for i in range(3):
                    y0=-13.7+4.8*i
                    if abs(y0-gate)<2:continue
                    for j in range(4):
                        pad(-12.7+j*1.78,-11.51+j*1.78,y0,y0+.13,.093,0xbbb9a9)
                if n==1:
                    for j in range(4):shrub(-.82,6.8+j*.57,.45,.379,rng)
                # At Suwa West the road turns towards the edge of the apron.
                # Keep planting limited to the wall, never project it into the street.
                if n==2:
                    for j in range(7):shrub(-.87,7.7+j*.63,.44,.42,rng)
            if n==3:
                box(-1.86,0,4.014,.126,5.52,.915,0x58616b,10)
                for side in (-1,1):box(-1.435,side*2.28,3.785,.935,.08,.42,0x737882,10)
        else:
            for j in range(14):
                y=-13+j*2
                pad(foot,foot+.094,y-.982,y+.982,.119,0x837e74)
                if j in (1,5,10,12):
                    pad(foot+.14,foot+.41,y-.24,y+.24,.122,0x4f5656,10)
                    for a in range(6):pad(foot+.17,foot+.38,y-.19+.071*a,y-.178+.071*a,.128,0x8d928d)
            for k in range(int((back-foot)/.29)):
                x=foot+.075+k*.29
                pad(x,x+.032,gate+.462,gate+.718,.131,0xcba337)
            if n==0:
                for y in (-9,7):
                    for j in range(9):
                        a=2*pi*j/9
                        shrub(-13.4+1.11*cos(a),y+1.16*sin(a),.88,.41,rng)

    # Six metres in the existing trackside fence frame. No new fence runs.
    for n in range(2):
        begin('Verge'+str(n));local(230+10*n)
        rng=Random(6730+n)
        if not fine:
            profile=[(-.488,.026),(-.38,.071),(-.101,.087),(-.093,.174),
                     (-.071,.19),(.071,.19),(.093,.174),(.101,.087),(.38,.071),(.488,.026)]
            for j in range(5):
                x=-3+1.2*j
                for k,((y,h),(v,t)) in enumerate(zip(profile,profile[1:])):
                    stone=2<=k<=6
                    c=rng.choice((0x959083,0x928e84)) if stone else rng.choice((0x837e62,0x88816a,0x8e8874))
                    face([(x,y,h),(x+1.2,y,h),(x+1.2,v,t),(x,v,t)],c,11 if stone else 12)
            for j in (-3,0):
                box(j+.09,0,.171,.184,.26,.142,0x858273,10,True)
            for j in range(5+n):
                x=rng.uniform(-2.72,2.72);y=rng.choice([-1,1])*.285
                shrub(x,y,.144,rng.uniform(.08,.147),rng)
        else:
            for j in range(36):
                x=rng.uniform(-2.87,2.87);y=rng.choice([-1,1])*rng.uniform(.19,.36)
                for k in range(3):
                    a=rng.uniform(-.086,.086);h=rng.uniform(.142,.349)
                    face([(x-.019,y,.066),(x+.019,y,.066),(x+a,y+.078,h)],rng.choice((0x808048,0x908955,0x68733b)),9)
                    face([(x+.019,y,.066),(x-.019,y,.066),(x-a,y-.061,h*.96)],0x63733a,9)
