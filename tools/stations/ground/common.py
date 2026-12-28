"""Shared stock for the three sites. The buildings and their circulation are in station files."""
cream, stucco, cement = 0xe9e2cc, 0xeeeae0, 0xaba89e
umber, zinc, enamel = 0x65594f, 0x858886, 0xe0dfd4
blue_rail = 0x77b6c8

def paving(x0,x1,q0,q1,h,c=cement,i=10,probe=None):
    """Slabs are made from grade up. The floor surface is never a floating plane."""
    if fine:return
    kit['courts'].append([x0,x1,q0,q1])
    span(x0,x1,q0,q1,ground_seat,h,c,i)
    points['earth'].append(list(probe or ((x0+x1)/2,(q0+q1)/2)))

def upright(x,q,bottom,top,w,d,c=paint,i=10):
    if fine:return
    post(x,q,bottom,top,w,d,c,i)
    if bottom==ground_seat:points['earth'].append([x,q])
    else:points['feet'].append([x,q,bottom])

def fluorescent(x,q,soffit,length=1.24,across=False,drop=.16):
    if fine:return
    top=soffit-drop
    lights(x,q,top-.0445,length,across,soffit=soffit)
    if abs(x)<8:
        kit['bays'].append([x,q,top-.1365])
    points['hangers'].append([x,q,top,soffit,length/2-min(length*.08,.128),int(across)])

def cabinet(key,x,q,h,w,d,side='S',c=iron,thick=.088):
    """x,q mark the supporting surface, with a 2 mm bedding allowance."""
    if fine:return
    dx,dq={'S':(0,1),'N':(0,-1),'W':(-1,0),'E':(1,0)}[side]
    offset=thick/2-.002
    b(x+dx*offset,q+dq*offset,h,thick if dx else w,w if dx else thick,d,c)
    if key=='guide':key={'忠岡':'mapTA','和泉大宮':'mapIO','孝子':'mapKY'}[station]
    label(key,x+dx*(thick+.002),q+dq*(thick+.002),h,w-.046,d-.046,side)

def sash(x,q,h,w,d,side='S',n=3,rim=alum,pane=0x9ea09a,transom=True):
    # A shallow reveal, sill and muntins mounted on an opaque wall.
    dx,dq={'S':(0,1),'N':(0,-1),'W':(-1,0),'E':(1,0)}[side]
    def bar(l,t,y,a,depth,height,c,i=15):
        b(x+dx*t+abs(dq)*l,q+dq*t+abs(dx)*l,h+y,
          depth if dx else a,a if dx else depth,height,c,i)
    if not fine:
        bar(0,.018,0,w,.068,d,rim,10)
        for j in range(n):
            bar(w*((j+.5)/n-.5),.056,0,w/n-.061,.023,d-.084,pane,14)
        bar(0,.062,-d/2,w+.095,.137,.068,rim)
        if transom:bar(0,.082,-d*.18,w,.062,.047,rim)
    else:
        for j in range(n+1):bar(w*(j/n-.5),.079,0,.023,.055,d,rim)
        bar(0,.077,d/2-.024,w+.044,.094,.04,rim)

def prism(top,base,c,i=15,ends=True,under=None):
    """Closed sloping solid with exactly specified, horizontal end coordinates."""
    panel(top,c,i)
    panel(base,c if under is None else under,15,(0,0,-1))
    centre=Vector((0,0,0))
    for p in top:centre+=Vector(p)/len(top)
    for j,t in enumerate(top):
        if not ends and j%2:continue
        k=(j+1)%len(top)
        normal=(Vector(t)+Vector(top[k]))/2-centre
        panel([base[j],base[k],top[k],t],c,10,(normal.x,normal.y,0))

def pitch(x0,x1,q0,q1,h0,h1,depth,colour,under,caps=True):
    top=[(x0,q0,h0),(x1,q0,h1),(x1,q1,h1),(x0,q1,h0)]
    prism(top,[(x,q,z-depth) for x,q,z in top],colour,5,caps,under)

def slope(x,q0,q1,h0,h1,w,c=cement,rails=True,rail=alum,grounded=True):
    if fine:return
    top=[(x-w/2,q0,h0),(x+w/2,q0,h0),(x+w/2,q1,h1),(x-w/2,q1,h1)]
    prism(top,[(u,q,ground_seat if grounded else h-.15) for u,q,h in top],c,10)
    if grounded:
        kit['courts'].append([x-w/2,x+w/2,min(q0,q1),max(q0,q1)])
        points['earth'].append([x,(q0+q1)/2])
    if rails:
        for side in (-1,1):
            u=x+side*(w/2-.04)
            railing((u,q0,h0-.01),(u,q1,h1-.01),.98,rail)
            beam((u,q0,h0+.09),(u,q1,h1+.09),.068,.214,stone,10)

def tactile(x,q,h,w,d):
    if fine:return
    b(x,q,h+.006,w,d,.012,0xe5b33a,11)

def back(side,a,e,colour,wall=0,high=2.37,pitch=2.18):
    """Rear edge. Wall sections end at returns, with physical gaps at landings."""
    x=side*8.54
    if not fine:
        obstacle('screen' if wall else 'picket',x,(e+a)/2,.117,e-a)
        b(x,(e+a)/2,level+.088,.115,e-a,.176,stone,10)
        if wall:
            b(x,(e+a)/2,level+(high+.16)/2,.081,e-a,high-.16,wall,1)
            for h in (.39,high):b(x,(e+a)/2,level+h,.11,e-a,.066,colour)
        else:
            for h in (.278,1.215):b(x,(e+a)/2,level+h,.054,e-a,.057,colour)
    n=math.ceil((e-a)/(.245 if fine else pitch))
    for j in range(n):
        q=a+(j+.5)*(e-a)/n
        if not fine:post(x,q,level+.16,level+(high if wall else 1.234),.107,.072,colour)
        elif not wall:post(x,q,level+.26,level+1.217,.027,.029,colour)
        elif j%4==0:b(side*8.494,q,level+(high+.2)/2,.017,.023,high-.2,0xc1baaa)
    if not fine and not wall:
        for j in range(n):
            for t in (.106,.294,.706,.894):
                post(x,a+(j+t)*(e-a)/n,level+.264,level+1.208,.033,.034,colour)

def end_fence(side,q,x0=5.755,x1=8.532,c=alum):
    if x1<=x0:return
    mid=side*(x1+x0)/2
    if not fine:
        obstacle('end',mid,q,x1-x0+.088,.10)
        for h in (.218,.618,1.187):
            b(mid,q,level+h,x1-x0,.06,.061,c)
        for u in (x0,x1):
            upright(side*u,q,level,level+1.211,.073,.081,c)
        if x1-x0>.98:
            for dx in (-.209,.209):post(mid+dx,q,level+.615,level+.879,.036,.041,c)
            b(mid,q,level+.86,.563,.079,.301,paint)
            for dz in (-.042,.042):
                b(mid,q+dz,level+.875,.47,.014,.076,red)
    elif x1-x0>.2:
        n=math.ceil((x1-x0)/.17)
        for i in range(1,n):
            post(side*(x0+(x1-x0)*i/n),q,level+.209,level+1.188,.02,.025,c)

def edge_line(side,length,colour):
    if not fine:b(side*3.967,0,level+.009,.109,length-.06,.018,colour)
    else:
        for i in range(-int((length-4)/16),int((length-4)/16)+1):
            for dq in (-.313,.0,.313):
                b(side*3.967,8*i+dq,level+.019,.084,.183,.008,bright)

def rear_board(side,q,colour,roof=False):
    """Frame and legs at the rear edge. Three.js applies the two neighbouring stations."""
    x=side*8.327
    centre=3.39 if roof else 3.05
    if not fine:
        kit['boards'].append([side,q,8.19,centre,1.568,.967])
        obstacle('nameboard',x,q,.268,1.678)
        for dq in (-.692,.692):
            if roof:
                # Stand off the clapboard wall. The lower lip carries the blank plate.
                b(8.411*side,q+dq,centre,.227,.063,.704,zinc)
            else:
                upright(x,q+dq,level,centre+.601,.068,.074,colour)
                b(x,q+dq,level+.126,.191,.148,.252,stone,10)
        b(side*8.269,q,centre,.150,1.661,1.063,colour)
        if roof:b(x,q,centre-.629,.093,1.659,.208,alum)
        else:b(x,q,centre+.602,.066,1.456,.061,colour)
    else:
        for dz in (-.803,.803):
            b(x-side*.127,q+dz,centre,.013,.036,1.045,colour)
        if roof:b(x-side*.052,q,centre-.728,.019,1.631,.022,colour)

def open_lamp(side,q,colour):
    """Narrow straight-bracket lights on uncovered portions of the public platform."""
    x=8.294*side
    if not fine:
        obstacle('open-light',x,q,.26,.263)
        upright(x,q,level,4.767,.113,.118,colour)
        b(x,q,level+.237,.249,.248,.474,stone,10)
        b(7.918*side,q,4.742,.867,.107,.084,colour)
        beam((x,q,4.309),(side*7.746,q,4.737),.056,.064,colour)
        b(7.535*side,q,4.654,.289,1.158,.107,zinc)
        fluorescent(side*7.535,q,4.6005,1.047,False,.073)
    else:
        for y in (2.42,3.813):
            b(x,q,y,.133,.148,.061,zinc)

def stock_bench(x,q,width,h=level,c=0x805f45):
    """Built-in slatted seating. The occupied platform benches are planned separately."""
    s=1 if x>0 else -1
    if not fine:
        for dq in (-width*.416,0,width*.416):
            upright(x,q+dq,h,h+.414,.235,.077,iron)
            b(x,q+dq,h+.385,.553,.071,.065,iron)
            post(x+s*.242,q+dq,h+.385,h+.867,.041,.066,iron)
        for i in range(4):
            b(x+s*(i-1.5)*.127,q,h+.432,.117,width,.056,c,10)
        for i in range(3):b(x+s*.211,q,h+.578+i*.117,.052,width,.108,c,10)
    else:
        for dq in (-width*.416,width*.416):
            post(x-s*.166,q+dq,h+.457,h+.646,.034,.041,alum)
            b(x,q+dq,h+.645,.461,.046,.037,alum)

def canopy(name,spans,posts,profile,mode,fascia,lining,finish):
    """Each eave has a removable strip, cut at the actual route's masts in Three.js."""
    part(name)
    lo,hi= (4.535,5.665) if mode=='rail' else (4.558,5.242)
    inner,outer=3.994,8.75
    peak,beamline,axis=profile
    def height(x):
        return peak[1]-(peak[0]-x)*peak[2] if x<=peak[0] else peak[1]-(x-peak[0])*peak[3]
    if not fine:
        off=kit['originX']
        slot=86 if not off else 93
        local(slot)
        begin(name+'Apron')
        pitch((lo-hi)/2,(hi-lo)/2,-.5,.5,height(lo),height(hi),.108,finish,lining)
        local(off)
        begin(name)
    for side,a,e in spans:
        if not fine:
            kit['strips'].append([name+'Apron',slot,side,a,e,(lo+hi)/2,(hi-lo)/2,.322])
            pairs=[(inner,lo),(hi,outer)]
            if hi<peak[0]<outer:pairs[1:]=[(hi,peak[0]),(peak[0],outer)]
            for left,right in pairs:
                pitch(side*left,side*right,a,e,height(left),height(right),.108,finish,lining,False)
            for x in (inner+.032,outer-.036):
                b(side*x,(a+e)/2,height(x)-.091,.098,e-a+.016,.264,fascia,10)
            for x in (4.23,5.83,7.35,8.275):
                b(side*x,(a+e)/2,height(x)-.169,.089,e-a,.135,lining,10)
            # Solid raceway. All three lamp supports terminate in its lower face.
            x=6.482
            post(side*x,(a+e)/2,beamline,height(x)-.10,.149,e-a-.026,lining)
            if mode!='lean':
                # Longitudinal cap for the two diagonal struts, just to the track side
                # of the separate conduit carrying the tubes.
                y=4.462 if mode=='rail' else 4.455
                b(side*axis,(a+e)/2,y,.141,e-a-.037,.193,cream if mode=='rail' else paint,10)
            if mode=='rail':
                b(side*peak[0],(a+e)/2,peak[1]+.026,.171,e-a+.04,.081,0x73695e,10)
        else:
            for x in (inner,outer):
                b(side*x,(a+e)/2,height(x)-.203,.137,e-a+.032,.055,zinc)
            for u in (4.374,5.725,6.068,6.833,7.88,8.491):
                b(side*u,(a+e)/2,height(u)-.117,.026,e-a-.018,.039,umber if mode=='rail' else 0xb8b29e)
            for q in (a,e):
                for left,right in ((inner,lo),(hi,6.34),(6.34,outer)):
                    beam((side*left,q,height(left)-.132),(side*right,q,height(right)-.132),.064,.244,fascia)
        seq=posts[side]
        assert a<seq[0] and seq[-1]<e and all(u<v for u,v in zip(seq,seq[1:]))
        for k,q in enumerate(seq):
            if k+1<len(seq):fluorescent(6.482*side,(q+seq[k+1])/2,beamline,1.83 if mode=='rail' else 1.37)
            x=axis*side
            if not fine:
                obstacle('bent',x,q,.337,.356)
                upright(x,q,level,level+(.67 if mode=='rail' else .165),.312,.32,stone)
                b(x,q,level+.144,.332,.344,.054,paint if mode=='joist' else cement,10)
                if mode=='rail':
                    # Two bent rails with a bolted saddle and the curving haunch visible from the track.
                    for d in (-1,1):
                        u=x+d*.057
                        post(u,q,level+.65,4.404,.087,.127,cream)
                        arch=[(0,3.585),(.074,3.837),(.248,3.991),(.448,4.067),(1.358,4.354)]
                        for (r,v),(j,h) in zip(arch,arch[1:]):
                            beam((u+d*r,q,v),(u+d*j,q,h),.101,.085,cream,10)
                    b(x,q,3.705,.213,.23,.154,0xb4a48c)
                    for d in (-1,1):
                        beam((x,q,3.819),(x,q+d*1.047,4.441),.091,.084,cream)
                    beam((side*4.012,q,4.396),(side*8.648,q,4.368),.126,.122,0xb3a185,10)
                    for u in (4.258,6.718,8.344):
                        post(side*u,q,4.368,height(u)-.1,.085,.093,cream,10)
                elif mode=='joist':
                    for dz in (-.081,.081):
                        post(x,q+dz,level+.148,level+.984,.151,.119,shadow)
                        post(x,q+dz,level+.953,4.518,.138,.108,paint)
                    for d in (-1,1):
                        beam((x,q+d*.074,3.607),(x,q+d*1.315,4.392),.134,.111,paint,10)
                        beam((x,q,3.707),(x+d*1.239,q,height(axis+side*d*1.239)-.253),.139,.153,paint)
                    beam((side*4.022,q,height(4.022)-.247),(side*8.693,q,height(8.693)-.247),.162,.2,paint,10)
                    b(x,q,3.66,.182,.321,.138,iron)
                else:
                    post(x,q,level+.152,4.339,.16,.156,0x969ba0)
                    beam((side*4.055,q,height(4.055)-.261),(side*8.688,q,height(8.688)-.261),.157,.258,alum,10)
                    beam((x,q,3.666),(side*6.93,q,4.377),.136,.127,alum)
                    b(x,q,3.705,.195,.242,.177,0x747e81)
            else:
                for dz in ((-.072,.072) if mode=='rail' else (-.099,.099) if mode=='lean' else (-.151,.151)):
                    b(x,q+dz,3.743,.127,.018,.255,zinc)
                    for h in (3.68,3.755):b(x,q+dz*1.08,h,.059,.021,.039,stone)
                b(x-.073*side,q,3.082,.079,.2,.479,paint)
                b(x-.118*side,q,3.228,.016,.178,.045,blue)
                if mode=='rail':
                    for u,v in ((4.23,6.18),(6.18,8.374)):
                        beam((u*side,q,4.39),(v*side,q,height(v)-.137),.057,.049,alum)
                else:
                    beam((side*4.089,q,height(4.089)-.329),(side*8.68,q,height(8.68)-.329),.196,.038,alum)

def machine(x,q,h,direction):
    """Orient the pilot machine's actual controls and return tray towards the user."""
    global P
    previous=P
    dx,dq={'E':(1,0),'W':(-1,0),'S':(0,1),'N':(0,-1)}[direction]
    P=lambda u,v,t:previous(x+dx*u+dq*v,-q-dq*u+dx*v,t)
    ticket(0,0,h)
    if not fine:
        b(0,0,h+.063,.588,.98,.126,iron)
        for side in (-1,1):b(.262,side*.441,h+1.242,.084,.053,1.51,alum)
        b(.294,0,h+1.883,.072,.782,.213,0xc8c2b0)
        b(.326,0,h+.538,.128,.764,.051,0x665e52)
    else:
        for j in range(4):b(.338,-.24+j*.157,h+1.353,.028,.121,.069,0xf6dfab)
        b(.332,.21,h+.843,.046,.241,.069,shadow)
        b(.31,-.17,h+.849,.057,.119,.034,0xeac864)
    P=previous

def readers(x,q,h,offsets,direction='S'):
    # Preserve the standard gate pitch and reader openings. The outside end
    # faces east at Tadaoka 1, west in Kyoshi, and south at both Omiya halls.
    global P
    previous=P
    if direction=='E':
        P=lambda u,v,t:previous(2*x-u,-2*q-v,t)
        offsets=[-s for s in reversed(offsets)]
    turned=direction!='S'
    gate_line(x,q,h,offsets,turned)
    def block(l,f,z,w,d,t,c,i=15):
        if turned:b(x-f,q+l,h+z,d,w,t,c,i)
        else:b(x+l,q+f,h+z,w,d,t,c,i)
    for k,u in enumerate(offsets):
        if not fine:
            for end in (-1,1):
                block(u,end*.735,.862,.294,.127,.281,shadow)
                block(u,end*.804,.761,.201,.024,.217,0x1d2628)
                block(u,end*.827,.781,.105,.025,.046,0x8cd9a1 if k else red,7)
                block(u,end*.731,.589,.176,.178,.124,0xbb7291)
                block(u,end*.743,.395,.247,.039,.253,0xc1bdb8,10)
                block(u,end*.748,.182,.203,.058,.133,0x756a60)
                block(u,end*.699,1.03,.212,.115,.052,0x43404b)
        else:
            for end in (-1,1):
                block(u,end*.779,.381,.153,.028,.133,blue)
                block(u,end*.797,.387,.08,.014,.084,white)
                block(u,end*.822,.855,.191,.024,.021,alum)
                block(u,end*.773,.449,.216,.039,.016,0xaba29d)
                for slot in range(3):
                    block(u-.031+slot*.031,end*.844,.763,.014,.015,.023,0xb9d8b4)
    P=previous
