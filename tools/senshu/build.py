"""Use the same Hamadera atlas, contact bake and Osaka apartment parcels."""
from pathlib import Path
kit=(Path(__file__).resolve().parents[1]/'north/finish.py').read_text()
exec(kit[:kit.index('for fine in [False,True]:')])
asset='senshu-mid'

def awning(color,wood):
 # 4 m cassette. Beam and post cross-sections remain open at either end.
 if not fine:
  for side in [-1,1]:
   box(side*1.125,0,-.223,2.01,3.97,.064,0xb7ae96 if wood else 0xdedfd7,2 if wood else 3)
   box(side*2.206,0,-.364,.144,3.998,.152,color,10)
   box(side*2.265,0,-.445,.109,3.997,.026,0xf2ede1,10)
   box(side*2.214,0,-.287,.15,3.997,.029,0x494944,10)
   box(side*1.32,0,-.308,.16,3.91,.106,0x746553 if wood else 0x798584,10)
   box(side*1.32,0,-.388,.117,2.44,.054,0xfff3da,7)
  for y in [-1.85,1.85]:
   box(0,y,-.292,4.22,.099,.071,color,10)
 else:
  for side in [-1,1]:
   for j in range(1,7):box(side*j*.292,0,-.26,.027,3.95,.012,0x655849 if wood else 0x858480,10)
   for y in [-1.52,1.52]:
    beam((side*1.62,y,-.26),(side*2.166,y,-.431),.055,.049,color)
    box(side*2.286,y,-.362,.036,.079,.14,0x5f6664,10)

def river():
 if not fine:
  box(.1,0,.806,.055,2.448,.066,0x65787a,10)
  box(.1,0,.557,.196,2.498,.046,0x8d9b99,10)
  box(.266,0,.293,.035,2.488,.499,0x668081,10)
  for h in [.09,.51]:box(.307,0,h,.064,2.498,.044,0x9baba3,10)
  for y in [-1.19,0,1.19]:
   box(.313,y,.302,.067,.068,.379,0x587174,10)
   box(.1,y,.686,.039,.039,.197,0x6e888b,10)
  box(-.046,0,-.284,.095,2.493,1.52,0x566e70,10)
  for h in [-1.04,.431]:box(-.14,0,h,.203,2.49,.07,0x91a3a4,10)
  box(-.132,0,-.295,.18,.085,1.397,0x4b5a58,10)
 else:
  for y in [-1.08,1.08]:
   for h in [.186,.32,.421]:box(.299,y,h,.034,.064,.054,0xb7c2bd,10)
  for j in [-2,-1,1,2]:
   box(.1,j*.39,.817,.029,.029,.46,0x6d8584,10)
  box(.353,0,.402,.019,.124,.08,0xe9bb5b,10)

def border():
 # Porous concrete drain, precast uprights, hedge set back from the curb.
 if not fine:
  box(0,0,.014,1.17,3.96,.052,0x837d6c,3)
  for x in [-.53,.21,.52]:box(x,0,.089,.101,3.98,.153,0xc3bbaa,1)
  box(.366,0,.069,.209,3.965,.059,0x555958,10)
  rng=random.Random(615)
  for i in range(5):
   shrub(-.15,(i-2)*.761,.342+.033*(i%3),.348+.024*(i%2),rng)
 else:
  for j in range(-11,12):box(.369,j*.17,.108,.212,.042,.023,0x969d97,10)

def garden():
 # Culvert-side garden return, low masonry and planting soil with rooting shadow.
 if not fine:
  box(0,0,.015,4.16,3.96,.074,0x928b75,9)
  box(-.38,0,.064,3.21,3.87,.034,0x777546,5)
  box(1.67,0,.077,.776,3.96,.056,0xbfb9a8,3)
  for y in [-1.23,0,1.23]:box(1.67,y,.109,.76,.028,.011,0x6a675c,10)
  for i in range(2):
   for j in range(5):box(1.17,(j-2)*.785,.165+i*.196,.16,.772,.19,0xaaa699 if (i+j)%2 else 0x9f9b91,3)
  box(1.17,0,.483,.218,3.942,.065,0xcec9ba,1)
  rng=random.Random(199)
  for x,y,r in [(.37,-1.14,.67),(.51,.32,.48),(.46,1.33,.53),(-1.17,1.18,.68)]:
   shrub(x,y,r*.78+.084,r,rng)
  box(-.84,-.49,.087,1.64,1.76,.01,0x595334,9)
  beam((-.84,-.49,.08),(-.96,-.48,1.74),.159,.157,0x604938,9)
  for j in range(5):
   x=-.84+.48*math.cos(j*1.2566);y=-.49+.48*math.sin(j*1.2566)
   beam((-.93,-.49,.81),(x,y,1.79),.075,.069,0x594a38,9)
   shrub(x,y,1.84+.1*(j%3),.663,rng)
  shrub(-.82,-.54,2.54,.65,rng)
 else:
  for i in range(8):box(1.335,(i-3.5)*.49,.113,.078,.047,.024,0x796e62,10)

for fine in [False,True]:
 for i,(name,func) in enumerate([('Ash',lambda:awning(0x657367,True)),('Ivory',lambda:awning(0xd0c4ab,True)),('Enamel',lambda:awning(0x577186,False)),('River',river),('Border',border),('Wall',parapet),('Shin',lambda:lining(True)),('Garden',garden)]):
  begin(name);local(i*48);func()
 for j,row in enumerate([('Flat',138,9,10,3,'flat'),('Court',141,11,17,3,'apt'),('Estate',153,13,22,5,'apt'),('Tower',159,15,20,8,'apt'),('Arcade',172,18,38,4,'flat'),('Office',181,14,20,6,'flat'),('High',184,19,22,11,'flat')]):
  site(row[0],10+j,*row[1:])
exec(kit[kit.index('# Restore local coordinates'):])
