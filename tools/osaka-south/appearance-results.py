"""Aggregate real street, roof and pane lottery runs on all 28 configurations."""
import argparse,csv,hashlib,json
from pathlib import Path
from results import ROUTES

ROOT=Path(__file__).resolve().parents[2]

def inspect(folder,route,q,config,plan):
    files=[folder/f'{route}-{stage}-{q}-{config}.json' for stage in ('reference','check')]
    original,current=[json.loads(f.read_text()) for f in files]
    assert original==current,files
    if config=='fallback':plan=plan.get('withoutHamadera',plan)
    row=[route,q,config]
    for name in ['street','block','window']:
        layer=current[name]
        # The last road is the state probe for the first platform.
        probe=int(name=='street')
        inside,outside=layer['inner'],layer['outer']
        assert inside['rows']+outside['rows']-probe==layer['size']==plan[name][0],(files,name)
        for stream,local in ((inside,True),(outside,False)):
            for field in ('rows','draws'):
                assert sum(run[field] for run in layer['runs'] if run['local']==local)==stream[field]
        row.extend([outside['rows']-probe,inside['rows'],outside['draws'],inside['draws']])
    row.append(hashlib.sha256(json.dumps(current,sort_keys=True,separators=(',',':')).encode()).hexdigest())
    return row

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('--out',type=Path)
    args=p.parse_args()
    plans=json.loads((ROOT/'src/world/north/namba-appearance.json').read_text())
    rows=[inspect(args.folder,route,q,config,plans[route]) for route in ROUTES for q in ['pc','low']
          for config in (['normal'] if route in ROUTES[:2] else ['normal','fallback'])]
    assert len(rows)==28
    cols=[f'{layer}_{field}'+('_with_probe' if layer=='street' and field=='outer_draws' else '')
          for layer in ['street','block','window'] for field in ['outer','inner','outer_draws','inner_draws']]
    print('verified',len(rows),'cases',dict(zip(cols,map(sum,zip(*(row[3:-1] for row in rows))))))
    if args.out:
        with args.out.open('w',newline='') as f:
            writer=csv.writer(f,lineterminator='\n')
            writer.writerow(['route','quality','hamadera',*cols,'same_sha256'])
            writer.writerows(rows)
