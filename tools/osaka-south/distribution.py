"""Verify both local builds and exercise the shipped TOP with real inputs.

Without --run, verify the two builds. Supply --summary to check existing
production samples. No publishing or remote tests.
"""
from pathlib import Path
import argparse,csv,gzip,hashlib,json,math,os,re,statistics,subprocess,sys,time
sys.dont_write_bytecode=True

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
ORDER=('base','final')
SIZES={1100:650,393:798,320:690}
MENU={'up':['izumisano-namba','local','粉浜','天下茶屋'],
      'down':['namba-izumisano','local','岸里玉出','住吉大社']}

def sha(file):
    with file.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def assets(base):
    before=base/'dist'
    after=ROOT/'dist'
    def catalog(path):
        return {f.name:f for f in (path/'assets').iterdir() if f.is_file()}
    x,y=map(catalog,[before,after])
    shared=x.keys() & y.keys()
    assert shared and all(sha(x[name])==sha(y[name]) for name in shared)
    assert len(x)-len(shared)==2 and len(y)-len(shared)==5
    def normalize(p):
        return re.sub(r'index-[\w-]+\.js','index.js',p.read_text())
    for html in ['index.html','sound-lab.html']:
        assert normalize(before/html)==normalize(after/html)
    def module(directory,name):
        path,=(directory/'assets').glob(name+'-*.js')
        return path
    assert normalize(module(before,'illustrated'))==normalize(module(after,'illustrated'))
    main=module(after,'index')
    files=main.read_text()
    assert module(after,'osaka-south-lots').name in files
    for lite in ['', '-lite']:
        name='osaka-south'+lite+'.glb'
        binary,=(after/'assets').glob(name+'-*.gz')
        assert binary.name in files
        assert sha(binary)==sha(ROOT/'src/world/field'/(name+'.gz'))
        with gzip.open(binary,'rb') as raw:
            data=raw.read()
            assert data[:4]==b'glTF' and int.from_bytes(data[8:12],'little')==len(data)
        print(binary.name,binary.stat().st_size,len(data),sha(binary))
    print('shared',len(shared),'bytes before/after',*[sum(f.stat().st_size for f in c.values()) for c in [x,y]])

def run(reference,dest,width,direction,label,samples):
    slug=f'production-{label}-{direction}'
    env={k:v for k,v in os.environ.items() if not k.startswith('NM_')}
    env.update(QA_OUT=str(dest),QA_CACHE=str(Path(env['QA_CACHE']).resolve()),NM_RAF=str(samples))
    if label=='base':env['NM_RELEASE_DIST']=str(reference/'dist')
    cmd=[sys.executable,HERE/'built.py',slug,str(width),direction]
    log=dest/f'{slug}-{width}.log'
    print(time.strftime('%T'),cmd[2:],log,flush=True)
    with log.open('wb') as out:
        subprocess.run(cmd,env=env,stdout=out,stderr=subprocess.STDOUT,cwd=ROOT,check=True)

def check(dest,width,direction,label,samples):
    folder=dest/f'production-{label}-{direction}'/str(width)
    result=json.loads((folder/'built.json').read_text())
    assert result['success'] and result['reference']==(label=='base')
    assert result['size']==[width,SIZES[width]]
    assert result['menu']==MENU[direction]
    assert not result['warnings'] and not result['errors'],(folder,result['warnings'],result['errors'])
    states={r['state']:r for r in result['states']}
    assert list(states)==['top','menu','dwell','closed','moving','outside','paused']
    for state in states:assert (folder/(state+'.png')).stat().st_size>4096
    assert states['dwell']['doorLamp']=='ドア開' and states['closed']['doorLamp']=='戸閉'
    assert states['closed']['notches .on']=='B4' and states['moving']['notches .on']=='P3'
    assert states['moving']['nextSta']==('岸里玉出' if direction=='up' else '粉浜')
    assert states['closed']['nextSta']==MENU[direction][2]
    assert int(re.match(r'\d+',states['moving']['routeDistance'])[0])<result['departureDistance']-3
    kit={k for k,status in result['assets'] if k.startswith('osaka-south') and status==200}
    expected='osaka-south'+('-lite' if width<1100 else '')+'.glb-'
    assert not kit if label=='base' else len(kit)==1 and next(iter(kit)).startswith(expected)
    audio={k for k,status in result['assets'] if k.endswith('.mp3') and status==200}
    assert len(audio)==5
    data=result['animationFrames']
    assert data['warmup']==3 and len(data['times'])==samples+1
    diffs=[b-a for a,b in zip(data['times'],data['times'][1:])]
    assert min(diffs)>0 and data['median']==statistics.median(diffs)
    assert data['p95']==sorted(diffs)[math.ceil(samples*.95)-1]
    assert all(s['position']=='P3' and s['visible']=='visible' for s in data['samples'])
    print(label,direction,width,'median/p95',round(data['median'],2),round(data['p95'],2),flush=True)
    for k,dt in enumerate(diffs):
        yield [label,direction,width,SIZES[width],*data['px'],*result['menu'],
               k+1,round(dt,3),round(data['median'],3),round(data['p95'],3),result['departureDistance'],
               *[t['distance'] for t in data['samples']],next(iter(kit),''),len(audio),result['version']]

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('reference',type=Path,help='checkout of 24b3bbe')
    parser.add_argument('--run',action='store_true')
    parser.add_argument('--summary',type=Path,help='collect the chosen runs into a CSV')
    parser.add_argument('--widths',nargs='+',type=int,choices=SIZES,default=list(SIZES))
    parser.add_argument('--directions',nargs='+',choices=MENU,default=['down','up'])
    parser.add_argument('--samples',type=int,default=20)
    opts=parser.parse_args()
    root=opts.reference.resolve()
    assets(root)
    if not (opts.run or opts.summary):sys.exit()
    folder=Path(os.environ['QA_OUT']).resolve()
    folder.mkdir(exist_ok=True,parents=True)
    rows=[]
    for direction in opts.directions:
        for width in opts.widths:
            # Reverse order on the opposite route to balance warm hosts.
            for label in ORDER if direction=='down' else reversed(ORDER):
                if opts.run:run(root,folder,width,direction,label,opts.samples)
                rows.extend(check(folder,width,direction,label,opts.samples))
    if opts.summary:
        with opts.summary.open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n')
            w.writerow(('version direction width height canvas_w canvas_h route service from to sample rAF_ms median_ms p95_ms '
                        'start_m first_reading last_reading file mp3_count chromium').split())
            w.writerows(rows)
