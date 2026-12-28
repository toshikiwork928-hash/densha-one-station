"""Cross-check the ordinary entrance, the south-asset failure and Hamadera.

Pose-by-pose data are produced separately by compare.py. This table keeps
one row per trip, plus one per independent full-index render.
"""
from pathlib import Path
import argparse,csv,gzip,hashlib,json,sys
sys.dont_write_bytecode=True
from compare import read,source,FIELDS,IGNORED,CASES,FIXED,PHOTO,TERMINAL,ROOT
from exercise import parity,BROKEN,HAMADERA,MOVING

def digest(value):
    return hashlib.sha256(json.dumps(value,separators=(',',':'),sort_keys=True).encode()).hexdigest()

def ends(root,case):
    # A view from outside the rebuilt section can look INTO it. Require
    # pixel equality at the controls. Report every other frame as well.
    control={'pc-downseam':{'formation9180','cab3010','cab2600'},'pc-upseam':{'cab9890'}}[case]
    a,b=[source(root,t,case) for t in ['base','final']]
    old,new=[read(p,'stats')['stats'] for p in (a,b)]
    assert control<={r['name'] for r in new}
    for left,right in zip(old,new,strict=True):
        name=right['name']
        assert name==left['name'] and left['canonical']==right['canonical']
        pngs=[hashlib.sha256((p/(name+'.png')).read_bytes()).hexdigest() for p in (a,b)]
        same=pngs[0]==pngs[1]
        blocks=sum(v for k,v in right['draws'].items() if k.startswith('osaka-Shell_OS_'))
        if name in control:assert same and not blocks,(case,name,'outside control')
        yield [case,name,round(right['canonical'],3),right['mode'],int(name in control),blocks,
               int(same),*[r['api']['triangles'] for r in (left,right)],*pngs]

def hamadera(root,case):
    a,b=[source(root,t,case) for t in ['base','final']]
    for ref,img in zip(read(a,'stats')['stats'],read(b,'stats')['stats'],strict=True):
        view=img['name']
        hashes=[hashlib.sha256((folder/(view+'.png')).read_bytes()).hexdigest() for folder in (a,b)]
        assert ref['name']==view and hashes[0]==hashes[1]
        before,after=ref['api']['triangles'],img['api']['triangles']
        yield [case,view,img['mode'],*img['px'],img['api']['calls'],before,after,after-before,*hashes]

def timings(root,case):
    # Uncontrolled wall time from existing capture logs, including startup
    # shaders and other tasks running on the same machine. Not a benchmark.
    rows=[read(source(root,tag,case),'stats')['stats'] for tag in ('base','final')]
    for a,b in zip(*rows,strict=True):
        assert a['name']==b['name']
        values=[]
        for sample in (a,b):
            api=sample['api']
            assert 0<=api['submit']<=api['ms']
            values.extend([round(api['submit'],2),round(api['ms'],2)])
        yield [case,b['name'],*values]

def check_stages(root,before,after,cases=None):
    # The published adjacent-pair inputs and our continuous trip use
    # the same service. Check actual bracketing journey samples. These
    # are not additional renders, nor are they starts at each station.
    assert before.read_bytes()==after.read_bytes()
    choices=json.loads(before.read_text())
    names=['新今宮','天下茶屋','岸里玉出','粉浜','住吉大社','住ノ江']
    targets={'→'.join(p) for a,b in zip(names,names[1:]) for p in [(a,b),(b,a)]}
    selected=[c for c in choices if c['key'] in targets]
    assert len(choices)==94 and len(selected)==len(targets)==10
    for device,suffix in [('pc','entry'),('phone','entry'),('small','brief'),
                          ('wide','brief'),('pc','lowbrief'),('phone','midbrief')]:
        for way in ['up','down']:
            case=device+'-'+way+suffix
            if cases and case not in cases:
                if case=='pc-upentry' and 'pc-up' in cases:case='pc-up'
                else:continue
            a,b=[source(root,tag,case) for tag in ['base','final']]
            meta=read(b,'stats')['meta']
            assert read(a,'journey')==read(b,'journey')
            steps=read(b,'journey')['ticks']
            served=[r for r in selected if r['sel']['routeId']==meta['menu'][0]]
            assert len(served)==5
            for leg in served:
                assert leg['train']==meta['train'] and leg['sel']['service']==meta['service']=='local'
                assert leg['weather']==meta['env']['weather'] and leg['time']==meta['env']['timeOfDay']
                for mark,target in zip([17,50,85],leg['sample']):
                    i=next(j for j in range(1,len(steps)) if steps[j-1][0]<=target<=steps[j][0])
                    start,end=steps[i-1:i+1]
                    assert end[0]-start[0]<60
                    yield [case,meta['quality'],leg['key'],leg['sel']['routeId'],leg['sel']['stageId'],leg['train'],
                           mark,target,round(start[0],3),round(end[0],3),round(start[2],3),round(end[2],3)]

def check(root,case):
    baseline=source(root,'base',case.replace('fallback',''))
    candidate=source(root,'final',case)
    a,b=[read(p,'stats') for p in [baseline,candidate]]
    trip=read(candidate,'journey')
    assert read(baseline,'journey')==trip,case
    meta=b['meta']
    assert not (a['errors'] or a['warnings'] or b['errors'])
    for key in [*FIELDS,'qualityProbe','end']:
        assert a['meta'].get(key)==meta.get(key),(case,key)
    quality=meta.get('quality') or meta['qualityProbe']['quality']
    end=meta.get('result') or meta.get('end')
    if case not in FIXED+PHOTO:
        assert end['state']=='result' and len(trip['ticks'])>40,case
        assert len(end['stops'])==(1 if case in HAMADERA else 7 if case.endswith('seam') else 5)
    assert len(a['stats'])==len(b['stats'])>0
    matching=0
    for ref,img in zip(a['stats'],b['stats']):
        for k in (ref.keys()|img.keys())-IGNORED:
            assert ref.get(k)==img.get(k),(case,img['name'],k)
        name=img['name']+'.png'
        if (baseline/name).read_bytes()==(candidate/name).read_bytes():matching+=1
        if case in HAMADERA:
            assert ref['draws']==img['draws']
            assert ref['api']['calls']==img['api']['calls']
            # As at the two seams, retain the submitted triangle delta as
            # a separate diagnostic even when every canvas pixel matches.
            delta=img['api']['triangles']-ref['api']['triangles']
            if delta:print(case,name,'submitted triangle difference',delta)
            assert delta<=0,(case,name,'more triangles',delta)
        if case in BROKEN:
            assert not any(k.startswith(('osaka-Shell_OS_','osaka-Detail_OS_','osaka-park-')) for k in img['draws'])
            assert any(k.startswith(('North_Shell_Tile','North_Shell_Hip','North_Shell_Flat')) for k in img['draws'])
    warning=''
    downloads=[row for row in meta['downloads'] if row['file'].startswith('osaka-south')]
    filename='osaka-south'+('-lite' if quality=='low' else '')+'.glb.gz'
    assert len(downloads)==1 and downloads[0]['file']==filename
    assert downloads[0]['status']==200
    if case in HAMADERA:
        # Even this one-stop selection starts the through route, including
        # both Namba and southern Osaka. Only the latter asset is new.
        assert matching==4 and meta['route'] in ('izumisano-namba','namba-izumisano')
        for record in (a['meta'],meta):
            for model in ('hamadera.glb.gz','namba-city.glb.gz'):
                assert [d['status'] for d in record['downloads'] if d['file']==model]==[200]
        with gzip.open(ROOT/'src/world/field'/filename,'rb') as f:
            assert downloads[0]['bytes']==len(f.read())
    if case in BROKEN:
        warning,=b['warnings']
        assert warning.startswith('大阪市南部') and 'AbortError' not in warning
        assert downloads[0]['bytes']==len(b'missing kit')
        status=meta['fallback']
        assert status['osaka']==0 and status['original'] and status['namba']
    else:assert not b['warnings']
    controls=meta.get('controls',{})
    if case.endswith('entry'):
        assert [v['mode'] for v in controls['views']]==[1,2,3,4,0]
        assert controls['input']==('keyboard' if case.startswith('pc-') else 'pointer')
    links=[]
    for view in parity(case):
        m=read(candidate,view+'-parity')
        sample,=[i for i in b['stats'] if i['name']==view]
        assert m['pixels']==m['total']==m['maximum']==0
        assert m['bands'] and m['meshes']>0 and m['px']==sample['px']
        assert all(m['culled'][k]==sample['api'][k] for k in ['calls','triangles'])
        before,after=[m[k]['triangles'] for k in ['unculled','culled']]
        assert before>=after
        links.append([case,view,*m['px'],m['meshes'],before,after,before-after,m['pixels']])
    values=[case,meta['train'],quality,*meta['menu'],controls.get('input',''),len(controls.get('taps',[])),
            len(b['stats']),matching,len(links),end['steps'] if end else '',len(end['stops']) if end else '',
            len(trip['events']),len(trip['ticks']),digest(trip),digest(end) if end else '',
            downloads[0]['file'] if downloads else '',len(b['warnings'])]
    return values,links

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('cases',nargs='*')
    parser.add_argument('--out',type=Path)
    parser.add_argument('--selections',nargs=2,type=Path,metavar=('BEFORE','AFTER'))
    args=parser.parse_args()
    runs=[]
    rails=[]
    for case in args.cases or CASES+HAMADERA+BROKEN+MOVING:
        data,links=check(args.root,case)
        print(*data[:16])
        runs.append(data)
        rails.extend(links)
    print(len(runs),'trips',len(rails),'A/B renders',sum(x[7] for x in rails),'triangles saved')
    if args.out:
        args.out.mkdir(exist_ok=True,parents=True)
        output=[
            ('trips','case train quality route service from to input taps views identical_png parity steps stops events samples '
             'same_journey_sha256 same_end_sha256 kit_file warnings',runs),
            ('parity','case view width height meshes triangles_full triangles_drawn saved pixels_changed',rails)
        ]
        chosen=[c for c in TERMINAL if not args.cases or c in args.cases]
        if chosen:
            views=[row for case in chosen for row in ends(args.root,case)]
            assert len(views)==sum(23 if c=='pc-downseam' else 24 for c in chosen)
            output.append(('seams','case view s mode control building_draws identical_png triangles_before '
                           'triangles_after png_before_sha256 png_after_sha256',views))
        if not args.cases or set(HAMADERA)<=set(args.cases):
            controls=[row for case in HAMADERA for row in hamadera(args.root,case)]
            assert len(controls)==8
            output.append(('hamadera','case view mode width height same_calls triangles_before triangles_after delta '
                           'png_before_sha256 png_after_sha256',controls))
        timing_cases=PHOTO+['pc-downentry','pc-up','phone-downentry','phone-upentry']
        if not args.cases or set(timing_cases)<=set(args.cases):
            captured=[row for case in timing_cases for row in timings(args.root,case)]
            assert len(captured)==72
            output.append(('capture-time','case view base_submit_ms base_sync_ms final_submit_ms final_sync_ms',captured))
        if args.selections:
            covered=list(check_stages(args.root,*args.selections,args.cases))
            assert len(covered)==(60 if args.cases else 180)
            if args.cases:
                assert {r[0] for r in covered}=={'pc-downentry','pc-up','phone-downentry','phone-upentry'}
            output.append(('coverage','case quality leg route stage train fraction_percent target_s start_s end_s start_t end_t',covered))
        for name,head,rows in output:
            assert all(len(row)==len(head.split()) for row in rows)
            with (args.out/(name+'.csv')).open('w',newline='') as f:
                w=csv.writer(f,lineterminator='\n')
                w.writerow(head.split())
                w.writerows(rows)
