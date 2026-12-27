"""Park perimeter and two-storey open plaza. In the Parks datum."""
def arcSite(s,l):
    if s>=9701.158:return tangent(s,l)
    a=(s-9419.908)/375
    return (375+l)*cos(a)-375,(375+l)*sin(a)

def mallExterior():
    part('Promenade')
    cinemaForecourt()
    walk=[(9561,-27.1),(9572,-27.3),(9584,-27.6),(9596,-27.6),(9608,-27.23),
          (9620,-27.07),(9632,-27.84),(9644,-28.21),(9656,-28.26),(9668,-28.1),
          (9680,-27.98),(9692,-27.77),(9704,-27.39),(9716,-28.29),
          (9728,-28.84),(9740,-30.76),(9752,-31.85),(9764,-34.26),
          (9775,-36.11),(9787,-39.91),(9797,-42.19),(9810,-44.93),
          (9823,-46.61),(9835,-48.86),(9846,-52.3),(9853,-55.42)]
    way=[arcSite(*p) for p in walk]
    if not fine:
        strip(way,7.32,-.093,.141,0xb9a595,11)
        strip(rim(way,3.01),.32,.138,.164,0xc4a67b,10)
        strip(rim(way,-3.47),.24,.136,.322,0x9f968a,1)
        strip(rim(way,3.55),.19,.125,.22,0xbeb7a8,10)
        # A broad pedestrian apron on the station side of the curve.
        opposite=[arcSite(s,-27.24) for s,l in walk[16:]]
        ribbon(rim(way[16:],2.98),opposite,.098,0xb9b09c,11)
    # At the north turn the path no longer follows the station tangent.
    # Keep the planter parallel to the verge and seat people opposite.
    def verge(i,d):
        line=rim(way,d)
        return [along(line[i],line[i+j],2) for j in (-1,1)]
    for i,(s,l) in enumerate(walk[1:21],1):
        if i in (6,11,15):continue
        x,y=arcSite(s,l-2.51)
        pts=verge(i,-2.52) if i>=18 else [arcSite(s+t,l-2.47) for t in [-2,2]]
        if not fine:
            strip(pts,1.81,.127,.49,0xa28669,3)
            strip(pts,1.63,.484,.541,0x617644,9)
            foliage('Promenade',x,y,.541,4.91+i%5*.902,2.16+i%3*.37)
            if i%2==1:
                p=along(*verge(i,-2.59),5.09) if i>=18 else arcSite(s+3.09,l-2.59)
                box(*p,2.989,.139,.141,5.718,0x667470,10,True)
                box(*p,.571,.324,.34,.89,0x4b6058,10,True)
                beam((*p,5.79),(*arcSite(s+3.02,l-1.45),5.61),.165,.175,0x68746c)
                box(*arcSite(s+3.02,l-1.38),5.528,.397,.365,.13,0xe9ddc0,7)
        elif i%3:
            a,b=verge(i,2.29) if i>=18 else rim(pts,1.35)
            beam((*a,.683),(*b,.683),.52,.159,0x906443,2)
            for d in [.231,.771]:box(*lerp(a,b,d),.406,.278,.29,.551,0x605d55)
    # West forecourt between the service buildings and the mapped
    # Parks-dori. The shape opens out at the foot of the tall blade.
    west=[(9546,-175),(9580,-179),(9610,-177),(9642,-176),(9680,-173),
          (9715,-166),(9748,-160),(9775,-158),(9792,-145),(9814,-130),
          (9831,-116),(9840,-105),(9855,-96)]
    westEdge=[arcSite(s,l) for s,l in west]
    if not fine:
        ribbon(westEdge,[arcSite(s,l+31) for s,l in west],.089,0xc7bfae,11)
        for j,(p,q) in enumerate(zip(westEdge,westEdge[1:])):
            n=max(1,int(length(p,q)/6.1))
            for i in range(n):
                x,y=lerp(p,q,(i+.32)/n)
                r=1.51 if j%3 else 1.28
                solid(ellipse(x,y,r,r,10),.081,.341,0xb6ae9b,3,0x718147,True)
                foliage('Promenade',x,y,.333,4.8+i%3,2.03)
        # Cross-strips and round inlays on the northern 2F floor.
        for k,(u,v,r) in enumerate([(617,1004,10),(667,1072,11),(685,1142,7),(699,1205,8)]):
            solid(oval(u,v,r,r),plaza,plaza+.025,0x9c856f,2,0xb69b7b,True)
            cap(oval(u,v,r*.79,r*.79),plaza+.032,0xe0cbb1,11)
        for u,v,r in [(605,1056,23),(773,1172,10)]:
            pts=oval(u,v,r,r)
            h=14.61 if u==605 else 7.09
            solid(pts,plaza,h,0xc6a57b,3,0xe2d9c1,True)
            cap(oval(u,v,r*.76,r*.76),h+.049,0xa9cad2,14)
            strip(pts,.26,h,h+.346,0xddd7bb,10,loop=True)
            for p in pts[::4]:
                beam((*p,h+.307),(*parkXY(u,v),h+.939),.197,.186,0xb9aaa0)
            for p in pts[::6]:
                beam((*p,plaza+.06),(*p,h),.24,.284,0xc3a477)
        # Service doors and the glazed overhang of the cinema front.
        for v in [246,322]:
            pts=path((153,v-12),(153,v+12))
            strip(pts,.26,.21,3.51,0x8d9388,8)
            strip(rim(pts,-.62),1.64,3.52,3.79,0x9a8667,10,True)
    # Fixed canopies with vertical shade cloth outside the lower retail
    # level. Windows remain visible above and below this external layer.
    for p,q in zip(way[11:19],way[12:20]):
        if not fine:
            for h in [4.36,5.08]:
                beam((*offset(p,q,-4.24),h),(*offset(q,p,4.24),h),.54,.122,0xa68972)
        else:
            for t in [.17,.48,.86]:
                loc=offset(lerp(p,q,t),q,-4.24)
                box(*loc,3.142,.124,.121,5.78,0xa08d6b)
