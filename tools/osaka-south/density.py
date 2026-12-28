"""Compare the same replacement envelope. Do not count preserved landmarks,
station buildings, backdrop blocks, or a Shell's Detail as a second building.
"""
from pathlib import Path
import argparse,csv,json
from results import ROUTES

ROOT=Path(__file__).resolve().parents[2]
PAIRS=[(6910,8510),(6010,6910),(4810,6010),(4210,4810),(3210,4210)]

def compare(baseline,calibration,plan):
    poses=json.loads(calibration.read_text())['poses']
    start=poses[0][0]
    def close(s,l):
        # Lateral distance at the same chainage in this game's coordinate
        # system. A rail may be on the Koya branch or the depot spur.
        return min(abs(l-v) for v in poses[round(s)-start][6].values())<=30
    def counts(rows,after):
        result=[]
        for a,b in [*PAIRS,(3210,8510)]:
            sel=[p for p in rows if a<=p[0]<b]
            near=[p for p in sel if close(*p[:2])]
            inset=.085 if after else 0
            size=lambda lots:round(sum((p[2]-inset)*(p[3]-inset) for p in lots))
            result.append([a,len(sel),len(near),size(sel),size(near)])
        assert all(result[-1][j]==sum(p[j] for p in result[:-1]) for j in [1,2])
        return result
    out={}
    out['proposed']=counts(plan['sites'],True)
    for path in sorted(baseline.glob('*.json')):
        if not path.stem.endswith(('-low','-pc')):continue
        data=json.loads(path.read_text())
        rows=counts(data['replaced'],False)
        assert rows[-1][1]==len(data['replaced'])
        out[path.stem]=rows
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('baseline',type=Path)
    parser.add_argument('calibration',type=Path)
    parser.add_argument('--output',type=Path)
    parser.add_argument('--reports',type=Path,help='Full candidate census with OSAKA_FOOTPRINTS=1, both qualities.')
    parser.add_argument('--out',type=Path,help='Write density and projected triangle comparisons as CSV.')
    args=parser.parse_args()
    plan=json.loads((ROOT/'src/world/field/osaka-south-lots.json').read_text())
    result=compare(args.baseline,args.calibration,plan)
    if args.output:args.output.write_text(json.dumps(result,indent=1)+'\n')
    print('s | buildings | within 30m | rectangular envelopes, m² | within 30m')
    for name,rows in result.items():print(name,rows)
    if args.reports:
        tables=[]
        comparisons=[]
        for route in ROUTES:
            reference=None
            for quality in ['pc','low']:
                key=route+'-'+quality
                data=json.loads((args.reports/(key+'.json')).read_text())
                baseline=json.loads((args.baseline/(key+'.json')).read_text())
                assert data['replaced']==baseline['replaced'],key
                mats=[(x['name'],x['matrix']) for x in data['objects'] if x['name'].startswith('osaka-Shell_OS_')]
                test=data['footprints']
                assert len(mats)==len(plan['sites'])==test['lots'] and not test['examples'],key
                if reference is not None:assert mats==reference,(route,'matrices')
                reference=mats
                assert {'pavement','drains','paint','park'}<=test['counts'].keys()
                for layer,count in sorted(test['counts'].items()):
                    assert count['triangles']>0 and not count['contacts'],(key,layer)
                    tables.append([route,quality,layer,count['triangles'],count['tests'],count['contacts']])
                for (lo,hi),before,after in zip([*PAIRS,(3210,8510)],result[key],result['proposed']):
                    assert before[0]==after[0]==lo and before[1]<after[1] and before[2]<after[2]
                    comparisons.append([route,quality,lo,hi,*before[1:],*after[1:]])
        print(len(tables),'layers',sum(x[-3] for x in tables),'triangles',sum(x[-2] for x in tables),'tested pairs')
        if args.out:
            args.out.mkdir(exist_ok=True,parents=True)
            for path,columns,rows in [
                ('land','route quality layer triangles tested_pairs contacts',tables),
                ('density','route quality from to lots_before near_before m2_before near_m2_before lots_after near_after m2_after near_m2_after',comparisons)
            ]:
                with (args.out/(path+'.csv')).open('w',newline='') as fp:
                    writer=csv.writer(fp,lineterminator='\n')
                    writer.writerow(columns.split())
                    writer.writerows(rows)
    elif args.out:parser.error('--out requires --reports')
