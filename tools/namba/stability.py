"""Test roof visibility against camera drift and changes in depth order.

Requires numpy, Pillow and output from NM_STABILITY=1 python3 tools/namba/run.py.
Measures the same projected area on the public and proposed scenery.
A wire or an arch crossing in front of a roof contributes to this sample.
"""
import argparse,json
from pathlib import Path
import numpy as np
from PIL import Image

def read(path):
    return json.loads(path.read_text())

def mask(px,patches):
    w,h=px
    y,x=np.mgrid[:h,:w]+.5
    covered=np.zeros((h,w),bool)
    for patch in patches:
        assert len(patch)==4 and all(abs(v[2])<1 for v in patch),patch
        edges=[]
        for (ax,ay,_),(bx,by,_) in zip(patch,patch[1:]+patch[:1]):
            edges.append((x-ax)*(by-ay)-(y-ay)*(bx-ax))
        covered|=np.logical_and.reduce([v>=0 for v in edges])|np.logical_and.reduce([v<=0 for v in edges])
    interior=np.zeros_like(covered)
    interior[1:-1,1:-1]=np.lib.stride_tricks.sliding_window_view(covered,(3,3)).all(axis=(2,3))
    return interior

def transitions(values):
    last=np.zeros(values.shape[1])
    turns=np.zeros(values.shape[1],dtype=np.uint8)
    for step in np.diff(values,axis=0):
        jump=np.abs(step)>20
        turns+=jump & (step*last<0)
        last=np.where(jump,step,last)
    return turns

def analyse(folder,expected):
    info=read(folder/'roof.json')
    shot=next(s for s in read(folder/'stats.json')['stats']if s['name']=='station2')
    assert info['covers']==expected,(folder,info['covers'],expected)
    assert shot['mode']==shot['realMode']==3
    assert all(shot[k]==info[k] for k in ('px','s','t','fov'))
    rows=info['frames'][:9]
    clear=info['frames'][9:]
    if clear:
        assert expected and [r['name']for r in clear]==[f'clear{i}' for i in range(7)]
        for a,b in zip(rows,clear):
            assert {**a,'name':b['name']}==b
    assert [r['name']for r in rows]==[f'move{i}' for i in range(7)]+['reverse','repeat']
    centre=rows[3]
    for k in ('eye','direction','rotation'):
        assert np.allclose(shot[k],centre[k],rtol=0,atol=5.1e-6),(folder,k)
    for k in ('targets','cameraMode','realMode','exposure','canonical'):
        assert shot[k]==centre[k],(folder,k)
    for r in rows:
        assert r['rotation']==centre['rotation'] and r['direction']==centre['direction']
        assert r['realMode']==3 and r['cameraMode']==centre['cameraMode']
        assert r['canonical']==centre['canonical'] and r['exposure']==centre['exposure']
        delta=np.subtract(r['eye'],centre['eye'])
        assert abs(np.linalg.norm(delta)-abs(r['offset']))<1e-8
    assert np.allclose([r['offset']/info['metresPerPixel'] for r in rows],
                       [-.27,-.18,-.09,0,.09,.18,.27,0,0])
    for k in ('eye','targets','patches'):
        assert centre[k]==rows[-1][k]==rows[-2][k],(k,folder)
    region=mask(info['px'],centre['patches'])
    n=int(region.sum())
    assert n>300,(folder,n)
    def colours(filename):
        with Image.open(folder/filename) as im:
            assert list(im.size)==info['px']
            return np.asarray(im.convert('RGB'),dtype=np.int16)[region]
    frames=np.stack([colours('roof-'+v['name']+'.png') for v in rows])
    def changes(a,b):
        diff=np.abs(a-b).max(axis=1)
        return dict(any=int((diff>0).sum()),above16=int((diff>16).sum()),max=int(diff.max()))
    repeat=changes(frames[3],frames[-1])
    order=changes(frames[3],frames[-2])
    original=changes(frames[3],colours('station2.png'))
    # Count reversals of jumps greater than 20 levels of luminance.
    # A single wire normally has one pass (light to dark to light).
    values=frames[:7]@[.2126,.7152,.0722]
    turns=transitions(values)
    # Keep screen coordinates and the seven samples so an isolated hairline
    # can be distinguished from a patch of depth-order reversals.
    y,x=np.where(region)
    details=[dict(x=int(x[i]),y=int(y[i]),levels=values[:,i].round(1).tolist())
             for i in np.flatnonzero(turns>=2)]
    report=dict(pixels=n,bays=info['covers'],stepMetres=info['step'],
                screenshot=original,repeat=repeat,reverseOrder=order,
                turns=[int((turns==j).sum()) for j in range(6)],
                twoOrMore=int((turns>=2).sum()))
    if clear:
        cleaned=np.stack([colours('roof-'+v['name']+'.png') for v in clear])@[.2126,.7152,.0722]
        remaining=transitions(cleaned)
        report['withoutCatenary']=int((remaining>=2).sum())
        report['sameLocation']=int(((remaining>=2)&(turns>=2)).sum())
        details=[dict(x=int(x[i]),y=int(y[i]),levels=values[:,i].round(1).tolist(),
                      withoutCatenary=cleaned[:,i].round(1).tolist())
                 for i in np.flatnonzero((turns>=2)|(remaining>=2))]
    (folder/'roof-turns.json').write_text(json.dumps(details,indent=1)+'\n')
    print(folder,report,flush=True)
    (folder/'roof-analysis.json').write_text(json.dumps(report,indent=1)+'\n')
    assert repeat['above16']==0 and original['above16']==0,folder
    if expected:assert order['above16']==0,folder
    return {**info,'frames':rows}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('candidate',type=Path)
    parser.add_argument('--reference',type=Path)
    args=parser.parse_args()
    if args.reference:
        ref=analyse(args.reference,0)
    info=analyse(args.candidate,36)
    if args.reference:
        # Includes the actual projected polygons, pose, train and time.
        assert {k:v for k,v in info.items() if k!='covers'}=={k:v for k,v in ref.items() if k!='covers'}

if __name__=='__main__':main()
