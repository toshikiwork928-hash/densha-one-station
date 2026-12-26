"""Report differences, not a visual quality score. Pass four capture directories."""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import csv,sys
old,new,rev,candidate,boards=map(Path,sys.argv[1:])
out=Path('docs/north/finish')
with (out/'frames.csv').open('w') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['section','view','pixelWidth','pixelHeight','meanAbsoluteDifference','fractionOver12'])
 for i in range(8):
  for key in ['960','320','393','arrival','mid']:
   down=key in ['arrival','mid']
   name=f'{i}-namba-up-320-{key}.jpg' if down else f'{i}-{key}.jpg'
   a,b=[Image.open(p/name).convert('RGB') for p in ((rev,candidate) if down else (old,new))]
   assert a.size==b.size
   diff=ImageChops.difference(a,b).convert('L')
   mean=ImageStat.Stat(diff).mean[0]
   frac=sum(diff.histogram()[13:])/(a.width*a.height)
   w.writerow([i+1,key,*a.size,round(mean,3),round(frac,4)])
   if frac<.01:print('Inspect',name,frac)
for key in ['960','320','393','down']:
 a=Image.open(boards/f'Osaka-{key}.jpg')
 a.save(out/f'Osaka-{key}.webp',quality=88)
