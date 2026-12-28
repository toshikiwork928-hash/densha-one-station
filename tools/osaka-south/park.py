"""Higashikohama 1 park, within the existing OSM land-use polygon.

Axes on this prop alone: X north, Y west (towards the line). The playing
area is the existing ground. Keep the western 4 m clear of the viaduct.
"""
def small_park():
    part('PocketPark')
    yellow=0xe4b129
    post=0x507a70
    blue=0x48898a
    pale=0xcee4dd
    dark=0x444448
    # A single light and its base, inset from the playing area.
    x,y=.83,-.16
    if not fine:
        box(x,y,.105,.476,.476,.242,0xa7a399,1)
        turned(x,y,[(.17,.132,.132,pale,10),(.83,.119,.119,pale,10),
                    (1.08,.094,.094,pale,10),(5.96,.068,.068,pale,10),
                    (6.11,.38,.38,0xf6f8ef,7),(6.22,.381,.381,0x535d60,10),
                    (6.32,.12,.12,0x5b6969,10)],10)
        cap(ellipse(x,y,.122,.122,10),6.319,0x475155)
        # Exterior screen. The edge posts and top rails define the tall net
        # without an opaque sheet or a costly transparent mesh at oblique views.
        for k in [-1,1]:
            box(5.97*k,-1.03,1.142,.111,18.24,2.304,0x393938,8)
            for i in range(7):
                box(5.98*k,-10.1+3.019*i,2.62,.114,.114,5.36,post,10)
            box(5.98*k,-1.033,5.26,.076,18.17,.075,post,10)
            box(5.97*k,-1.03,2.31,.136,18.24,.073,0x77756c,10)
        # Three stepped exercise bars and two short yellow approach rails.
        for i in range(4):
            h=1.48-.19*min(i,2)
            q=4.44-i*1.54
            box(-4.35,q,h*.5,.089,.089,h+.06,blue if i==2 else yellow)
            if i<3:box(-4.35,q-.77,h-.239,.046,1.51,.049,0x969b93,10)
        for k in [1.98,4.22]:
            for u in [-.50,.50]:box(k+u,7.83,.327,.076,.076,.703,yellow)
            box(k,7.83,.675,1.08,.081,.081,yellow)
        # Equipment cupboard and the return of the fence. Retain both gates.
        box(-4.955,-8.13,1.12,1.735,1.78,2.263,0xb8b8ac,1)
        box(-4.955,-8.13,2.28,1.91,1.933,.124,0x7d7d71,10)
        for q in [-5.86,-3.18,-.5,2.18,4.86]:
            box(q,-10.12,1.46,.092,.092,2.98,0xa2a6a0,10)
        for z in [.165,1.62,2.94]:box(-.5,-10.12,z,10.86,.077,.067,0x969892,10)
    else:
        for k in [-1,1]:
            for i in range(18):
                box(5.895*k,-9.591+1.01*i,1.172,.045,.05,2.25,dark)
        for q in [-3.62,-2.02,-.42]:
            solid(ellipse(q,7.83,.204,.204,8),-.026,.427,dark,10)
        for q in [-.49,1.14]:
            box(q,-10.045,1.762,1.15,.066,.781,0xdbd8c2,1)
            box(q,-10.002,1.975,.97,.035,.047,0x557a64)
        # Individual seats along the edge of the square.
        for q in [-5.47,-4.42,-3.37]:
            box(4.78,q,.228,.169,.174,.518,STEEL)
            for i in [-1,0,1]:
                box(4.78+i*.164,q,.502,.146,.5,.105,0xad7350,10)
            box(5.029,q,.657,.086,.457,.462,0xcd845b)
        # Three vertical strips on the storage door.
        for i in [-1,0,1]:
            box(-4.067,-8.13+i*.578,1.147,.049,.054,2.178,0x83867b,10)
