"""Aggregate actual meshes, transverse sections, camera volumes and crossings.

Usage: python3 tools/osaka-south/results.py /tmp/geometry /tmp/sweep-base [--out folder]
"""
from collections import Counter
import argparse,csv,json,math
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROUTES=['namba','namba-up','namba-izumisano','izumisano-namba',
        'namba-kishiwada-up','kishiwada-namba','airport-namba','airport-namba-up']

def visibility(folder):
    """All instances submitted to the colour pass with wet pre-passes."""
    names=('mode width height step n active prePasses lots peak detail close visible '
           'entries exits nearMin exitMin handoffs releases enteredAt leftAt').split()
    rows=[]
    for route in ROUTES[:2]:
        for q in ['pc','low']:
            result=json.loads((folder/f'{route}-local-{q}-lod.json').read_text())
            assert result['low']==(q=='low')
            data=result['summary']
            assert {(r['mode'],r['width']) for r in data}=={(m,w) for m in [0,2,3] for w in [320,393,844,1100]}
            assert len(data)==12 and sum(r['n'] for r in data)*2942==result['comparisons']
            for r in data:
                assert 0<r['step']<1.2 and r['n']>4300 and r['prePasses']>250
                assert r['peak']<2942 and r['close']>0 and r['entries']==r['farNew']
                assert r['active']>r['n']*.7
                for event in ['nearMin','exitMin']:
                    if r[event] is not None:assert r[event]>=(440 if q=='low' else 575)
                if q=='low':assert r['detail']==r['handoffs']==r['releases']==0
                else:
                    if r['mode']==0:assert r['handoffs']>0
                    if r['mode']==2:assert r['releases']>0
                    if r['handoffs']:assert r['enteredAt']<=99.1
                    if r['releases']:assert r['leftAt']>=113.9
                rows.append([route,q,*[r[k] for k in names]])
            print(route,q,result['comparisons'],'building checks')
    return ['route','quality',*names],rows

def inspect(geometry,baseline,routes):
    sites=json.loads((HERE.parents[1]/'src/world/field/osaka-south-lots.json').read_text())['sites']
    tables={
      'geometry': ('route service quality lots sites_9 support_min support_max contact_sheets max_error_m matched_pairs mesh_tests roads '
                   'line_samples triangle_box_tests markers mast_spans sections section_tests underpass_segments underpass_tests '
                   'contacts foundation_faults folds degenerate_sections road_internal road_edges').split(),
      'sections':'route quality key expected samples stone_min stone_max largest_gap max_added'.split(),
      'equipment':'route quality triangles tight_candidates wide_candidates shoulders channel mast portal witness peg park'.split(),
      'crossings':'route quality reference lanes joined_ends max_joint_gap max_tip_gap beams main branch'.split(),
      'sweep':'route quality case samples baseline_hits candidate_hits layer nearest_s farthest_s'.split()}
    rows={k:[] for k in tables}
    for route in routes:
        service='airport' if route.startswith('airport-') else 'local'
        normal=None
        for q in ['pc','low']:
            stem=f'{route}-{service}-{q}.json'
            case=json.loads((geometry/stem).read_text())
            low=q=='low'
            assert case['low']==low
            assert case['shells']==len(sites)==2942 and case['details']==(0 if low else len(sites))
            assert [lot['site'] for lot in case['lots']]==sites
            assert not case['contacts'] and not case['foundations'],(stem,case['contacts'][:5],case['foundations'][:5])
            assert case['support']==9*len(sites) and case['lowest']>0 and case['highest']<.25
            sheets=case['shadows']
            assert sheets['expected']==sheets['found'] and sheets['found']>750 and sheets['error']<.006
            assert not case['folds'] and not case['degenerates'] and case['minTurn']>0
            assert case['lineStep']>=30000 and case['roads']>=14000 and case['meshTests']>100000 and case['pairs']>30000
            assert case['axial']<.005
            m=case['mounting']
            assert m['checked']>=950 and not m['missed'] and m['mast']==2*case['spans']
            assert m['park']==(1 if low else 2)
            # "joints" counts intersections attempted against actual
            # triangles. Mast detail is absent at the lower setting.
            assert case['joints']>20000
            equipment=case['equipment']
            groups=['shoulders','channel','Mast','Portal','Witness','Peg','park']
            assert set(equipment).issubset(groups),equipment
            assert case['probes']>=case['count']['slab+bed']>90000
            assert sum(equipment.values())==case['joints']>case['tightJoints']>0
            assert equipment['shoulders']>0
            rows['equipment'].append([route,q,case['probes'],case['tightJoints'],case['joints'],
                                      *[equipment.get(k,0) for k in groups]])
            if not low:normal=case
            else:
                assert case['joints']<=normal['joints']
                for key in ['lots','profile','fixtures','beds','spans','support','lowest','highest','shadows']:
                    assert case[key]==normal[key],(stem,key)
            bed,roads=case['beds'],case['passages']
            assert not bed['failures'] and bed['samples']==3455 and bed['tests']>1_000_000,(stem,bed['failures'][:4])
            for section,t in bed['table'].items():
                if t['expect']=='shoulder':assert t['opening']<=.05
                else:assert t['addition']==0
                rows['sections'].append([route,q,section,*[t[k] for k in ['expect','count','minimum','maximum','opening','addition']]])
            assert roads['segments'] and roads['tests'] and not roads['issues'] and not roads['edges'],(
                    stem,roads['segments'],roads['tests'],roads['issues'][:2],roads['edges'][:2])
            assert [p['s'] for p in roads['links']]==[5293,6550,7650]
            for p in roads['links']:
                lanes=p['road']
                assert len(lanes)==2 and all(len(l['trace'])==6 and all(map(math.isfinite,l['trace'])) for l in lanes)
                supports=[t for lane in lanes for t in lane['support']]
                assert len(supports)==4 and not any(t['joint'] for t in supports),(stem,p['s'],supports)
                depths=Counter(o['depth'] for o in p['beams'])
                assert depths[1.1]==8 and depths[1]==(8 if p['s']==6550 else 0)
                assert sum(depths.values())==depths[1.1]+depths[1]
                rows['crossings'].append([route,q,p['s'],len(lanes),len(supports),max(t['joint'] for t in supports),
                      max(t['end'] for t in supports),sum(depths.values()),depths[1.1],depths[1]])
            rows['geometry'].append([route,service,q,*[case[n] for n in ['shells','support','lowest','highest']],
                sheets['found'],sheets['error'],*[case[n] for n in ['pairs','meshTests','roads','lineStep','joints']],m['checked'],case['spans'],
                bed['samples'],bed['tests'],roads['segments'],roads['tests'],len(case['contacts']),len(case['foundations']),
                case['folds'],case['degenerates'],len(roads['issues']),len(roads['edges'])])
            if route in ROUTES[:2]:
                old=json.loads((baseline/stem).read_text())['sweep']
                new=case['sweep']
                assert new['samples']==old['samples']==343800 and len(new['cases'])==24
                assert new['cases']==old['cases'] and new['hits']==old['hits'],stem
                for view,samples in new['cases'].items():
                    hits=[h for h in new['hits'] if h['tag']==view]
                    present=[h for h in old['hits'] if h['tag']==view]
                    if hits:
                        assert route=='namba-up' and view.endswith('-2')
                        assert all(h['label']=='stations/body' and h['cut']=='near' for h in hits)
                    s=[h['station'] for h in hits]
                    rows['sweep'].append([route,q,view,samples,len(present),len(hits),hits[0]['label'] if hits else '',
                                           min(s) if s else '',max(s) if s else ''])
            print(stem,'ok',case['shells'],'lots',bed['samples'],'sections',roads['tests'],'carriageway tests')
    return tables,rows

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('geometry',type=Path)
    ap.add_argument('baseline',type=Path)
    ap.add_argument('--out',type=Path)
    ap.add_argument('--visibility',type=Path)
    ap.add_argument('--routes',nargs='+',choices=ROUTES)
    args=ap.parse_args()
    headers,rows=inspect(args.geometry,args.baseline,args.routes or ROUTES)
    if args.visibility:
        headers['visibility'],rows['visibility']=visibility(args.visibility)
    if args.out:
        args.out.mkdir(exist_ok=True,parents=True)
        for key,data in rows.items():
            assert all(len(row)==len(headers[key]) for row in data)
            with (args.out/(key+'.csv')).open('w',newline='') as f:
                writer=csv.writer(f,lineterminator='\n')
                writer.writerow(headers[key])
                writer.writerows(data)
