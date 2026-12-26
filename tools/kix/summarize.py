"""Write numerical evidence. Input tree layout is documented in docs/kix."""
import gzip,json,sys,hashlib
from pathlib import Path
root=Path(sys.argv[1])
out=Path('docs/kix')
reg=root/'reg'
def rows(path):
    return [json.loads(line) for line in path.read_text().splitlines() if line.startswith('{')]
def records(name):return {r['id']:r for r in rows(reg/name)}
def digest(lines):return hashlib.sha256(('\n'.join(sorted(lines))+'\n').encode()).hexdigest()
def report(name):return [s for s in (reg/name).read_text().splitlines() if s.startswith('  s ')]
def views(folder):return {r['key']:r for r in rows(root/folder/'views.jsonl')}
old,new=views('old'),views('final')
pairs={}
for k in old.keys()&new.keys():
    a,b=old[k],new[k]
    assert all(a[x]==b[x] for x in ['cam','trainS','v','fov','light'])
    pairs[k]=[a,b]
print('pairs',len(pairs))
for mobile in [False,True]:
    a=[v for k,v in pairs.items() if ('1152' not in k)==mobile]
    print('low' if mobile else 'mid',len(a),[(min(v[i]['calls'] for v in a),max(v[i]['calls'] for v in a),max(v[i]['triangles'] for v in a)) for i in (0,1)])
glb={}
for quality in ['low','mid']:
    g=json.loads((root/'final'/('glb-'+quality+'.json')).read_text())
    assert not g['hits'] and not g['samples']['hits']
    for k,n in dict(Bore=18,Mouth=2,ParkingPier=18,MeshWall=118,RinkuBoard=4).items():assert g['result']['South_Shell_'+k]['count']==n
    glb[quality]=[g,json.loads((root/'final'/('airport-'+quality+'-load.json')).read_text())]
boards=(root/'boards-final').read_text().splitlines()
assert len(boards)==32 and all(r.endswith(' []') for r in boards)
checks={}
for id in ('airport','airport-up'):
    a,b=[report(ver+id) for ver in ['kix-old-','kix-']]
    assert a and sorted(a)==sorted(b)
    base,cand=[records(ver+'-roads')[id] for ver in ('kix-old','kix')]
    assert base['firstHoles']==cand['firstHoles'] and cand['holes']==len(base['firstHoles'])
    assert not cand['blocks'] and not cand['pathBlocks']
    d=records('decks')[id]
    assert not d['contacts'] and not any(t['gap']<4 for t in d['cross'])
    assert all(c['bottom']<=c['ground']+.05 and abs(c.get('gap',0))<.001 for c in d['columns'])
    checks[id]=dict(clearance=[a,b],digest=digest(a),roads=[base,cand],decks=d)
    print(id,len(b),cand['holes'],len(d['columns']),min(t['gap'] for t in d['cross']))
evidence=dict(base='68ea5d2d12eeb897434d00d28e93ea052d30bab7',pairs=pairs,boards=boards,checks=checks,glb=glb,
    access=rows(reg/'access'),island=(reg/'island').read_text(),regression=(root/'stages').read_text(),bake=(root/'bake').read_text())
if 'full' in sys.argv:
    evidence['drive']={k:[json.loads((root/f/(k+'-low.json')).read_text()) for f in ('published','runs')] for k in ('airport-up','airport')}
    evidence['settled']=[json.loads((root/f/'airport-up-low.json').read_text()) for f in ['settle-8960','settle-8961']]
    for a,b in list(evidence['drive'].values())+[evidence['settled']]:
        assert all(a[k]==b[k] for k in ('rows','setup','frames','log')) and not b['errors']
    evidence['camera']=json.loads((root/'camera/airport-up-low.json').read_text())
    a,b=evidence['settled'][1],evidence['camera']
    assert a['rows']==b['rows'] and a['log']==b['log']
    assert [i for i,(p,q) in enumerate(zip(a['frames'],b['frames'])) if p!=q]==[1]
    evidence['logs']={p.name:p.read_text()[-1500:] for p in reg.iterdir() if ':' in p.name or p.name=='build'}
(out/'qa.json.gz').write_bytes(gzip.compress(json.dumps(evidence,ensure_ascii=False,sort_keys=True).encode(),mtime=0))
