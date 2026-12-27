"""Compare moving journeys and supplementary field shots after run.py.

Example: python3 tools/namba/compare.py out/namba/base/pc-down out/namba/next/pc-down
For the fixed scenes only, additional reference folders may be appended.
No images or recordings are modified.
"""
import argparse, hashlib, json, math, shutil, struct, subprocess, tempfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
if not __debug__:
    raise RuntimeError('Run with Python assertions enabled')
route_keys = ('route','train','service','from','destination','car','cars','start','startClock',
              'timeOfDay','env','camera','shadows','assetTier','expectedQuality','stations','stops','menu','version','case','end')
pose_keys = ('mode','realMode','cameraMode','s','v','t','clock','doors','env','eye','direction',
             'fov','rotation','exposure','px','canonical','targets','up','meters','aim','shift',
             'head','offset')

def equal(a,b,label):
    if a!=b:
        raise AssertionError(f'{label} differs. Reference {str(a)[:212]}, candidate {str(b)[:212]}')

def png(path,dimensions):
    b=path.read_bytes()
    assert b[:8]==b'\x89PNG\r\n\x1a\n',path
    equal(list(struct.unpack('>II',b[16:24])),dimensions,path)
    return hashlib.sha256(b).hexdigest()

def phone_stop(meta,rows):
    # Guard against two otherwise identical runs both missing image 8.
    equal((meta['route'],meta['service'],meta['train'],meta['cars'],meta['destination']),
          ('namba-izumisano','southern','0509',8,'和歌山市'),'phone service')
    row=rows[-1]
    equal((row['name'],row['mode'],row['realMode'],row['cameraMode'],row['px']),
          ('station2',3,3,'outside',[412,794]),'phone camera')
    equal((row['v'],row['doors'],int(row['clock'])),(0,'open',9*3600+47*60+19),'phone HUD')
    station=meta['stations'][1]
    stop=meta['end']['stops'][0]
    equal((station[0],stop['index'],stop['notchAtStop']),('新今宮',1,-4),'phone stop')
    error=row['s']-station[1]
    assert abs(error-stop['err'])<.0001 and round(error,2)==2.40,error

def read(path):
    result=json.loads((path/'stats.json').read_text())
    journey=json.loads((path/'journey.json').read_text())
    equal(result['errors'],[],path)
    rows=result['stats']
    meta=result['meta']
    expected=('なんば構内の近景' if 'fallback' in meta['case'] else
              '浜寺の近景を読み込めないため' if meta['case']=='upwithouttramfixed' else None)
    for warning in result['warnings']:
        assert expected and expected in warning and 'AbortError' not in warning,(path,warning)
    assert rows and meta['train'] and meta['car'] and meta['service'],path
    assert len(set(r['name']for r in rows))==len(rows)
    equal([s[1]for s in meta['shots']],[r['name']for r in rows],f'{path} complete')
    audio={a:s for a,s in meta['assets'] if a.endswith('.mp3')}
    assert len(audio)==5 and set(audio.values())=={200},(path,audio)
    # mobileDisplay() disables dynamic shadows on a narrow screen even
    # with full-size assets. Check both independently. Derive the actual
    # asset tier from successful requests, never a settings preference.
    assets={a for a,s in meta['assets']if s==200}
    lite='hamadera-lite.glb.gz' in assets
    meta['assetTier']='lite' if lite else 'full'
    suffix=('-lite' if lite else '')+'.glb.gz'
    for key in ('hamadera','garden-trees','north-city','namba-city'):
        found={a for a in assets if a.startswith(key) and a.endswith('.glb.gz')}
        if found or key in ('hamadera','garden-trees'):
            equal(found,{key+suffix},(path,key))
    assert not (lite and meta['shadows']),path
    # Archives predating the probe include the case and actual GLBs and
    # shadows. New captures also check the active setting and shadow map.
    quality='high' if 'high' in meta['case'] else 'low' if lite else 'mid'
    meta['expectedQuality']=quality
    if 'qualityProbe' in meta:
        probe=meta['qualityProbe']
        equal(probe['quality'],quality,(path,'quality'))
        equal(probe['shadows'],meta['shadows'],(path,'shadows'))
        size={'low':0,'mid':1024,'high':2048}[quality] if meta['shadows'] else 0
        equal(probe['shadowSize'],size,(path,'shadow map'))
        equal(probe['dpr'],1,(path,'display scale'))
        equal(probe['ratio'],1,(path,'native ratio'))
    if meta['end'] is not None:
        equal(meta['end']['state'],'result',path)
        assert journey['ticks'] and journey['events'],path
    if meta['case']=='downphoto8':phone_stop(meta,rows)
    return meta,journey,rows

def check_pose(row,path):
    name=row['name']
    assert row['lost'] is False and row['api']['calls']>0 and row['api']['triangles']>0,(path,name)
    assert row['targets'] and all(math.isfinite(x)for v in row['targets'].values()for x in v),(path,name)
    d=row['direction']
    assert abs(math.hypot(*d)-1)<.00002 and abs(math.hypot(*row['rotation'])-1)<.00002,(path,name)
    if row['mode'] in ('fixed','map'):
        assert row['aim'] and row['cameraMode']=='outside',(path,name)
        delta=[a-p for a,p in zip(row['aim'],row['eye'])]
        dist=math.hypot(*delta)
        assert dist>0,(path,name,'aim')
        target=[k/dist for k in delta]
        # Matrix4.lookAt tilts the line of sight by 0.0001 when the
        # requested vertical view is parallel to the default up vector.
        if target[0]==0 and target[2]==0 and row['up']==[0,1,0]:
            target[2]=-.0001
        assert math.dist(d,target)<.00004,(path,name,'aim')
        return
    equal(row['mode'],row['realMode'],(name,'requested/observed camera'))
    eye=row['eye']
    head=row['head']
    dist=math.dist(eye,head)
    assert abs(dist-row['offset'])<.00003,(path,name,dist)
    if row['mode']==0:
        assert 0<dist<7 and row['cameraMode']=='cab',(path,name,dist)
    else:
        # A changing chainage with an old camera is a failed photograph.
        # Require the actual train to remain near and in front of it.
        cosine=sum((h-e)*a for h,e,a in zip(head,eye,d))/dist
        assert row['cameraMode']=='outside' and dist<210 and cosine>.88,(name,dist,cosine)

def common_format(path,target,meta,journey,rows):
    # The common checker accepts camera names rather than numeric codes,
    # a per-frame journey array and a single PNG for each sample. For
    # every shot use an actual recorded tick, never synthetic interpolation.
    # The original full tick and event logs are compared separately.
    target.mkdir()
    samples=[]
    captures=[]
    for row in rows:
        point=[row['s'],row['v'],row['t']]
        saved=next(t for t in journey['ticks'] if t[:3]==point and t[5]==row['doors'])
        s,v,t,n,mode,door,goal,ats=saved[:8]
        cam=row['cameraMode']+'-'+str(row['realMode'])
        samples.append(dict(s=s,v=v,t=t,n=n,mode=mode,door=door,cam=cam,ats=ats,goal=goal))
        captures.append(dict(row,mode=cam))
        shutil.copyfile(path/(row['name']+'.png'),target/(row['name']+'.png'))
    (target/'journey.json').write_text(json.dumps(samples))
    (target/'stats.json').write_text(json.dumps(dict(meta=meta,stats=captures,errors=[])))

def compare_controls(a,b):
    # Manual probes at departure include the two cameras that were moved
    # clear of the soffit. They are reported separately, never used as a
    # same-pose pair. Their train, meter readings and camera index must match.
    if 'entry' not in a['case']:return []
    before,after=a['controls'],b['controls']
    for controls in (before,after):
        equal([v['mode']for v in controls['views']],[1,2,3,4,0],'manual camera cycle')
        assert controls['replay']['mode']=='replay' and not controls['replay']['lost']
    for k in ['initial','closed','moved','coast','brake','taps','input','replay']:
        equal(before[k],after[k],('manual',k))
    changes=[]
    for x,y in zip(before['views'],after['views']):
        if x==y:continue
        if a['route']!='namba-izumisano' or x['mode'] not in (1,2):
            equal(x,y,('other view',x['mode']))
        keep=lambda v:{k:t for k,t in v.items() if k not in ('eye','direction')}
        equal(keep(x),keep(y),('manual state',x['mode']))
        for v in (x,y):
            assert all(math.isfinite(t) for t in v['eye']+v['direction'])
            assert abs(math.hypot(*v['direction'])-1)<.00002
        changes.append(dict(mode=x['mode'],camera=[x['eye'],y['eye']],direction=[x['direction'],y['direction']]))
    return changes

def hamadera_parts(meta,rows):
    # TOP resolves this one stop to a through route. Its Namba file can be
    # resident, but none of the terminal meshes should reach this camera.
    reverse='return' in meta.get('case','')
    field=reverse or 'forward' in meta.get('case','')
    equal(meta['stops'],['諏訪ノ森','浜寺公園'] if reverse else ['浜寺公園','諏訪ノ森'],'control stations')
    if field:
        expected=['origin','crossing','ham','bridge'] if reverse else ['origin','bridge','crossing','ham']
        equal([r['name'] for r in rows],expected,'order along the line')
        assert all(a['s']<b['s'] for a,b in zip(rows,rows[1:]))
        for row,(mark,name,mode) in zip(rows,meta['shots']):
            # The player moves for two warm-up ticks and the captured frame.
            assert 0<=row['s']-meta['start']-mark<6,(name,row['s'],mark)
            equal(row['mode'],mode,name)
            anchor={'bridge':'阪堺跨線橋','crossing':'諏訪ノ森3号踏切'}.get(name)
            if anchor:
                assert mode==0 and all(-1<z<1 for z in row['targets'][anchor]),(name,row['targets'])
    out={}
    for row in rows:
        drawn=row['draws']
        assert not any(k.startswith(('North_Shell_NM_','North_Detail_NM_')) for k in drawn),row['name']
        parts={k:n for k,n in drawn.items() if k.startswith(('Shell_','Detail_'))}
        # A northbound cab looking at the crossing faces away from the
        # bridge, so a submitted bridge mesh is only mandatory at its approach.
        if not field or row['name']=='bridge':
            assert parts.get('Shell_Bridge'),row['name']
        assert any(k.startswith('Shell_Blocks') for k in parts),row['name']
        equal(any(k.startswith('Detail_') for k in parts),meta['assetTier']=='full','Hamadera detail')
        out[row['name']]=parts
    return out

def compare(ref,after,extra=(),require_city=False,subset=False):
    am,aj,rows=read(ref)
    bm,bj,newrows=read(after)
    if require_city:
        assert any(a.startswith('namba-city') and s==200 for a,s in bm['assets']),after
        if 'hamadera' not in bm['case']:
            lamps=bm['shinLighting']
            equal((lamps['covers'],lamps['pools'],lamps['bulbs']),(36,36,0),'shelter lighting')
            if 'fixed' not in bm['case']:
                equal(len(lamps['lights']),2,'station point lights')
        if bm['case']=='upshortlimitedfixed':
            equal((bm['train'],bm['service']),('0214','limited'),'west platform service')
            equal([r['name']for r in newrows],['boardcab','boardfoot','boardrear'],'west views')
            for row in newrows:
                m=row['boardMount']
                assert all(abs(m[k]-v)<.003 for k,v in
                           dict(s=9780,l=-21.55,width=.7,foot=1.51,plate=2.2).items()),m
            assert 'North_Shell_NM_West' in newrows[1]['draws']
    allrows={row['name']:(ref,row) for row in rows}
    def same(m,j):
        for k in route_keys:equal(am[k],m[k],k)
        if 'qualityProbe' in am and 'qualityProbe' in m:
            equal(am['qualityProbe'],m['qualityProbe'],'quality probe')
        equal(aj,j,'complete journey and events')
    same(bm,bj)
    changes=compare_controls(am,bm)
    if bm['case'].startswith('hamadera'):
        equal(hamadera_parts(am,rows),hamadera_parts(bm,newrows),'Hamadera parts in view')
    new={r['name']:r for r in newrows}
    for path in extra:
        assert am['end'] is None
        m,j,r=read(path)
        same(m,j)
        for v in r:
            if subset and v['name'] not in new:continue
            if v['name'] in allrows:
                for k in pose_keys:equal(v.get(k),allrows[v['name']][1].get(k),(v['name'],k))
            allrows[v['name']]=(path,v)
    if subset:
        assert am['end'] is None
        assert new.keys()<=allrows.keys(),set(new)-set(allrows)
    else:equal(set(new),set(allrows),'available photographs')
    pairs=[]
    for name,b in new.items():
        source,a=allrows[name]
        for k in pose_keys:
            equal(a.get(k),b.get(k),(name,k))
        check_pose(a,source)
        check_pose(b,after)
        p=png(source/(name+'.png'),a['px'])
        q=png(after/(name+'.png'),b['px'])
        pairs.append(dict(name=name,changed=p!=q,hashes=[p,q],train=b['s'],mode=b['mode'],
                 eye=b['eye'],direction=b['direction'],clock=b['clock'],px=b['px'],
                 calls=[a['api']['calls'],b['api']['calls']],
                 triangles=[a['api']['triangles'],b['api']['triangles']]))
    if bm['end'] is not None:
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            common_format(ref,root/'a',am,aj,rows)
            common_format(after,root/'b',bm,bj,newrows)
            audit=subprocess.check_output(['node',repo/'scripts/compare-field-views.mjs',root/'a',root/'b'],text=True)
            legacy=[json.loads(s) for s in audit.splitlines()]
            equal(legacy,[{k:p[k] for k in ('name','changed','calls','triangles')}|{'s':p['train']} for p in pairs],
                   'common field check')
    return dict(id=after.name,route=bm['route'],service=bm['service'],train=bm['train'],
         env=bm['env'],shadows=bm['shadows'],assetTier=bm['assetTier'],car=bm['car'],cars=bm['cars'],moving=bm['end'] is not None,
         ticks=len(bj['ticks']),events=len(bj['events']),frames=len(pairs),changed=sum(p['changed']for p in pairs),
         landmarks=len(newrows[0]['targets']),manualCameraChanges=changes,pairs=pairs)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference',type=Path)
    parser.add_argument('candidate',type=Path)
    parser.add_argument('additional',nargs='*',type=Path)
    parser.add_argument('--require-city',action='store_true',help='fail if the candidate did not load Namba')
    parser.add_argument('--subset',action='store_true',help='allow partial fixed-camera reference coverage')
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    result=compare(args.reference,args.candidate,args.additional,args.require_city,args.subset)
    if args.output:args.output.write_text(json.dumps(result,ensure_ascii=False,indent=1)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='pairs'},ensure_ascii=False))
