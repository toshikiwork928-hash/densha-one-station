"""Check every grouped detection, including count, min distance and height.

The original Namba platform band is a *secondary* diagnostic. A new
detection fails the comparison even if it is inside that platform band.
"""
from pathlib import Path
from collections import Counter
import argparse,csv,hashlib,json
from results import ROUTES

def hit_keys(rows):
    return Counter(json.dumps(row,sort_keys=True,separators=(',',':'),ensure_ascii=False) for row in rows)

def signature(rows):
    return hashlib.sha256(('\n'.join(sorted(rows.elements()))+'\n').encode()).hexdigest()

def outside(row):
    return row['minD']<1.51 or row['h1']>1.14

def compare(base,candidate,routes):
    for route in routes:
        mode='airport' if route.startswith('airport-') else 'local'
        for q in ['pc','low']:
            name=f'{route}-{mode}-{q}-rail.json'
            before,after=[json.loads((p/name).read_text()) for p in [base,candidate]]
            assert after['points'] and after['tris']
            groups=[]
            for which in ['hits','selected']:
                old,new=hit_keys(before[which]),hit_keys(after[which])
                if old!=new:
                    raise AssertionError((name,which,'added',list((new-old).elements())[:5],
                                          'removed',list((old-new).elements())[:5]))
                unusual=[r for r in after[which] if outside(r)]
                if which=='selected':
                    assert not unusual,(name,unusual[:4])
                    assert new.total() and not any('osaka-' in r['obj'] for r in after[which])
                print(name,which,new.total(),'outside platform band',len(unusual))
                groups.extend([new.total(),len(unusual),signature(new)])
            yield [route,mode,q,before['tris'],after['tris'],before['points'],after['points'],*groups]
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('base',type=Path)
    p.add_argument('candidate',type=Path)
    p.add_argument('--out',type=Path)
    p.add_argument('--routes',nargs='+',choices=ROUTES)
    args=p.parse_args()
    data=list(compare(args.base,args.candidate,args.routes or ROUTES))
    if args.out:
        with args.out.open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n')
            w.writerow(('route service quality triangles_before triangles_after points_before points_after '
                        'same_groups outside_band same_sha256 same_local_groups local_outside_band local_same_sha256').split())
            w.writerows(data)
