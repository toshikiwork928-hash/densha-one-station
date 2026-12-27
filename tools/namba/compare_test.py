"""Negative controls for the comparison. Supply one complete moving journey."""
import copy, json, math, sys, tempfile
from pathlib import Path
from compare import check_pose, compare, hamadera_parts, phone_stop, read

def must_reject(reason,fn):
    try:
        fn()
    except AssertionError:
        print('rejected',reason)
        return
    raise AssertionError('false match: '+reason)

def run(folder):
    _,_,rows=read(folder)
    sample=next(r for r in reversed(rows) if r['mode']==3 and r['s']>rows[0]['s']+200)
    check_pose(sample,folder)
    # If *both* recordings were taken with a camera stuck at departure,
    # equality alone would accept them. Even a recomputed distance cannot
    # make such a shot a valid exterior follow view.
    frozen=copy.deepcopy(sample)
    frozen.update(eye=rows[0]['eye'],direction=rows[0]['direction'])
    frozen['offset']=math.dist(frozen['eye'],frozen['head'])
    must_reject('origin camera at arrival',lambda:check_pose(frozen,folder))
    backward=copy.deepcopy(sample)
    backward['direction']=[-d for d in backward['direction']]
    must_reject('looking away from train',lambda:check_pose(backward,folder))
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)
        # Change only JSON copies. The altered field must be rejected
        # before the first PNG is read from the empty temporary directory.
        original=json.loads((folder/'stats.json').read_text())
        journey=json.loads((folder/'journey.json').read_text())
        (path/'stats.json').write_text(json.dumps(dict(original,warnings=['AbortError'])))
        (path/'journey.json').write_text(json.dumps(journey))
        must_reject('fallback after timeout',lambda:compare(folder,path))
        def trial(reason,mutate):
            data=copy.deepcopy(original)
            j=copy.deepcopy(journey)
            mutate(data['meta'],data['stats'][0],j)
            (path/'stats.json').write_text(json.dumps(data))
            (path/'journey.json').write_text(json.dumps(j))
            must_reject(reason,lambda:compare(folder,path))
        trial('other train', lambda m,r,j:m.update(train='another'))
        trial('reverse route', lambda m,r,j:m.update(route=m['route']+'-reverse'))
        trial('shadow setting',lambda m,r,j:m.update(shadows=not m['shadows']))
        trial('quality setting',lambda m,r,j:m.update(qualityProbe=dict(quality='other')))
        trial('shadow map',lambda m,r,j:m.update(qualityProbe=dict(
            quality='low' if any(a=='hamadera-lite.glb.gz' for a,s in m['assets']) else 'mid',
            shadows=m['shadows'],shadowSize=71)))
        trial('mixed asset tiers',lambda m,r,j:m['assets'].append(
            ['hamadera.glb.gz' if any(a.startswith('hamadera-lite')for a,s in m['assets']) else 'hamadera-lite.glb.gz',200]))
        trial('weather',lambda m,r,j:r['env'].update(weather='different'))
        trial('camera mode',lambda m,r,j:r.update(realMode=4))
        trial('focal length',lambda m,r,j:r.update(fov=r['fov']+1))
        trial('time',lambda m,r,j:r.update(t=r['t']+.05))
        trial('lens position',lambda m,r,j:r['eye'].__setitem__(0,r['eye'][0]+.01))
        trial('train position',lambda m,r,j:r.update(s=r['s']+.01))
        trial('resolution',lambda m,r,j:r.update(px=[1,1]))
        trial('landmark projection',lambda m,r,j:next(iter(r['targets'].values())).__setitem__(1,-99))
        trial('intermediate notch',lambda m,r,j:j['ticks'][9].__setitem__(3,99))
        trial('station event',lambda m,r,j:j['events'].pop())
        trial('audio status',lambda m,r,j:next(a for a in m['assets']if a[0].endswith('.mp3')).__setitem__(1,403))

if __name__=='__main__':
    run(Path(sys.argv[1]))
    phone=Path(sys.argv[1]).parent/'photo-downphoto8'
    if phone.is_dir():
        meta,_,rows=read(phone)
        for label,change in [('phone clock',{'clock':rows[-1]['clock']+1}),
                             ('phone stop',{'s':rows[-1]['s']+.02})]:
            must_reject(label,lambda:phone_stop(meta,[dict(rows[-1],**change)]))
    for folder in sys.argv[2:]:
        meta,_,rows=read(Path(folder))
        hamadera_parts(meta,rows)
        bad=copy.deepcopy(rows)
        bad[0]['draws']['North_Shell_NM_Parks']=1
        must_reject('terminal model submitted at Hamadera',lambda:hamadera_parts(meta,bad))
        bad=copy.deepcopy(rows)
        del bad[0]['draws']['Shell_Bridge']
        must_reject('tram bridge not drawn',lambda:hamadera_parts(meta,bad))
