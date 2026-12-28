"""Launch the same real-scene probes against either local checkout.

From the candidate root:
  python3 tools/osaka-south/check.py . /tmp/osaka-geometry geometry
  python3 tools/osaka-south/check.py ../base /tmp/osaka-reference sweep

Each task creates a log and a JSON report per route and quality.
The geometry task also records the two out-of-scope control discs.
Use --routes to split the long clearance runs between machines.
"""
from pathlib import Path
import argparse, os, subprocess, sys, time
sys.dont_write_bytecode=True
from results import ROUTES

HERE=Path(__file__).resolve().parent
FLAGS=['FACADES','CONNECTIONS','LITE','LOD_ONLY','LOD_STEP','PASSAGES','FULL_GAUGE','GAUGE_ONLY','BED_ONLY','OUTER_ONLY',
       'SWEEP','DEVICES','REPLAY','WITHOUT_HAMADERA','OUT']

def check(checkout,folder,suite,route,q):
    env={k:v for k,v in os.environ.items() if k not in FLAGS}
    env.update(OUT=str(folder),FACADES='1')
    if q=='low':env.update(LITE='1')
    if route not in ROUTES[:2]:env.update(CONNECTIONS='1')
    if suite=='geometry':env.update(PASSAGES='1')
    if suite in ['geometry','sweep'] and route in ROUTES[:2]:
        env.update(SWEEP='1',DEVICES='1',REPLAY='1')
    if suite=='clearance':env.update(FULL_GAUGE='1',GAUGE_ONLY='1')
    if suite=='visibility':env.update(LOD_ONLY='1',LOD_STEP='.83')
    if suite=='sections':env.update(BED_ONLY='1')
    if suite=='outer':env.update(OUTER_ONLY='1')
    service='airport' if route.startswith('airport-') else 'local'
    path=folder/(route+'-'+q+'.log')
    suffix={'visibility':'-lod','clearance':'-rail','sections':'-bed','outer':'-outer'}.get(suite,'')
    report=folder/f'{route}-{service}-{q}{suffix}.json'
    cmd=['node','--max-old-space-size=3900',HERE/'world.mjs',checkout,route,service]
    print(time.strftime('%H:%M:%S'),suite,route,q,'→',path,flush=True)
    stamp=time.monotonic()
    with path.open('wb') as log:
        subprocess.run(cmd,cwd=HERE.parents[1],env=env,stdout=log,stderr=subprocess.STDOUT,check=True)
    assert report.stat().st_size>100
    print('completed',report.name,round(time.monotonic()-stamp,1),'seconds',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('checkout',type=Path)
    parser.add_argument('folder',type=Path)
    parser.add_argument('suite',choices=['sweep','geometry','clearance','visibility','sections','outer'])
    parser.add_argument('--routes',nargs='+',choices=ROUTES)
    parser.add_argument('--quality',choices=['pc','low'])
    args=parser.parse_args()
    options=ROUTES[:2] if args.suite in ['sweep','visibility'] else ROUTES
    ids=args.routes or options
    if not set(ids).issubset(options):parser.error('Use namba and namba-up for this suite.')
    out=args.folder.resolve()
    out.mkdir(exist_ok=True,parents=True)
    for route in ids:
        for quality in [args.quality] if args.quality else ['pc','low']:
            check(args.checkout.resolve(),out,args.suite,route,quality)
