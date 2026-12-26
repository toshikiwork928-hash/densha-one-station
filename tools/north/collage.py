"""Arrange close-ups in pairs. The left image is always the control."""
import sys
from pathlib import Path
from PIL import Image
src,dest=map(Path,sys.argv[1:])
names=['entry','east'] if (src/'base-east.jpg').exists() else ['Shichido','Suminoe','Sumiyoshitaisha','Kohama','Kishinosatotamade','Tengachaya','Shinimamiya','Namba']
sheet=Image.new('RGB',(1602,452*len(names)),'#182938')
for row,name in enumerate(names):
    for col,tag in enumerate(('base','north')):
        im=Image.open(src/f'{tag}-{name}.jpg')
        assert im.size==(800,450)
        sheet.paste(im,(802*col,row*452))
sheet.save(dest,quality=87)
