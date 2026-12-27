"""Recheck street selection, storefronts, openings and clearances after changes to town detail.

Run once in each installation and quality. Train-dependent checks remain
in sections.py, which also exercises the other services on these routes.
"""
import argparse,csv,json,os,subprocess,time
from pathlib import Path
from roots import routes


def cases():
    for route,service in routes.items():
        through=route not in ('namba','namba-up')
        for joined in ((True,False) if through else (False,)):
            for low in (False,True):
                key=route+('-through' if joined else '-north')+('-lite' if low else '-full')
                yield key,route,service,joined,low


def run(folder,job):
    key,route,service,joined,low=job
    out=folder/key
    out.mkdir(parents=True,exist_ok=True)
    env=dict(os.environ,OUT=str(out),STRICT='1',PAIRS='1',WALKS='1',FACADES='1',NO_RAIL='1')
    for name in ('LITE','CONNECTIONS','PROJECTION','ROOTS','BAND','SIGN_CYCLE','NO_GAUGE'):
        env.pop(name,None)
    if joined:env['CONNECTIONS']='1'
    if low:env['LITE']='1'
    with (out/'report.log').open('w') as f:
        subprocess.run(['node','tools/namba/world.mjs',route,service],
                       stdout=f,stderr=subprocess.STDOUT,env=env,check=True)
        print('complete',key,service,file=f)


def read(folder,job):
    key,route,service,joined,low=job
    lines=(folder/key/'report.log').read_text().splitlines()
    assert lines[-1]==f'complete {key} {service}',key
    def only(label):
        line,=[l for l in lines if l.startswith(f'{label} {route} ')]
        return line
    def record(label):
        line=only(label)
        if label in ('gauge','shapes'):assert line.split()[2]==service
        return json.loads(line[line.index('{'):])
    walk=list(map(int,only('walks').split()[2:]))
    f,p,g,s=map(record,['facades','pairs','gauge','shapes'])
    assert (f['connected'],f['low'])==(joined,low)
    assert f['panes']*2==f['counts']['glass']>0 and f['hidden']>=0 and f['counts']['roof-plant']>0
    plan=json.loads(Path('src/world/north/namba-appearance.json').read_text())[route]
    if not joined:plan=plan.get('withoutHamadera',plan)
    assert f['panes']+f['hidden']==plan['window'][0] and f['streets']==plan['street'][0]
    assert walk[:2]==[34,2] and len(walk)==5 and s['passageSections']==10
    assert min(g['envelope'],g['wireTests'],p['checked'],s['tests'],walk[2])>0
    assert all(n==0 for n in (f['orphaned'],p['findings'],g['issues'],s['issues'],s['edgeCount'],*walk[3:]))
    return dict(case=key,service=service,streets=f['streets'],glass=f['panes'],
                skipped=f['hidden'],windows_at_origin=f['orphaned'],triangle_pairs=p['checked'],
                unexpected_cuts=p['findings'],road_tests=s['tests'],road_issues=s['issues']+s['edgeCount'],
                crossing_tests=walk[2],crossing_issues=sum(walk[3:]),gauge_tests=g['envelope'],
                wire_tests=g['wireTests'],gauge_issues=g['issues'])


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable Python assertions')
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('--run',action='store_true')
    parser.add_argument('--only',nargs='+')
    parser.add_argument('--csv',type=Path)
    args=parser.parse_args()
    jobs=list(cases())
    assert len(jobs)==28 and (args.run or args.csv)
    assert not args.only or args.run and set(args.only)<={j[0] for j in jobs}
    if args.run:
        for job in jobs:
            if args.only and job[0] not in args.only:continue
            print(time.strftime('%T'),'start',job[0],flush=True)
            run(args.folder,job)
            print(time.strftime('%T'),'PASS',read(args.folder,job),flush=True)
    if args.csv:
        rows=[read(args.folder,j) for j in jobs]
        with args.csv.open('w',encoding='utf-8',newline='') as f:
            writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
            writer.writeheader()
            writer.writerows(rows)
        print('verified',len(rows),'assemblies')
