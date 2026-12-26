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
    report[quality]=groups
    print(quality, 'roots, grass batches, both zero', [sum(v[i] for g in groups.values() for v in g) for i in (1,2)],
          sum(not (v[1] or v[2]) for g in groups.values() for v in g))
head = """# 共通植生の配置検査

[条件と限界](README.md)　[PC](pc.jsonl)　[軽量](low.jsonl)

各列は対象コースごとの最小〜最大。樹木欄は共通の高木・低木の根元数（遠景との二重計上なし）、草地欄は既存の草地メッシュへの材質割当回数。軌道上の最近点と草地の最初の頂点で駅間に振り分けるため、駅前・境界・長い面では隣の駅間に数える場合がある。沿線の実本数や、同時に画面内に描く本数ではない。専用の桜や建物一体の植込みは含めない。0 は実測のまま残す。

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
