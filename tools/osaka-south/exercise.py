"""Replay all camera cases, or only the names supplied, over local HTTP.

Set QA_OUT for screenshots and QA_CACHE for the normal CC0 assets. Use
the MAIN checkout's Vite port for 'base' and the branch port for 'final'.
"""
from pathlib import Path
import argparse,os,subprocess,sys,time
sys.dont_write_bytecode=True
from compare import BASIC,CASES,FIXED,PHOTO,TERMINAL
from rolling import CASES as MOVING

HERE=Path(__file__).resolve().parent
HAMADERA=['pc-hamaderaforward','pc-hamaderareturn']
BROKEN=['pc-downfallbackbrief','phone-upfallbackbrief']
TRIAL=BASIC+FIXED+TERMINAL

def parity(case):
    if any(x in case for x in ['rolling','night','fixed','fallback','hamadera']):return []
    if case in PHOTO:return ['kohama410']
    if case in TERMINAL:return ['cab8530','angle5510','formation8020','cab3170']
    if 'entry' in case or case=='pc-up':return ['cab8350','cab7110','cab6220','cab5190','cab4390','cab3670']
    return ['cab5190']

def run(port,tag,case):
    output=Path(os.environ['QA_OUT']).resolve()
    output.mkdir(exist_ok=True,parents=True)
    env={k:v for k,v in os.environ.items() if not k.startswith(('OS_','NM_'))}
    env.update(QA_OUT=str(output),QA_CACHE=str(Path(env['QA_CACHE']).resolve()))
    if tag=='final':env['OS_PARITY']=','.join(parity(case))
    if tag=='base' and case=='photo-photo':tag='ref'
    script=(HERE.parent/'namba' if case in HAMADERA else HERE)/'run.py'
    device,mode=case.split('-',1)
    path=output/f'{tag}-{case}.log'
    print(time.strftime('%T'),tag,case,'→',path,flush=True)
    with path.open('wb') as log:
        subprocess.run([sys.executable,script,str(port),tag,device,mode],
            env=env,cwd=HERE.parents[1],stdout=log,stderr=subprocess.STDOUT,check=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('port',type=int)
    ap.add_argument('tag',choices=['base','final','first','revision'])
    ap.add_argument('cases',nargs='*',help='for example pc-downentry phone-upentry')
    args=ap.parse_args()
    options={'base':CASES+HAMADERA+MOVING,'final':CASES+HAMADERA+BROKEN+MOVING,
             'first':TRIAL,'revision':['photo-photo','pc-downentry','pc-up','trace-downfixed']}[args.tag]
    for case in args.cases or options:
        if case not in options:ap.error(f'Unknown case. Select one or more of {options}')
        run(args.port,args.tag,case)
