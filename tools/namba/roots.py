"""Verify every authored plant in the installed sites and both LODs.

Pass --run to assemble the actual routes, otherwise read the output of
ROOTS=only node tools/namba/world.mjs. Run from the repository root.
"""
import argparse,json,math,os,subprocess
from pathlib import Path
from collections import Counter

routes={'namba':'southern','namba-up':'southern',
        'namba-izumisano':'southern','izumisano-namba':'southern',
        'namba-kishiwada-up':'southern','kishiwada-namba':'southern',
        'airport-namba':'limited','airport-namba-up':'limited'}


def audit(out,run,connected=False,isolated=None):
    beds=json.loads(Path('src/world/field/namba-garden.json').read_text())
    expected={(k,i):v for k,rows in beds.items() for i,v in enumerate(rows)}
    # Count roots independently of rendered meshes. The rebuilt plaza
    # has ten individual soil beds, two more than the earlier layout.
    assert len(beds)==22 and len(beds['Parks'])==410 and len(beds['Hiroba'])==10
    kinds=Counter(row[-1] for row in expected.values())
    assert kinds=={'Tree':559,'Spire':41,'Bush':261},kinds
    # Bushes have one mesh. Trees have trunk, leaves and far meshes.
    # At Parks the non-conifers also have a separate rooftop crown.
    crowns=sum(row[-1]!='Spire' for row in beds['Parks'])
    matches=3*(kinds['Tree']+kinds['Spire'])+kinds['Bush']+crowns
    assert crowns==373 and matches==2434
    all_cases={}
    for route,service in routes.items():
        if isolated is not None and route in ('namba','namba-up'):
            # The short routes have no connecting kit. Use the reference
            # already checked in this invocation as the shared datum.
            continue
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
            assert not obj['issues'] and obj['sites']==len(beds) and obj['matched']==matches
            # All groups have five visibility probes, trees another four
            # detail probes. Reject reports made with LOD checks disabled.
            groups=obj['groups']
            extra=obj['transitions']-5*groups
            assert groups>0 and extra%4==0 and 0<extra//4<groups,name
            actual={(row['site'],row['index']):row for row in obj['items']}
            assert actual.keys()==expected.keys() and len(obj['items'])==len(expected)
            for key,(x,y,z,h,r,kind) in expected.items():
                hit=actual[key]
                assert (hit['h'],hit['r'],hit['kind'])==(h,r,kind)
                assert hit['crown']==(key[0]=='Parks' and kind!='Spire')
                assert math.dist(hit['local'],[x,z,-y])<.02,(name,key,hit)
            all_cases[route,lite]=actual
            if isolated is not None:
                assert actual==isolated[route,lite],('connection drift',name)
            if lite:
                # The two GLB qualities may change shapes, never roots.
                assert actual==all_cases[route,False],('quality drift',name)
            else:
                ref=(isolated if isolated is not None else all_cases)['namba',False]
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
    mode=ap.add_mutually_exclusive_group()
    mode.add_argument('--both',action='store_true',help='compare both assemblies and reuse the short routes')
    mode.add_argument('--connected',action='store_true',help='load connecting kits on the six through routes')
    ap.add_argument('out',type=Path)
    args=ap.parse_args()
    if args.connected and not args.run:
        ap.error('--connected requires --run')
    cases=audit(args.out,args.run,args.connected)
    through=audit(args.out/'joined',args.run,True,cases) if args.both else {}
    print(len(cases)+len(through),'assemblies checked')
