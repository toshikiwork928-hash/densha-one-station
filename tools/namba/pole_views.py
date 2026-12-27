"""Flag every full PC capture that could see a modified utility-pole group.

Only fixed shots may be reused. The recording's own camera coordinates
are checked against BOTH assemblies. A changed group includes the incoming
wire from the previous pole, even where that pole belongs to another group.
"""
from collections import defaultdict
from pathlib import Path
import argparse,json,math,csv


def groups(path,old):
    data=json.loads(path.read_text())
    rows=data['poleRows']
    result=defaultdict(list)
    for i,row in enumerate(rows):
        s,l,x,y,z,yaw,prev=row[:7]
        if prev is None and (i==len(rows)-1 or rows[i+1][6] is None):continue
        if prev is not None:assert rows[i-1][0]==prev
        variant=i if old else row[7]
        result[math.floor(s/220)].append((row[:7],variant%4,rows[i-1][:6] if prev is not None else None))
    return result


def changed(before,after,route):
    old=groups(before/(route+'-before-pc.json.poles'),True)
    new=groups(after/(route+'-check-pc.json.poles'),False)
    envelopes=[]
    for key in set(old)|set(new):
        if new[key]==old[key]:continue
        for entries in [old[key],new[key]]:
            if not entries:continue
            coords=[p[2:5] for center,_,previous in entries for p in (center,previous) if p is not None]
            # The largest arms are 1.78 m and the poles are 10.8 m high.
            # Bound all shafts, boxes, insulators and wires, with spare room.
            lo=[min(p[i]for p in coords)-3 for i in range(3)]
            hi=[max(p[i]for p in coords)+pad for i,pad in enumerate((3,14,3))]
            envelopes.append((lo,hi,math.dist(lo,hi)/2))
    assert envelopes
    return envelopes


def gap(eye,bounds):
    lo,hi,r=bounds
    # Every possible Three.js sphere centre is inside this larger box.
    # Use the nearest point in that box, then subtract a bound on its radius.
    return math.dist(eye,[max(p,min(q,x)) for x,p,q in zip(eye,lo,hi)])-r-230


def inspect(before,after,recordings):
    cache={}
    for path in sorted(recordings.glob('*/stats.json')):
        data=json.loads(path.read_text())
        route=data['meta']['route']
        key=path.parent.name
        if 'fixed' not in key:continue
        if route not in cache:cache[route]=changed(before,after,route)
        assert not any('hamadera-lite.glb.gz' in str(a) for a in data['meta']['assets'])
        rows=data['stats']
        assert all(q['mode']in ('fixed','map') for q in rows)
        dist,label=min((min(gap(q['eye'],b) for b in cache[route]),q['name'])for q in rows)
        yield dict(case=key,route=route,frames=len(rows),min_bound_m=round(dist,2),
                   nearest=label,repeat=dist<.5)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for path in ('before','after','recordings'):parser.add_argument(path,type=Path)
    parser.add_argument('--csv',type=Path)
    args=parser.parse_args()
    rows=list(inspect(args.before,args.after,args.recordings))
    for row in rows:print(row['case'],row['min_bound_m'],row['nearest'],row['repeat'])
    assert rows and __debug__
    if args.csv:
        with args.csv.open('w',encoding='utf-8',newline='')as f:
            w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
            w.writeheader();w.writerows(rows)
