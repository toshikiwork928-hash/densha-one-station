"""Verify every authored plant in the installed sites and both LODs.

Pass --run to assemble the actual routes, otherwise read the output of
ROOTS=only node tools/namba/world.mjs. Run from the repository root.
"""
import argparse,json,math,os,subprocess
from pathlib import Path

routes={'namba':'southern','namba-up':'southern',
        'namba-izumisano':'southern','izumisano-namba':'southern',
        'namba-kishiwada-up':'southern','kishiwada-namba':'southern',
        'airport-namba':'limited','airport-namba-up':'limited'}


def audit(out,run,connected=False):
    beds=json.loads(Path('src/world/field/namba-garden.json').read_text())
    expected={(k,i):v for k,rows in beds.items() for i,v in enumerate(rows)}
    assert len(expected)==859 and len(beds['Parks'])==410
    all_cases={}
    for route,service in routes.items():
        for lite in (False,True):
            name=route+'-'+service+('-lite' if lite else '')
            if run:
                env=dict(os.environ,ROOTS='only',STRICT='1',OUT=str(out))
                env.pop('CONNECTIONS',None)
                if connected and route not in ('namba','namba-up'):
                    env['CONNECTIONS']='1'
                env.pop('LITE',None)
                if lite:
                    env['LITE']='1'
                subprocess.run(['node','tools/namba/world.mjs',route,service],env=env,check=True)
            obj=json.loads((out/(name+'-roots.json')).read_text())
            assert (obj['route'],obj['low'])==(route,lite)
            assert not obj['issues'] and obj['sites']==len(beds) and obj['matched']==2428
            actual={(row['site'],row['index']):row for row in obj['items']}
            assert actual.keys()==expected.keys() and len(obj['items'])==len(expected)
            for key,(x,y,z,h,r,kind) in expected.items():
                hit=actual[key]
                assert (hit['h'],hit['r'],hit['kind'])==(h,r,kind)
                assert hit['crown']==(key[0]=='Parks' and kind!='Spire')
                assert math.dist(hit['local'],[x,z,-y])<.02,(name,key,hit)
            all_cases[route,lite]=actual
            if lite:
                # The two GLB qualities may change shapes, never roots.
                assert actual==all_cases[route,False],('quality drift',name)
            else:
                ref=all_cases['namba',False]
                local=max(math.dist(row['local'],ref[key]['local']) for key,row in actual.items())
                world=max(math.dist(row['datum'],ref[key]['datum']) for key,row in actual.items())
                dist=[max(abs(row['at'][i]-ref[key]['at'][i]) for key,row in actual.items()) for i in range(3)]
                print(route,len(actual),'roots, max site delta',round(1000*local,3),
                      'mm, station delta',round(1000*world,3),
                      'mm, projected s/l/y difference',[round(v,4) for v in dist],flush=True)
                assert local<.02 and world<.02
    return all_cases


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--run',action='store_true')
    ap.add_argument('--connected',action='store_true',help='load connecting kits on the six through routes')
    ap.add_argument('out',type=Path)
    args=ap.parse_args()
    if args.connected and not args.run:
        ap.error('--connected requires --run')
    print(len(audit(args.out,args.run,args.connected)),'assemblies checked')
