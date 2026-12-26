"""Original branch masks. Run from project root with Python 3 + Pillow."""
from pathlib import Path
from PIL import Image,ImageDraw
from math import cos,sin,pi
from random import Random

for fir in [False,True]:
 rng=Random(238+fir);u=rng.uniform
 img=Image.new('RGBA',(512,768 if fir else 512),(61,91,46,0))
 pen=ImageDraw.Draw(img)
 H=img.height
 def green(a):
  rgb=(66,101,66) if fir else (92,117,53)
  return tuple(int(x*a) for x in rgb)
 pen.polygon([(249,H),(262,H),(258,74),(256,35)],(88,68,51))
 for j in range(86 if fir else 53):
  t=j/(85 if fir else 52)
  a=j*2.4
  x=256+cos(a)*(194*(1-t)**.58 if fir else 158*(1-t**3)**.7)*u(.64,1.09)
  y=(.79-.755*t)*H if fir else 337-243*t+u(-30,30)
  extent=(47-38*t if fir else 72-21*t)*u(.73,1.12)
  sy=min(H-18,y+u(-46,24)+60*t) if fir else 427-t*238
  pen.line([(256,sy),(x,y)],fill=(69,58,41),width=3)
  # Clustered sprays, dark within the crown, lighter across growing tips.
  tone=u(.57,1.04)+t*.23
  for k in range(13):
   f=u(.15,1.12)
   if fir:
    px=256+(x-256)*f;py=sy+(y-sy)*f
   else:
    px=x+extent*cos(k*2.4)*f;py=y+extent*sin(k*2.4)*f
   r=extent*u(.41,.91)
   shade=tone*u(.68,1.19)
   pen.ellipse((px-r*.76,py-r*.82,px+r*.76,py+r*.82),fill=green(shade*.81))
   for n in range(76):
    b=u(0,pi*2);d=r*u(.22,1.37)
    q=px+cos(b)*d;h=py+sin(b)*d
    color=green(shade*u(.8,1.18)*(.99-.3*sin(b)))
    if fir:
     w=u(1,4);length=u(5,18)*(1-.65*t)
     pen.polygon([(q-w,h),(q+w,h+1),(q+cos(b)*length,h+sin(b)*length+length*.53)],color)
    else:
     w=u(2,7)
     pen.ellipse((q-w,h-w*.74,q+w,h+w*.74),fill=color)
 img=img.resize((256,H//2),Image.Resampling.LANCZOS)
 img.save(Path('src/world/field')/('koya-fir.webp' if fir else 'koya-oak.webp'),quality=89,method=6)
