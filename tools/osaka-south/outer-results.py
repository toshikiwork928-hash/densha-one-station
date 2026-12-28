"""Check geometry and vertex attributes of the two control discs before culling."""
import argparse,csv,hashlib,json
from pathlib import Path
from results import ROUTES

def controls(base,new,route,q):
    kind='airport' if route.startswith('airport-') else 'local'
    name=f'{route}-{kind}-{q}-outer.json'
    left,right=[json.loads((p/name).read_text()) for p in [base,new]]
    assert len(left)==len(right)==2
    for s,a,b in zip([2400,9300],left,right):
        assert a['s']==b['s']==s and a['radius']==b['radius']==650
        assert a['closest']>a['radius'] and a['total']>100000
        if a!=b:
            x,y=[{k:detail for k,*detail in page['summary']} for page in [a,b]]
            changes=[(k,x.get(k,[0])[0],y.get(k,[0])[0]) for k in sorted(x.keys()|y.keys())
                     if x.get(k)!=y.get(k)]
            raise AssertionError((name,s,changes))
        assert a['total']==sum(row[1] for row in a['summary'])
        signature=hashlib.sha256(json.dumps(a['summary'],separators=(',',':')).encode()).hexdigest()
        print(name,s,a['total'],'same triangles and attributes across',len(a['summary']),'groups')
        meshes=sum(row[4] for row in a['summary'])
        yield [route,q,s,a['radius'],round(a['closest'],2),len(a['summary']),meshes,a['total'],signature]

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('base',type=Path)
    p.add_argument('new',type=Path)
    p.add_argument('--routes',nargs='+',choices=ROUTES)
    p.add_argument('--quality',choices=['pc','low'])
    p.add_argument('--out',type=Path)
    args=p.parse_args()
    rows=[r for route in args.routes or ROUTES for q in ([args.quality] if args.quality else ['pc','low'])
          for r in controls(args.base,args.new,route,q)]
    if args.out:
        with args.out.open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n')
            w.writerow('route quality s radius_m work_axis_min_m groups meshes same_triangles same_sha256'.split())
            w.writerows(rows)
