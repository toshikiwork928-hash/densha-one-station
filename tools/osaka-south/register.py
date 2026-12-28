"""Measure the projected rail positions in the live comparison cameras.

The manual points use the dimensions of the linked photographs. No
photographic pixels or machine inference are used for the reference rows.
The track is fixed in all revisions, so this measures camera registration,
not an improvement in track alignment.
"""
from pathlib import Path
import argparse,csv,json,math,statistics,sys
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'namba'))
from projection import camera_vector,pixel,section

def register(calibration,stats):
    poses=json.loads(calibration.read_text())['poses']
    start=poses[0][0]
    def position(s,l,y):
        _,x,h,z,rx,rz,_=poses[s-start]
        return x+rx*l,h+y,z+rz*l
    cases=json.loads((HERE/'sightlines.json').read_text())
    lens={row[0]:row[1:] for row in json.loads((HERE/'lens.json').read_text())}
    cameras={row['name']:row for row in stats['stats']}
    for info in cases:
        name=info['name']
        camera=cameras[name]
        assert camera['mode']=='fixed' and camera['px']==[900,600] and not camera.get('shift')
        eye,aim,fov=lens[name]
        assert camera['fov']==fov
        assert math.dist(camera['eye'],position(*eye))<.00002
        assert math.dist(camera['aim'],position(*aim))<.00002
        sign=1 if aim[0]>eye[0] else -1
        paths=[]
        for side in (-.535,.535):
            pts=[]
            for s in range(eye[0]+sign,eye[0]+sign*457,sign):
                if info['axis'] not in poses[s-start][6]:break
                pts.append(position(s,poses[s-start][6][info['axis']]+side*sign,.38))
            paths.append(pts)
        assert info['size'][0]==600
        # Preserve the photograph aspect ratio. Crop or pad equally at
        # top and bottom to obtain the 600 by 400 reference coordinates.
        crop=(info['size'][1]-400)/2
        info['contours']=[[[x,y-crop] for x,y in line] for line in info['lines']]
        measurements=[]
        for y,left,right in info['rails']:
            for i,x in enumerate((left,right)):
                if x is None:continue
                row=(y-crop)*1.5
                candidates=list(section(camera,paths[i],row))
                assert candidates,(name,y,i)
                model=candidates[0]/1.5
                measurements.append([y-crop,i,x,round(model,3),round(model-x,3)])
        errors=[abs(m[4]) for m in measurements]
        yield dict(info,measurements=measurements,points=len(errors),
                   mean=round(statistics.mean(errors),2),worst=round(max(errors),2),
                   eye=eye,aim=aim,fov=fov)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('calibration',type=Path)
    parser.add_argument('folders',nargs='+',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    first=None
    for folder in args.folders:
        src=json.loads((folder/'stats.json').read_text())
        result=list(register(args.calibration,src))
        assert first is None or result==first
        first=result
        for d in result:print(folder.parent.name,d['name'],d['points'],d['mean'],d['worst'])
    if args.output:
        with args.output.open('w',newline='') as fp:
            output=csv.writer(fp,lineterminator='\n')
            output.writerow(['view','source','axis','y','side','observed_x','simulated_x','difference_px'])
            for d in first:
                for y,i,x,sim,error in d['measurements']:
                    output.writerow([d['name'],d['file']+'.jpg',d['axis'],y,['left','right'][i],x,sim,error])
