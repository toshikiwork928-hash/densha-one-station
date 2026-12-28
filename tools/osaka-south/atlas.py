"""Small, track-relative diagrams for the review. No background map images.

Use the same lots as density.py. Only streets actually registered by
each scene assembly are shown. Centre lines are for orientation only.
"""
from pathlib import Path
import json

ROOT=Path(__file__).resolve().parents[2]

def load(path):
    return json.loads(path.read_text())

def roads(data):
    assert data['roadFormat']==2
    links=[]
    for lane in data['lanes']:
        path=[]
        for s,l in lane['points']:
            pt=[round(s,1),round(l,1)]
            if not path or pt!=path[-1]:path.append(pt)
        if len(path)>1:
            links.append([lane['w'],min(p[0] for p in path),max(p[0] for p in path),path])
    return links

def neighbourhood(root):
    parks=[]
    for kind,pts in load(ROOT/'src/data/osm/namba.json')['areas']:
        if kind!='park':continue
        if max(pts[::2])<3210 or min(pts[::2])>8510:continue
        if min(pts[1::2])>120 or max(pts[1::2])<-110:continue
        parks.append(list(zip(pts[::2],pts[1::2])))
    assert any(5200<min(x[0] for x in path)<5210 for path in parks)
    tracks={}
    for s,*_,axes in load(root/'calibration.json')['poses']:
        if s%4 or not 2960<=s<=8720:continue
        for name,l in axes.items():
            paths=tracks.setdefault(name,[])
            if not paths or paths[-1][-1][0]<s-4:paths.append([])
            paths[-1].append([s,round(l,2)])
    rails=[p for sections in tracks.values() for p in sections if len(p)>1]
    plan=load(ROOT/'src/world/field/osaka-south-lots.json')
    after=[[s,l,round(w-.085,3),round(d-.085,3),a,h] for s,l,w,d,a,turn,h,index in plan['sites']]
    diagrams={'after':after,'parks':parks,'rails':rails}
    for key,id in [('down','namba-izumisano'),('up','izumisano-namba')]:
        ref=load(root/'density'/(id+'-pc.json'))
        candidate=load(root/'atlas'/(id+'-pc.json'))
        assert ref['id']==candidate['id']==id and ref['replaced']==candidate['replaced']
        assert len(candidate['lanes'])==len(ref['lanes'])+6
        assert sum(n for k,n in candidate['models'].items() if k.startswith('osaka-Shell_OS_'))==len(after)
        before=[[round(x,3) for x in r[:5]] for r in ref['replaced']]
        diagrams[key]={'before':before,'roads':[roads(t) for t in [ref,candidate]]}
    return diagrams

if __name__=='__main__':
    import sys
    result=neighbourhood(Path(sys.argv[1]))
    print('replaced',len(result['down']['before']),len(result['up']['before']),'lots',len(result['after']),
          'parks',len(result['parks']),'axes',len(result['rails']))
