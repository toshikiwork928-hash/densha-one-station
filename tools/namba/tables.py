"""Summarize the verified screenshots and the two unshared timing sessions."""
import argparse
import csv
import json
import math
import os
from pathlib import Path
import statistics
from compare import compare, read, repo
from matrix import groups

poses=['origin','switch','gardens','station2']

def load(path):
    return json.loads(path.read_text())

def save(path,records):
    with path.open('w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=list(records[0]),lineterminator='\n')
        w.writeheader()
        w.writerows(records)
    print(path,len(records),'rows')

def verified(base,candidate):
    # Recompute with the same camera and field checks. Do not rely on an
    # earlier comparison remaining valid after a partial re-recording.
    result=compare(base,candidate,require_city=True)
    assert result==load(candidate/'comparison.json'),candidate
    meta,_,shots=read(candidate)
    assert 'qualityProbe' in load(base/'stats.json')['meta']
    assert meta['qualityProbe'] and not load(candidate/'stats.json')['warnings'],candidate
    assert not load(base/'stats.json')['warnings'],base
    city='namba-city'+('-lite' if meta['assetTier']=='lite' else '')+'.glb.gz'
    download,=[d for d in meta['downloads'] if d['file']==city]
    assert download['status']==200 and download['encoded']==(repo/'src/world/field'/city).stat().st_size
    return result,meta,shots,download['encoded']

def record(group,base,candidate):
    r,m,shots,compressed=verified(base,candidate)
    dimensions,={tuple(s['px']) for s in shots}
    camera=m['qualityProbe']
    return dict(group=group,case=r['id'],route=r['route'],service=r['service'],train=r['train'],
        model=r['car'],cars=r['cars'],start=m['stops'][0],finish=m['stops'][1],
        time=m['env']['timeOfDay'],weather=m['env']['weather'],intensity=m['env']['intensity'],
        quality=camera['quality'],shadow_map=camera['shadowSize'],tier=r['assetTier'],
        width=dimensions[0],height=dimensions[1],landmarks=r['landmarks'],frames=r['frames'],
        changed=r['changed'],manual_view_changes=len(r['manualCameraChanges']),
        ticks=r['ticks'],events=r['events'],city_gzip_bytes=compressed,
        mp3_200=len({a for a,s in m['assets'] if a.endswith('.mp3') and s==200}))

def stats(values):
    assert len(values)==20 and min(values)>=0 and all(math.isfinite(v) for v in values)
    return round(statistics.median(values),2),round(sorted(values)[math.ceil(.95*len(values))-1],2)

def timing(base,candidate,aggregates,raw):
    verified(base,candidate)
    frozen={}
    for folder,version in [(base,'public'),(candidate,'candidate')]:
        m,_,shots=read(folder)
        assert m['end']['state']=='result' and [s['name'] for s in shots]==poses
        for shot in shots:
            name=shot['name']
            r=load(folder/(name+'-profile.json'))
            assert r['warmup']==3
            for key in ('s','t','px'):
                assert r[key]==shot[key],(name,key)
            for key,field in [('eye','eye'),('rot','rotation')]:
                assert len(r[key])==len(shot[field])
                assert all(abs(x-y)<5.1e-6 for x,y in zip(shot[field],r[key])),(name,key)
            frame={key:r[key] for key in ('s','t','px','eye','rot','renderer')}
            assert frozen.setdefault(name,frame)==frame,(folder,name)
            q=m['qualityProbe']
            shared=dict(width=r['px'][0],height=r['px'][1],quality=q['quality'],
                shadow_map=q['shadowSize'],pose=name,build=version,calls=r['total']['calls'],
                triangles=r['total']['triangles'])
            for i,sample in enumerate(r['times'],1):
                for key in ('calls','triangles'):
                    assert sample[key]==shared[key],(folder,name,i,key)
                assert sample['ms']>=sample['submit']
                raw.append(dict(**shared,sample=i,submit_ms=round(sample['submit'],3),
                                sync_ms=round(sample['ms'],3)))
            u,v=stats([s['submit'] for s in r['times']])
            w,z=stats([s['ms'] for s in r['times']])
            aggregates.append(dict(**shared,submit_median_ms=u,submit_p95_ms=v,sync_median_ms=w,sync_p95_ms=z))
    print(candidate.name,frozen['origin']['renderer'])

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('directory',type=Path)
    p.add_argument('--reference',default='public')
    p.add_argument('--tag',default='candidate')
    p.add_argument('--table',choices=['frames','render','both'],default='both')
    args=p.parse_args()
    assert args.reference!=args.tag
    root=Path(os.environ.get('QA_OUT','out/namba'))
    ref,tag=root/args.reference,root/args.tag
    d=args.directory
    d.mkdir(parents=True,exist_ok=True)
    if args.table!='render':
        rows=[record(group,ref/key,tag/key) for group in ['entry','ride','front','crossings','roof','reduced','fixed']
              for key in groups[group]]
        assert len({r['case'] for r in rows})==len(rows)
        save(d/'frames.csv',rows)
    if args.table!='frames':
        summary=[]
        raw=[]
        for key in groups['timing']:
            timing(ref/key,tag/key,summary,raw)
        save(d/'render.csv',summary)
        save(d/'render-times.csv',raw)

if __name__=='__main__':
    main()
