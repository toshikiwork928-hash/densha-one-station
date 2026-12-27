"""Pier, headstock and plate girder. The beam datum is the deck soffit."""

def spans():
    part('Bent')
    # A chamfered concrete support with bearing, a pair of pale wrap bands,
    # fall pipe and the steel shoe at the deck. Vertical unit is 12 m.
    if not fine:
        outline=[(-.59,-.68),(.59,-.68),(.72,-.55),(.72,.55),(.59,.68),(-.59,.68),(-.72,.55),(-.72,-.55)]
        solid(outline,-.09,11.47,0xacaca4,3,False,True)
        solid([(x*1.26,y*1.24) for x,y in outline],-.08,.45,0x898b82,3,base=True)
        box(0,0,11.52,2.15,1.74,.45,0xada899,1,True)
        box(0,0,11.86,1.72,1.32,.28,0x5d6d65,10,True)
        for d in [-1,1]:
            beam((d*.56,0,10.28),(d*1.43,0,11.48),.44,.59,0xaba79d,1)
    else:
        box(.54,.748,6,.116,.172,11.78,0x7e8785,10)
        for z in [1.4,6.21,10.78]:
            box(.54,.74,z,.211,.19,.102,0xbfbbaf,10)
        for d in [-1,1]:
            for z in [.86,1.07]:
                box(.722*d,0,z,.027,1.048,.133,0xf2c55e,15)
    part('Headstock')
    if not fine:
        box(0,0,-.46,19.99,1.65,.72,0xadab9f,1)
        box(0,0,-.11,20,1.93,.209,0xbebab3,3)
        for d in [-1,1]:box(9.84*d,0,-.537,.32,1.92,.88,0xbcc0ba,1)
    else:
        for d in [-1,1]:box(0,.83*d,-.656,19.71,.075,.11,0x767a75,10)
    part('Stringer')
    if not fine:
        box(0,0,-.418,.161,4,.726,0x506a63,1)
        for h in [-.059,-.76]:box(0,0,h,.662,4,.115,0x799184,10)
        box(0,0,-.409,.577,.082,.601,0x849687,10)
    else:
        for u in [-1.53,1.53]:
            box(0,u,-.408,.416,.063,.602,0x728d7e,10)
        for h in [-.195,-.595]:
            box(0,0,h,.244,3.99,.037,0x9fa295,10)

def ringSteel():
    # Hanshin deck at Imamiya-Ebisu. The top faces and noise screens
    # follow Three's swept section, the beams occupy the underside.
    part('Web')
    if not fine:
        for x in [-5.42,-3.2,-1.08,1.08,3.2,5.42]:
            box(x,0,-.25,.104,1,.5,0x46655c,10)
            box(x,0,-.5,.64,1,.08,0x648779,10)
        box(0,0,-.216,11.94,.022,.428,0x466960,10)
    else:
        for x in [-5.39,-1.08,3.2]:
            beam((x,.43,-.13),(x+2.14,-.43,-.375),.082,.061,0x8d9c8f)
    part('Rivet')
    if not fine:
        box(.02,0,.29,.122,.122,4.13,0x66887a,10)
        for h in [-1.74,-.32,.89,2.32]:
            box(.052,0,h,.22,.25,.14,0x526e67,10)
    else:
        for k in range(5):
            box(.085,0,-1.57+k*.232,.059,.15,.056,0xadb9aa,10)
        box(-.025,0,1.653,.192,.07,1.32,0xa2b2a3,10)
