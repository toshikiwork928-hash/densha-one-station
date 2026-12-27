"""Reproduce and tabulate both sets of Namba structural cross-sections.

Use separate output directories for the isolated and through assemblies.
A partial or failed run must not produce a final CSV.
"""
import argparse,csv,json,os,subprocess,time
from functools import cache
from pathlib import Path
from roots import routes
from verify import document

if not __debug__:
    raise RuntimeError('Run with Python assertions enabled')


@cache
def end_triangles(low):
    # Seven islands and two outer platforms. The near fittings in the
    # full asset are separate primitives and absent from the lite kit.
    _,_,model,_=document('namba-city-lite' if low else 'namba-city')
    parts={m['name']:m for m in model['meshes']}
    count=0
    for key,n in (('Nose',7),('East',1),('West',1)):
        for layer in ('Shell','Detail'):
            part=layer+'_NM_'+key
            if low and layer=='Detail':
                assert part not in parts
                continue
            primitive,=parts[part]['primitives']
            indices=model['accessors'][primitive['indices']]['count']
            assert indices>0 and indices%3==0
            count+=n*(indices//3)
    return count


def cases(joined):
    for route,default in routes.items():
        if joined and route in ('namba','namba-up'):continue
        services=['airport','limited'] if route.startswith('airport') else [
            'local','express','airport','southern','limited']
        if route=='kishiwada-namba':services.append('semiExpress')
        for service in services:yield (route,service,False)
        yield (route,default,True)


def name(route,service,low):
    return route+'-'+service+('-lite' if low else '')


def run(folder,joined,only):
    jobs=list(cases(joined))
    if only:
        jobs=[case for case in jobs if name(*case) in only]
        assert set(only)=={name(*case) for case in jobs},only
    # Start with the four incoming Rapits at platform 9. The 200 m board
    # on the west taper has a different mount from the island boards.
    jobs.sort(key=lambda t:(t[1]!='limited' or t[0] not in ('namba','airport-namba-up',
        'izumisano-namba','kishiwada-namba'),t[1]!=routes[t[0]],t[2]))
    logs=folder/'logs'
    logs.mkdir(parents=True,exist_ok=True)
    failures=[]
    for i,(route,service,low) in enumerate(jobs,1):
        key=name(route,service,low)
        env=dict(os.environ,OUT=str(folder),STRICT='1',PAIRS='1',WALKS='1',SHELTERS='1',
            ENDS='1',TIES='1',SWEEP='1',REPLAY='1',DEVICES='1',SWEEP_STEP='.24')
        for k in ('LITE','CONNECTIONS','PROJECTION','ROOTS','BAND','SIGN_CYCLE','NO_GAUGE','NO_RAIL'):
            env.pop(k,None)
        if low:env['LITE']='1'
        if joined:env['CONNECTIONS']='1'
        if low or route not in ('namba','namba-up') or service!='southern':env['NO_RAIL']='1'
        print(time.strftime('%T'),'run',key,i,'of',len(jobs),flush=True)
        path=logs/(key+'.log')
        with path.open('w') as out:
            result=subprocess.run(['node','tools/namba/world.mjs',route,service],
                env=env,stdout=out,stderr=subprocess.STDOUT)
            print('exit',result.returncode,route,service,int(low),int(joined),file=out)
        try:
            read(folder,joined,route,service,low)
            print(time.strftime('%T'),'PASS',key,flush=True)
        except (AssertionError,KeyError,ValueError,IndexError) as error:
            print(time.strftime('%T'),'FAIL',key,repr(error),path,flush=True)
            failures.append(key)
    if failures:raise SystemExit('failed: '+' '.join(failures))


def read(folder,joined,route,service,low):
    path=folder/'logs'/(name(route,service,low)+'.log')
    lines=path.read_text().splitlines()
    assert lines[-1]==f'exit 0 {route} {service} {int(low)} {int(joined)}',path
    data={}
    for line in lines:
        words=line.split()
        if not words:continue
        label=words[0]
        if label in ('ends','ballast','shelters','ranges','blades','faces','shapes','pairs',
                     'cameras','gauge','connections','walks','lettering'):
            assert label not in data and words[1]==route,path
            if label in ('gauge','shapes'):assert words[2]==service
            if label=='walks':data[label]=list(map(int,words[2:]))
            elif label=='lettering':data[label]=list(map(float,words[2:]))
            else:data[label]=json.loads(line[line.index('[' if label=='connections' else '{'):])
    assert all(k in data for k in ('ranges','blades','faces')),path
    assert joined==('connections' in data)
    if joined:assert 'hamadera'+('-lite' if low else '')+'.glb.gz' in data['connections']
    if not low and route in ('namba','namba-up') and service=='southern':
        assert 'rail outside reference platform band 0' in lines
        assert any(line.startswith(f'rail {route} {service} ') for line in lines)
    g=data['gauge'];c=data['cameras'];p=data['pairs'];s=data['shapes'];w=data['walks']
    t=data['ends'];a=data['ballast'];b=data['shelters']
    assert service==c['service'] and len(c['cases'])==24 and len(set(c['cases'].values()))==1
    assert sum(c['cases'].values())==c['samples'] and c['step']==.24
    assert t['decks']==9 and t['triangles']==end_triangles(low) and t['front']<9767
    assert 1.507<=t['closest']<=1.513 and 1.85<t['extension'] and 2.05<t['raised']
    # 36 modules, two half-roofs, two panels and two triangles per panel.
    assert b['bays']==36 and b['faces']==36*2*2*2
    assert b['cuts']==418 and b['open']==4*b['cuts'] and b['covered']==1137
    assert abs(b['leastGap']-7.62)<.005
    assert a['faces']==25376 and a['cuts']==968 and a['low']>.13 and a['high']<.17 and a['shoulder']>2.3
    assert w[:2]==[34,2] and len(w)==5 and s['segments']>1200 and s['passageSections']==10
    letters,least,most=data['lettering']
    assert letters==34 and .025<least<=most<.165
    assert p['checked']>0 and c['samples']>=120000 and g['wireTests']>0 and g['envelope']>0
    assert all(x==0 for x in (g['issues'],c['hits'],p['findings'],w[-2],w[-1],s['issues'],s['edgeCount']))
    return dict(scene='joined' if joined else 'north',route=route,service=service,tier='lite' if low else 'full',
        cars=c['cars'],length_m=c['length'],end_triangles=t['triangles'],end_gap_m=round(t['closest'],5),
        extension_gap_m=round(t['extension'],5),
        guard_gap_m=round(t['raised'],5),deck_signs=t['footed'],track_signs=t['grounded'],
        west_board_gap_m=round(t['westGap'],5) if t['westGap'] is not None else '',
        ballast_sections=a['cuts'],roof_sections=b['cuts'],roof_faces=b['faces'],roof_covered=b['covered'],
        roof_open=b['open'],roof_gap_m=b['leastGap'],crossing_tests=w[2],crossing_issues=sum(w[3:]),
        zebra_crossings=w[0],median_links=w[1],passage_sections=s['passageSections'],
        corner_sign_min_m=round(least,5),corner_sign_max_m=round(most,5),
        pavement_segments=s['segments'],road_tests=s['tests'],road_issues=s['issues']+s['edgeCount'],
        triangle_pairs=p['checked'],unexpected_cuts=p['findings'],gauge_tests=g['envelope'],
        wire_tests=g['wireTests'],deck_tests=g['deckTests'],gauge_issues=g['issues'],
        camera_series=len(c['cases']),camera_samples=c['samples'],camera_hits=c['hits'])


def table(root,out):
    rows=[]
    for joined in (False,True):
        folder=root/'joined' if joined else root
        batch=[read(folder,joined,*case) for case in cases(joined)]
        assert len(batch)==(31 if joined else 43)
        assert sum(r['tier']=='lite' for r in batch)==(6 if joined else 8)
        assert len({(r['route'],r['service'],r['tier']) for r in batch})==len(batch)
        rows.extend(batch)
    with out.open('w',encoding='utf-8',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print('checked',len(rows),'assemblies')
    for k in list(rows[0])[6:]:
        vals=[r[k] for r in rows if r[k]!='']
        print(k,min(vals),max(vals),sum(vals) if type(vals[0])==int else '')


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('root',type=Path)
    ap.add_argument('--run',choices=('north','joined','all'))
    ap.add_argument('--only',nargs='+',help='rerun specific case names')
    ap.add_argument('--csv',type=Path)
    args=ap.parse_args()
    if not (args.run or args.csv):ap.error('select --run or --csv')
    if args.only and args.run not in ('north','joined'):ap.error('choose --run north or joined')
    if args.run in ('north','all'):run(args.root,False,args.only)
    if args.run in ('joined','all'):run(args.root/'joined',True,args.only)
    if args.csv:table(args.root,args.csv)
