"""Use the same binary checks as the pilot for both new station collections."""
import argparse
import hashlib
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from assets import base,verify

parser=argparse.ArgumentParser()
parser.add_argument('--baseline-dist',type=Path,help='Also compare two npm run build outputs')
args=parser.parse_args()
meta=json.loads((base/'ground-stations.json').read_text())
for asset,names in [('station-senshu',('忠岡','和泉大宮')),('station-kyoshi',('孝子',))]:
    subset={n:meta[n] for n in names}
    verify(asset,subset,{row[0] for p in subset.values() for row in p['strips']})

def production(old,new):
    def hashes(root):
        return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest()
                for p in root.rglob('*') if p.is_file()}
    def single(root,pattern):
        result,=root.glob('assets/'+pattern)
        return result
    before,after=hashes(old),hashes(new)
    js=[single(folder,'index-*.js') for folder in (old,new)]
    excluded=['index.html','assets/index-*.js','assets/illustrated-*.js']
    def remainder(paths):
        return {k:v for k,v in paths.items() if not any(Path(k).match(g) for g in excluded)}
    data=remainder(after)
    for label in ('senshu','kyoshi'):
        for suffix in ('','-lite'):
            stem='station-'+label+suffix+'.glb'
            published=single(new,stem+'-*.gz')
            assert (base/(stem+'.gz')).read_bytes()==published.read_bytes()
            assert published.name.encode() in js[1].read_bytes()
            data.pop(str(published.relative_to(new)))
    assert data==remainder(before),'unexpected changes outside station or main bundles'
    for a,b in [(old/'index.html',new/'index.html'),
                tuple(single(folder,'illustrated-*.js') for folder in (old,new))]:
        assert a.read_text().replace(js[0].name,js[1].name)==b.read_text()
    print(json.dumps(dict(baseline=len(before),candidate=len(after),unchanged=len(data),
        renamedIndexImports=2,stationBundles=4,indexBytes=[p.stat().st_size for p in js])))

if args.baseline_dist:
    production(args.baseline_dist,Path('dist'))
