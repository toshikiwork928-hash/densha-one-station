"""West view of the Nankai road overbridge and the north side of JR.
The two axes are different. Rotating the bank at placement time also
turns all the plant roots in the same frame as the viaduct.
"""

def avenueGirder():
    # s=8468. Outer deck edges measured from the actual station.
    part('AvenueSpan')
    for d,x in [(-1,-7.61),(1,26.01)]:
        if not fine:
            box(x,-.958,13.71,.31,41.682,2.586,0x54736e,10)
            # Keep the top flange below the 60 mm mast foot at s8476,
            # and the bottom drip edge clear of the four bearing caps.
            for z in (12.414,14.89):
                box(x-.042*d,-.958,z,.874,41.791,.157,0x6e8580,10)
                box(x+.41*d,-.958,z+(.027 if z<13 else -.056),.075,41.75,.192,0x6d7974,10)
            # The letters are drawn in the same small atlas as the
            # lodging signs. Leave the front plate free of stiffeners.
            if d<0:
                box(x-.492,10.48,13.82,.158,9.64,1.846,0x405d5d,10)
            for i in range(20):
                y=-20.761+i*2.086
                box(x+.144*d,y,15.831,.164,2.069,1.552,0xd7d9d6,1)
                box(x+.246*d,y-1.013,15.821,.225,.081,1.584,0xb0b5af,10)
            box(x+.122*d,-.958,16.665,.244,41.7,.146,0xa2aaa6,10)
            for i in range(11):
                y=-21.646+i*4.119
                if d<0 and 5.44<y<15.56:continue
                box(x+.224*d,y,13.727,.244,.096,2.532,0x6f827c,10)
        else:
            for i in range(27):
                y=-21.295+i*1.54
                beam((x+.478*d,y,15.033),(x+.246*d,y,15.632),.073,.089,0x856c56)
            for y in [-21.615,-13.345,-1.087,5.33,15.66,19.47]:
                for z in [12.672,13.368,14.406]:
                    box(x+.414*d,y,z,.098,.183,.187,0x778882,10)
    # The actual median kinks across the station. Four columns and
    # scissor braces on the refuge leave both road prisms clear.
    part('CrossFrame')
    axes=[-3.864,4.323,14.045,22.201]
    def centre(x):return 1.53-x*.0624
    for x in axes:
        y=centre(x)
        if not fine:
            box(x,y,.62,1.438,1.351,.766,0x9f9e93,3,True)
            box(x,y,1.073,1.235,1.087,.189,0x728178,10,True)
            box(x,y,6.722,.516,.683,11.311,0x536d65,1,True)
            for sign in (-1,1):
                box(x+sign*.303,y,6.764,.141,.851,11.19,0x68867a,10,True)
            box(x,y,12.178,.919,1.031,.241,0x778b81,10,True)
            for z in [3.26,6.616,9.94]:
                box(x,y,z,.751,.926,.163,0x759087,10,True)
        else:
            for sign in (-1,1):
                for i in range(7):
                    box(x+sign*.429,y-.423,1.57+i*1.42,.106,.111,.125,0x99a092,10)
    if not fine:
        for z,h,w,c in [(12.32,.204,1.12,0x6f887f),(12.633,.49,.531,0x516c65),
                         (12.949,.171,1.174,0x70867e)]:
            beam((-6.879,centre(-6.879),z),(25.224,centre(25.224),z),w,h,c,10)
        for a,b in zip(axes,axes[1:]):
            for z in (1.533,6.619):
                for d in (-1,1):
                    beam((a,centre(a)+d*.101,z+2.53+d*2.47),
                         (b,centre(b)+d*.101,z+2.53-d*2.47),.189,.185,0x547670)
            x=(a+b)/2
            for z in (4.063,9.149):box(x,centre(x),z,.716,.413,.572,0x657e73,10)
            beam((a,centre(a),6.616),(b,centre(b),6.616),.308,.257,0x708878,10)
    else:
        for x in axes:
            for z in (1.54,6.615,11.727):
                for y in (-.439,.439):box(x,centre(x)+y,z,.863,.082,.532,0x6e8377,10)
    fencePath([(-4.64,centre(-4.64)-1.431),(22.952,centre(22.952)-1.431)],
              1.207,2.658,0x586b63,.237)

def trackRetainer():
    # JR local coordinates. The north verge stops before the side street.
    part('JRBank')
    if not fine:
        for i in range(11):
            x=-93.92+i*6.246
            box(x,10.108,2.187,6.222,.676,4.425,0x797b75,3,True)
            box(x+2.94,10.487,2.193,.226,.246,4.431,0x979990,3,True)
            if i%3==1:
                box(x,10.517,1.385,3.257,.24,2.751,0x776f5d,8,True)
        # Leave the original crossheads at t=-85, -60 and -35 seated
        # on this wall. The flange itself is 18 cm above their soffit.
        box(-62.67,10.188,4.441,68.843,.958,.132,0xa3a597,10,True)
        for a,b in [(-96.86,-85.81),(-84.19,-60.81),(-59.19,-35.81),(-34.19,-28.56)]:
            box((a+b)/2,10.253,4.601,b-a,.727,.18,0x73716a,3,True)
        solid(rect(-62.548,11.884,67.725,2.451),.013,.444,0x837e71,3,0x66583e,True)
        for x,w in [(-87,17.83),(-65.476,22.449),(-41.116,21.184)]:
            box(x,11.822,.781,w,1.967,.779,0x476036,13,True)
            for i in range(round(w/1.854)):
                t=x-w*.5+.945+i*1.854
                height=1.09+.38*math.sin(8.2*t)
                foliage('JRBank',t,11.733+.178*math.cos(t),1.17,height,1.036,'Bush')
        for i in range(4):
            y=11.923
            x=[-94.593,-78.623,-55.967,-33.382][i]
            foliage('JRBank',x,y,1.17,3.218+.6*math.sin(x),1.263)
    else:
        for i in range(16):
            x=-94.78+i*4.225
            box(x,10.738,2.758,.109,.101,3.772,0x73766b,10,True)
            box(x,10.882,4.22,.289,.26,.187,0x575c58,10,True)
    fencePath([(-95.88,13.04),(-29.91,13.04)],1.134,3.079,0x747974,.371)
