"""Validate all 39 before/after camera pairs and record WebGL frame cost."""
import json,sys,csv
from pathlib import Path

def read(prefix):
    rows={}
    for route in ('kishiwada','izumisano'):
        for line in Path(prefix+'-'+route).read_text().splitlines():
            if line.startswith('BANK ') or '-detail-' in line:continue
            key,row=line.split(' ',1)
            rows[key]=json.loads(row)
    assert len(rows)==39
    return rows

old,new=map(read,sys.argv[1:3])
writer=csv.writer(sys.stdout,lineterminator='\n')
writer.writerow(['view','s','l','look_s','look_l','oldCalls','newCalls','oldTriangles','newTriangles'])
for key,b in sorted(new.items()):
    a=old[key]
    assert all(a[k]==b[k] for k in ['s','l','ls','ll'])
    writer.writerow([key,b['s'],b['l'],b['ls'],b['ll'],a['calls'],b['calls'],a['tri'],b['tri']])
