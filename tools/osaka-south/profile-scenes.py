"""Compare a stationary WebGL frame in an A-B-B-A order.

Use one process at a time, with other benchmarks stopped. A fresh game
is started for each pass. This is not a production-frame-rate benchmark.
"""
import argparse,csv,math,os,statistics,subprocess,sys
from pathlib import Path
sys.dont_write_bytecode=True
from compare import compare,read

HERE=Path(__file__).resolve().parent
VIEWS={'pc':('downbrief','cab5190'),'phone':('downbrief','cab5190'),'photo':('photo','kohama410')}
ORDER=['control1','change1','change2','control2']

def acquire(ports,device,dest):
    case,name=VIEWS[device]
    for label in ORDER:
        port=ports[int(label.startswith('change'))]
        print('profiling',device,label,name,flush=True)
        folder=dest/label
        folder.mkdir(exist_ok=True,parents=True)
        with (folder/(device+'.log')).open('w') as fp:
            subprocess.run([sys.executable,HERE/'run.py',str(port),label,device,case],check=True,
                cwd=HERE.parents[1],env={**os.environ,'QA_OUT':str(dest),'OS_PARITY':'',
                    'OS_PROFILE':name,'OS_SAMPLES':'20'},stdout=fp,stderr=subprocess.STDOUT)

def metrics(device,dest):
    key,name=VIEWS[device]
    run=device+'-'+key
    for i in [1,2]:
        assert list(compare(dest,run,'change'+str(i),'control'+str(i)))
    frames={}
    common=None
    for order,label in enumerate(ORDER):
        folder=dest/label/run
        data=read(folder,name+'-profile')
        shots=read(folder,'stats')
        pose,=[t for t in shots['stats'] if t['name']==name]
        parameters=[data[k] for k in ['px','renderer','s','t','eye','rot','warmup']]
        identity=[pose[k] for k in ['mode','direction','eye','fov','px','clock','v','env']]
        if common is None:common=parameters+identity
        assert common==parameters+identity,(device,label)
        assert len(data['times'])==20 and data['warmup']==3
        for row in [data['total'],*data['times']]:
            assert all(row[k]==pose['api'][k] for k in ['calls','triangles'])
            assert row['ms']>=row['submit']>0
        frames[label]=data
    def result(key,samples):
        for mode in ['submit','ms']:
            times=sorted(t[mode] for t in samples)
            n=len(times)
            yield [device,name,key,mode,n,samples[0]['calls'],samples[0]['triangles'],
                   round(statistics.median(times),2),round(times[math.ceil(.95*n)-1],2),
                   *common[0],common[1]]
    for label,data in frames.items():yield from result(label,data['times'])
    for version in ['control','change']:
        one,two=(frames[version+str(i)] for i in [1,2])
        assert one['entries']==two['entries'],(device,version,'submitted geometry')
        yield from result(version,one['times']+two['times'])

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('--ports',nargs=2,type=int,metavar=('CONTROL','CANDIDATE'),
                       help='Run measurements first. Without this option only read captured data.')
    parser.add_argument('--devices',nargs='+',choices=VIEWS,default=list(VIEWS))
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    folder=args.folder.resolve()
    table=[]
    for device in args.devices:
        if args.ports:acquire(args.ports,device,folder)
        table.extend(metrics(device,folder))
        for row in table[-4:]:print(*row[:11],flush=True)
    if args.out:
        with args.out.open('w',newline='') as fp:
            w=csv.writer(fp,lineterminator='\n')
            w.writerow('device pose pass sample frames calls triangles median_ms p95_ms width height renderer'.split())
            w.writerows(table)
