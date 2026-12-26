"""Compare complete checker logs. Arguments: old/new clearance, old/new roads, destination."""
import collections, gzip, json, re, sys
from pathlib import Path
a, b, c, d, out = map(Path,sys.argv[1:])
out.mkdir(exist_ok=True,parents=True)
def clearance(p):
    rows={}
    for line in p.read_text().splitlines():
        m=re.match(r'(\S+) local: 違反 (\d+) 群（三角形 (\d+)、標本 (\d+)',line)
        if m:
            route=m[1]
            rows[route]=dict(groups=int(m[2]),triangles=int(m[3]),samples=int(m[4]),hits=[])
        elif line.startswith('  s '):
            rows[route]['hits'].append(line.strip())
    for row in rows.values():
        assert len(row['hits'])==row['groups']
    return rows
def roads(p):
    rows={}
    for line in p.read_text().splitlines():
        if not line.startswith('{"id"'):continue
        row=json.loads(line)
        assert len(row['firstHoles'])==row['holes'] and len(row['firstBlocks'])==row['blocks']
        rows[row['id']]=row
    return rows
def diff(old,new):
    def counted(rows):return collections.Counter(json.dumps(x,ensure_ascii=False,sort_keys=True) for x in rows)
    before,after=counted(old),counted(new)
    return dict(added=list(map(json.loads,(after-before).elements())),removed=list(map(json.loads,(before-after).elements())))
left,right,paths,changed=clearance(a),clearance(b),roads(c),roads(d)
assert len(left)==6 and left.keys()==right.keys()==paths.keys()==changed.keys()
md=['# 普通列車の建築限界・生成後の道路検査','',
    '建築限界は0.4m標本で、旧→新の違反群数を表示。位置・高さ・部材・色・標本数を含む表示行単位の差。道路は未舗装判定と支障判定の全点を比較。既存の違反が1件でもあれば厳格判定は失敗。','',
    '|コース|建築限界|増／減|未舗装|支障|道路増／減|','|---|---:|---:|---:|---:|---:|']
data={}
for route,x in left.items():
    y=right[route]
    r,t=paths[route],changed[route]
    track=diff(x['hits'],y['hits'])
    road=diff(r['firstBlocks']+r['firstHoles'],t['firstBlocks']+t['firstHoles'])
    def counts(z):return f"{len(z['added'])}／{len(z['removed'])}"
    md.append(f"|{route}|{x['groups']}→{y['groups']}|{counts(track)}|{r['holes']}→{t['holes']}|{r['blocks']}→{t['blocks']}|{counts(road)}|")
    data[route]=dict(clearance=dict(before=x,after={k:v for k,v in y.items() if k!='hits'},delta=track),roads=dict(before=r,after={k:v for k,v in t.items() if not k.startswith('first')},delta=road))
(out/'checks.json.gz').write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False).encode(),mtime=0))
(out/'checks.md').write_text('\n'.join(md)+'\n\n[元の全判定と差分](checks.json.gz)（JSON、gzip圧縮）。道路ログの firstHoles / firstBlocks は件数上限を外した全件。\n')
