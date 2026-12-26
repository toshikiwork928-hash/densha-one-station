"""Verify both measured view lists before storing the comparison."""
import sys, json, csv
from pathlib import Path

def load(file):
    rows={}
    for line in Path(file).read_text().splitlines():
        key, data = line.split(' ', 1)
        assert key not in rows
        rows[key]=json.loads(data)
    assert set(rows)=={f'{i}-{w}' for i in range(8) for w in (960,320,393)}
    return rows

a,b=map(load,sys.argv[1:3])
with Path(sys.argv[3]).open('w') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(['view','s','lat','oldCalls','newCalls','oldTriangles','newTriangles'])
    for key,x in a.items():
        y=b[key]
        assert x['s']==y['s'] and x['l']==y['l']
        writer.writerow([key,x['s'],x['l'],x['calls'],y['calls'],x['tri'],y['tri']])
