"""Pair screenshots, never include the reference photographs."""
from pathlib import Path
from PIL import Image,ImageDraw
import sys
before,after,folder=map(Path,sys.argv[1:4])
for i in map(int,sys.argv[4:]):
    for w in (960,320,393):
        pairs=[]
        for route in ('namba','namba-up'):
            for view in ('mid','arrival'):
                n=f'{i}-{route}-{w}-{view}.jpg'
                if (before/n).exists() and (after/n).exists():
                    pairs.append((n,Image.open(before/n),Image.open(after/n)))
        if not pairs: continue
        a,b=pairs[0][1].size
        image=Image.new('RGB',(2*a+2,(b+23)*len(pairs)),'#152839')
        draw=ImageDraw.Draw(image)
        for j,(name,l,r) in enumerate(pairs):
            assert l.size==r.size==(a,b)
            y=j*(b+23)
            draw.text((5,y+4),name[:-4]+'  base',fill='white')
            draw.text((a+7,y+4),'north',fill='white')
            image.paste(l,(0,y+23))
            image.paste(r,(a+2,y+23))
        image.save(folder/f'{i}-{w}.webp',quality=86)
