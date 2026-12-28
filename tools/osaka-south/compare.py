"""Compare two runs by their entire journey, train, camera and rendering data.

Args: QA_OUT candidate [case ...] [--baseline base] [--save file.csv]
Only the local reference photo has a separate, matching service folder.
"""
import argparse,csv,gzip,json,statistics
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[2]
TERMINAL=['pc-downseam','pc-upseam']
FIXED=['trace-downfixed','trace-downlensfixed']
BASIC=['photo-photo','pc-downentry','pc-up','phone-downentry','phone-upbrief']
PHOTO=['photo-photo','photo-photomid','photo-photocab','photo-photocabmid']
LIGHT=['pc-downeveningbrief','phone-upeveningbrief','pc-uphighbrief','phone-downhighbrief']
CASES=BASIC+FIXED+TERMINAL+['phone-upentry','pc-downlowbrief','pc-uplowbrief',
 'wide-downbrief','small-upnightbrief','pc-downnightbrief','pc-upnightbrief','phone-downnightbrief',
 'pc-upentry','pc-downbrief','small-downbrief','small-upbrief','wide-upbrief',
 'phone-downmidbrief','phone-upmidbrief']+PHOTO[1:]+LIGHT
FIELDS=['route','train','from','destination','startClock','timeOfDay','env','headStyle',
 'stops','car','cars','service','start','lead','camera','shadows','shots','stations',
 'quality','menu','version','controls','result']
IGNORED={'api','draws','rays'} # may differ in the installed geometry
METRICS=['calls','triangles']

def read(folder,name):
    return json.loads((folder/(name+'.json')).read_text())

def source(root,tag,case):
    if case=='photo-photo' and tag=='base':tag='ref'
    return root/tag/case

def check_assets(reference,meta,case,shipping):
    low=meta['quality']=='low'
    asset='osaka-south'+('-lite' if low else '')+'.glb.gz'
    # A fresh TOP opens southbound. Changing direction in the live
    # chooser performs location.reload(). The Playwright response stream
    # spans both documents, while Web Performance tracks only the last.
    navigations=2 if case in ('phone-upentry','pc-upentry') else 1
    if navigations==2:
        assert meta['menu'][0]=='izumisano-namba' and meta['controls']['input']
        north='namba-city'+('-lite' if low else '')+'.glb.gz'
        for page in (reference,meta):
            assert [q for q in page['assets'] if q[0].startswith('namba-city')]==[[north,200]]*2,case
            assert [(q['file'],q['status']) for q in page['downloads']
                    if q['file'].startswith('namba-city')]==[(north,200)],case
    assert [q for q in meta['assets'] if q[0].startswith('osaka-south')]==[[asset,200]]*navigations,case
    downloaded=[q for q in meta['downloads'] if q['file'].startswith('osaka-south')]
    assert [(q['file'],q['status']) for q in downloaded]==[(asset,200)],(case,downloaded)
    if shipping:
        with gzip.open(ROOT/'src/world/field'/asset,'rb') as glb:
            assert len(glb.read())==downloaded[0]['bytes'],(case,downloaded[0]['bytes'])

def loader_controls(root):
    # Start with two valid reports. Alter in-memory copies, never the files.
    from copy import deepcopy
    total=0
    for case in ['phone-downentry','phone-upentry']:
        before,after=[read(source(root,t,case),'stats')['meta'] for t in ('base','final')]
        check_assets(before,after,case,True)
        for fault in (['missing','extra','wrong quality','extra resource']+
                      (['missing reference'] if case=='phone-upentry' else [])):
            report=deepcopy(after)
            responses=report['assets']
            i=next(i for i,r in enumerate(responses) if r[0].startswith('osaka-south'))
            if fault=='missing':responses.pop(i)
            if fault=='extra':responses.append(responses[i])
            if fault=='wrong quality':responses[i][0]='osaka-south.glb.gz'
            if fault=='extra resource':
                rows=report['downloads']
                rows.append(next(x for x in rows if x['file'].startswith('osaka-south')))
            if fault=='missing reference':responses.remove(['namba-city-lite.glb.gz',200])
            try:check_assets(before,report,case,True)
            except AssertionError:total+=1
            else:raise AssertionError((case,'undetected',fault))
    assert total==9
    print('detected',total,'deliberate load errors')

def compare(root,case,candidate,baseline='base',shipping=True):
    base=source(root,baseline,case)
    path=source(root,candidate,case)
    a,b=read(base,'stats'),read(path,'stats')
    assert read(base,'journey')==read(path,'journey'),case+' movement'
    assert not (a['errors'] or a['warnings'] or b['errors'] or b['warnings']),case+' console'
    for k in FIELDS:
        x,y=a['meta'].get(k),b['meta'].get(k)
        assert x==y,(case,k,str(x)[:300],str(y)[:300])
    meta=b['meta']
    low=meta['quality']=='low'
    check_assets(a['meta'],meta,case,shipping)
    count=len(b['stats'])
    expected=1 if case in PHOTO else 5 if 'brief' in case else {
        'trace-downfixed':29,'trace-downlensfixed':17,'pc-downseam':23,'pc-upseam':24
    }.get(case,17)
    assert len(a['stats'])==count==expected,(case,count)
    if case not in FIXED+PHOTO:
        assert meta['result']['state']=='result' and len(meta['result']['stops'])>=5
    content=Counter()
    for x,y in zip(a['stats'],b['stats']):
        name=y['name']
        if case in PHOTO:
            assert meta['train']=='6821' and y['hud']=='7:39:22'
            assert int(y['v']*3.6)==71 and round(y['remaining'])==410
            assert y['mode']==(0 if 'cab' in case else 2)
            if 'cab' in case:
                for tag,row in ((candidate,y),(baseline,x)):
                    other=case.replace('cab','')
                    oblique=source(root,tag,other)
                    peer,=read(oblique,'stats')['stats']
                    assert read(oblique,'journey')==read(source(root,tag,case),'journey')
                    for k in ['s','canonical','t','clock','v','remaining','notch','head','env','px','doors']:
                        assert peer[k]==row[k],(tag,case,k)
                    assert peer['mode']==2 and row['eye']!=peer['eye']
            assert (path/(name+'-hud.png')).stat().st_size>1024
        for k in (x.keys()|y.keys())-IGNORED:
            assert x.get(k)==y.get(k),(case,name,k,x.get(k),y.get(k))
        for folder in base,path:
            assert (folder/(name+'.png')).stat().st_size>1024
        assert not y['lost'] and (y['mode']=='fixed' or y['mode']==y['realMode'])
        draws=y['draws']
        shell=sum(k.startswith('osaka-Shell_OS_') for k in draws)
        detail=sum(k.startswith('osaka-Detail_OS_') for k in draws)
        content.update(shell=int(shell>0),detail=int(detail>0))
        # On the up local at 8350 the whole 3210..8240 residential area
        # is behind the cab. That view belongs to the Namba seam audit.
        seam=meta['menu'][0]=='izumisano-namba' and y['canonical']>8240
        if case not in FIXED+TERMINAL and not seam:assert shell,(case,name,'no house')
        if low:assert not detail,(case,name,'detail in low')
        if (path/(name+'-parity.json')).exists():
            check=read(path,name+'-parity')
            assert check['pixels']==0 and check['unculled']['triangles']>=check['culled']['triangles']
            content.update(parity=1)
        yield [case,name,meta['train'],meta['quality'],round(y['canonical'],3),round(y['clock'],3),
               round(y['v']*3.6,3),y['mode'],*y['px'],shell,detail,
               *[z['api'][m] for m in METRICS for z in (x,y)]]
    assert content['shell'] and (low or content['detail']),case
    def avg(v,metric):
        return round(statistics.mean(row['api'][metric] for row in v['stats']),1)
    print(case,meta['train'],count,dict(content),' | ',
          ' '.join(f"{m} {avg(a,m)} → {avg(b,m)}" for m in METRICS))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('root',type=Path)
    ap.add_argument('candidate')
    ap.add_argument('cases',nargs='*')
    ap.add_argument('--baseline',default='base')
    ap.add_argument('--save',type=Path)
    ap.add_argument('--trial',action='store_true',help='Skip byte-size match for a superseded GLB.')
    ap.add_argument('--check-loads',action='store_true',help='Exercise misreported loads on both phone entry cases.')
    args=ap.parse_args()
    if args.check_loads:loader_controls(args.root)
    rows=[]
    for case in args.cases or CASES:
        rows.extend(compare(args.root,case,args.candidate,args.baseline,not args.trial))
    if args.save:
        with args.save.open('w',newline='') as fp:
            out=csv.writer(fp,lineterminator='\n')
            out.writerow('case view train quality s clock_s km_h mode width height shell_types detail_types draws_before draws_after triangles_before triangles_after'.split())
            out.writerows(rows)
    print(len(rows),'matched views')
if __name__=='__main__':main()
