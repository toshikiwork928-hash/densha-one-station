"""Rebuild in an isolated workspace. Never overwrite the shipped master.

  python3 tools/osaka-south/rebuild.py /tmp/osaka-rebuild

With --survey and --baseline, also re-decode the pinned PLATEAU tiles,
refit every lot against the reference scene, and compare the resulting
catalogue to the bundled input. No downloads are made here.
"""
from pathlib import Path
import argparse, hashlib, json, os, shutil, subprocess, sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
BASE='24b3bbe96736f3f4a42e4f64bdc335e20487fcc9'
ASSETS=Path('src/world/field')

def run(*args,**extra):
    env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','OPENBLAS_NUM_THREADS':'1'}
    for key in ['OSAKA_CATALOG','OSAKA_REVIEW','OSAKA_ROADS']:
        env.pop(key,None)
    env.update({k:str(v) for k,v in extra.items()})
    print('Running',*args,flush=True)
    subprocess.run(args,check=True,cwd=ROOT,env=env)

def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def compare(file,original):
    sha=digest(file)
    if sha!=digest(original):raise ValueError(f'Unmatched file {file}')
    print('matched',file.name,sha,flush=True)

def refit(root,survey,baseline,data):
    assert subprocess.check_output(['git','-C',baseline,'rev-parse','HEAD'],text=True).strip()==BASE
    subprocess.run(['git','-C',baseline,'diff','--exit-code','HEAD','--','src','tools'],check=True)
    cache=root/'survey'
    cache.mkdir()
    expected=dict(reversed(t.split('  ')) for t in (HERE/'inputs.sha256').read_text().splitlines())
    for name,sha in expected.items():
        if name in ('catalog.json','outlines.jsonl'):continue
        src=survey/name
        assert digest(src)==sha,name
        shutil.copyfile(src,cache/name)
    tiles=json.loads((survey/'tiles.json').read_text())
    assert sorted(tiles)==sorted(k for k in expected if k.endswith('.b3dm'))
    (cache/'tiles.json').write_text(json.dumps(tiles))
    run('node',HERE/'decode.mjs',cache)
    run(sys.executable,HERE/'survey.py',cache)
    for name in ['outlines.jsonl','catalog.json']:
        assert digest(cache/name)==expected[name],name
    horizon=Path('osaka-south-horizon.json')
    run(sys.executable,HERE/'horizon.py',cache,root/ASSETS/horizon)
    compare(root/ASSETS/horizon,ROOT/ASSETS/horizon)
    common=['node','--expose-gc',HERE/'census.mjs',baseline,cache,'pc']
    run(*common,'namba',OSAKA_CATALOG=cache/'catalog.json')
    assert json.loads((cache/'draft.json').read_text())['sites']==data['sites']
    run(*common,*data['excluded'],OSAKA_REVIEW=cache/'draft.json')
    for route,report in data['excluded'].items():
        assert json.loads((cache/(route+'-excluded.json')).read_text())==report,route
    print('matched PLATEAU survey and every clearance exclusion',flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('output',type=Path,help='New working directory')
    parser.add_argument('--survey',type=Path,help='Cached tiles from survey.py --download')
    parser.add_argument('--baseline',type=Path,help='Clean working copy of the reference revision')
    args=parser.parse_args()
    if not __debug__:parser.error('Use standard Python with assertions enabled')
    if bool(args.survey)!=bool(args.baseline):parser.error('Supply --survey and --baseline together')
    root=args.output.resolve()
    root.mkdir(parents=True,exist_ok=False)
    (root/ASSETS).mkdir(parents=True)
    osaka=root/'tools/osaka-south'
    data=json.loads((HERE/'inputs.json').read_text())
    assert len(data['sites'])==3003 and len(data['excluded'])==8
    if args.survey:refit(root,args.survey.resolve(),args.baseline.resolve(),data)
    # Only the two original generators and the Hamadera master are inputs.
    for name in ['hamadera/build.py','hamadera/hamadera.blend','namba/build.py','namba/reopen.py',
                 *('osaka-south/'+s+'.py' for s in ['build','houses','flats','park','pack','reopen'])]:
        target=root/'tools'/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(HERE.parent/name,target)
    plan=root/'layout'
    plan.mkdir()
    (plan/'draft.json').write_text(json.dumps({'sites':data['sites']}))
    for route,report in data['excluded'].items():
        (plan/(route+'-excluded.json')).write_text(json.dumps(report))
    blender=['blender','-b','--factory-startup','-t','2','--python-exit-code','1','-P']
    run(*blender,osaka/'build.py')
    run(sys.executable,osaka/'pack.py',plan)
    for suffix in ['.glb.gz','-lite.glb.gz','-lots.json']:
        name='osaka-south'+suffix
        compare(root/ASSETS/name,ROOT/ASSETS/name)
    # Blender serializes session data. Compare each geometry stream on
    # re-open using the Namba accessor checker, not the .blend file itself.
    run(*blender,osaka/'reopen.py')
    run(*blender,HERE/'reopen.py')
    print('Verified both editable masters and both GLBs',flush=True)

if __name__=='__main__':main()
