"""Require identical camera coordinates for every before/after pair."""
import sys, json, csv
from pathlib import Path

def load(file, expected, reverse):
    rows={}
    for line in Path(file).read_text().splitlines():
        if reverse and '-namba-up-320-' not in line:continue
        key, data = line.split(' ', 1)
        assert key not in rows
        rows[key]=json.loads(data)
    assert set(rows)==expected
    return rows

def compare(old,new,out,expected,reverse=False):
    a,b=[load(file,expected,reverse) for file in (old,new)]
    with out.open('w') as f:
        writer=csv.writer(f,lineterminator='\n')
        writer.writerow(['view','s','lat','oldCalls','newCalls','oldTriangles','newTriangles'])
        for key,x in a.items():
            y=b[key]
            assert x['s']==y['s'] and x['l']==y['l']
            writer.writerow([key,x['s'],x['l'],x['calls'],y['calls'],x['tri'],y['tri']])

dest=Path(sys.argv[3])
compare(sys.argv[1],sys.argv[2],dest,{f'{i}-{w}' for i in range(8) for w in (960,320,393)})
if len(sys.argv)>4:
    compare(sys.argv[4],sys.argv[5],dest.with_name('down.csv'),
            {f'{i}-namba-up-320-{p}' for i in range(8) for p in ('mid','arrival')},True)
