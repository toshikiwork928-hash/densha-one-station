"""Match the 4:3 crop to independently fitted photos. Draw only our game frames and sampled points."""
import base64
import json
from pathlib import Path
from sys import argv
from photo_poses import compare,WITHHELD

def overlay(root):
    result=compare(root)
    out=root/'elevations'
    out.mkdir(parents=True,exist_ok=True)
    for key,name in [('ta','忠岡'),('io','和泉大宮'),('ky','孝子')]:
        info=result[key]['independent']
        width,height=info['photoPixels']
        tested={index for a,b,_ in WITHHELD[key] for index in (a,b)}
        uri=base64.b64encode((root/'anchors'/(key+'-anchors.webp')).read_bytes()).decode()
        # The image extends past both sides of the viewport. Account for
        # the game's 1152:684 frame exactly. Do not stretch either axis.
        wide=height*1152/684
        frame=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
               f'viewBox="0 0 {width} {height}" overflow="hidden" role="img">',
               f'<title>{name}　写真で読んだ位置とゲーム内の対応点</title>',
               f'<image x="{(width-wide)/2}" y="0" width="{wide}" height="{height}" '
               f'href="data:image/webp;base64,{uri}"/>']
        for i,(u,v,x,y) in enumerate(info['projected']):
            scale=height/600
            ink='#ffcb55' if i in tested else '#f5f7f8'
            s=3.35*scale
            frame.append(f'<g stroke="#182738" stroke-width="{1.7*scale}" fill="none">'
                         f'<title>点 {i+1}　写真 ({u}, {v})　ゲーム ({x}, {y})</title>'
                         f'<path d="M{u} {v}L{x} {y}" stroke-width="{4.5*scale}"/>'
                         f'<path d="M{u} {v}L{x} {y}" stroke="{ink}"/>'
                         f'<circle cx="{u}" cy="{v}" r="{s*1.5}" fill="{ink}"/>'
                         f'<rect x="{x-s}" y="{y-s}" width="{2*s}" height="{2*s}" fill="#41dfd2"/></g>')
        frame.append('</svg>')
        (out/(key+'-points.svg')).write_text('\n'.join(frame)+'\n')
        print(name,len(info['projected']),len(tested),info['withheld'])

if __name__=='__main__':
    overlay(Path(argv[1]))
