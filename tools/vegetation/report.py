"""Regenerate docs/vegetation/coverage.md from the two complete audit runs."""
import collections
import json
from pathlib import Path

docs = Path(__file__).resolve().parents[2] / 'docs'
out = docs / 'vegetation'
tables = [row.split('|')[1:-1] for row in (docs / 'scenery-coverage.md').read_text().splitlines() if row.startswith('|')]
expected = {row[0]: int(row[1]) for row in tables if len(row)==6 and row[1].isdigit()}
routes = {row[0]: int(row[3])-1 for row in tables if len(row)==5 and row[3].isdigit()}
assert len(routes)==31 and len(expected)==48 and sum(routes.values())==357
keys = {'〜'.join(sorted(s.split('〜'))): s for s in expected}
mainland_points = json.loads(Path(__file__).with_name('mainland-points.json').read_text())
report = {}
for quality in ('pc','low'):
    lines = [json.loads(line) for line in (out / (quality+'.jsonl')).read_text().splitlines()]
    assert len(lines)==31 and {line['id'] for line in lines}==set(routes)
    groups = collections.defaultdict(list)
    for line in lines:
        assert not line['alarms'], (line['id'], line['alarms'][:3])
        assert quality==line['quality'] and len(line['sections'])==routes[line['id']]
        for part in line['sections']:
            groups[keys[part['name']]].append((line['id'],part['trees'],part['grass']))
    assert {k: len(v) for k,v in groups.items()}==expected
    matches=[r for r in lines if r['plotsAtIharanosato'][0]['available']]
    assert len(matches)==10
    for r in matches:
        for site,root in zip(r['plotsAtIharanosato'],(6003.85,6950.91),strict=True):
            assert root in site['drawn'] and site['planned']==len(site['drawn']), (r['id'],site)
    if quality=='pc': reference={r['id']:r['plotsAtIharanosato'] for r in lines}
    else: assert reference=={r['id']:r['plotsAtIharanosato'] for r in lines}
    airport=[r['rinkuRoots'] for r in lines if 'rinkuRoots' in r]
    assert airport==[[s for s,l in mainland_points]]*6, airport
    report[quality]=groups
    # A grass surface can remain visible when an entire section has lost
    # its trees. Surface counts must never hide a regression in root counts.
    missing = [(name, line) for name, group in groups.items() for line, trees, _ in group if not trees]
    print(quality, 'roots, grass batches', [sum(v[i] for g in groups.values() for v in g) for i in (1,2)],
          'sections with no roots', missing)
    assert not missing, 'Review missing vegetation against land use and the short route before accepting the new survey.'

# Resolve every missing through-service root to an observed obstruction.
# Reject a changed selection until the placement survey has been reconciled.
allocation={r['id']:r for r in map(json.loads,(out/'plots-allocation.jsonl').read_text().splitlines())}
short=set().union(*(s['drawn'] for s in reference['izumisano']))
assert len(short)==sum(s['available'] for s in reference['izumisano'])
common=short.copy()
for route,sites in reference.items():
    if not sites[0]['available']:
        continue
    drawn=set().union(*(s['drawn'] for s in sites))
    exclusions=allocation[route]['excluded']
    assert drawn<=short and short-drawn=={point for point,reasons in exclusions}, route
    assert all(reasons and set(reasons)<={'bed','house'} for point,reasons in exclusions),route
    common.intersection_update(drawn)
for r in allocation.values():
    if 'excess' in r:
        assert r['before']-r['excess']+r['plots']+r.get('street',0)==r['max']<=2400,r
print('garden roots shared by all services',len(common),'of',len(short))

mainland=list(map(json.loads,(out/'mainland.jsonl').read_text().splitlines()))
assert len(mainland)==6 and len({r['id'] for r in mainland})==6
for row in mainland:
    assert row['budget']['total']<=row['budget']['max']<=2400
    for g in report.values():
        for name,n in zip(('泉佐野〜りんくうタウン','りんくうタウン〜関西空港'),row['new'],strict=True):
            assert n and n==next(count for key,count,_ in g[name] if key==row['id'])
shared=set.intersection(*({tuple(p) for p in r['roots']} for r in mainland))
assert all(any(s==a and l==b for s,l,_ in shared) for a,b in mainland_points)
# Compare these in the same short-route coordinates. Projecting from the
# opposite track shifts the edges of the 66 m band by one track spacing.
near = {tuple(p) for p in next(r for r in mainland if r['id']=='airport')['roots'] if abs(p[1])<=66}
assert near and all({tuple(p) for p in r['roots'] if abs(p[1])<=66}==near for r in mainland)
print('same near sites across service lengths and directions',len(near))
print('mainland roots shared by all services',len(shared),collections.Counter(k for _,_,k in shared))

head = """# 共通植生の配置検査

[条件と限界](README.md)　[PC](pc.jsonl)　[軽量](low.jsonl)

各列は対象コースごとの最小〜最大。樹木欄は共通の高木・低木の根元数（遠景との二重計上なし）、草地欄は地図の草地とりんくうの公園への材質割当回数。専用の公園上面は同じ場所を二重計上しない。軌道上の最近点と草地の最初の頂点で駅間に振り分けるため、駅前・境界・長い面では隣の駅間に数える場合がある。沿線の実本数や、同時に画面内に描く本数ではない。土台から分けた外構の低木は1株ごとに含める。専用の桜や建物と一体のままの植込みは含めない。地図由来の木の上限2,400本とは別の集計。草地の有無にかかわらず木が0になった場合は、現地の土地利用と比較元の配置を再確認する。

|駅間|コース数|樹木 PC|樹木 軽量|草地 PC|草地 軽量|
|---|---:|---:|---:|---:|---:|
"""
def span(values):
    lo,hi=min(values),max(values)
    return str(lo) if lo==hi else f'{lo}〜{hi}'

with (out / 'coverage.md').open('w') as f:
    f.write(head)
    for section,count in expected.items():
        numbers = [span([v[i] for v in groups[section]]) for i in (1,2) for groups in report.values()]
        f.write('|'+ '|'.join([section,str(count),*numbers])+'|\n')
