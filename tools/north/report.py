"""Match identical inspection coordinates and summarize browser captures."""
import json,csv,sys,statistics,math
from pathlib import Path
before,after,out=map(Path,sys.argv[1:])
def parse(log):
    frames={}
    for line in log.read_text().splitlines():
        if '-namba' not in line: continue
        name,raw=line.split(' ',1)
        frames[name]=json.loads(raw)
    return frames
old,new=parse(before),parse(after)
assert len(new)==len(old)==96
with (out/'frames.csv').open('w') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['frame','s','lat','baseCalls','calls','baseTriangles','triangles','baseReadMs','readMs'])
    for name,a in old.items():
        b=new[name]
        assert a['s']==b['s'] and a['l']==b['l']
        w.writerow([name,a['s'],a['l'],*[v[key] for key in ['calls','tri','ms'] for v in (a,b)]])
for width in (960,320,393):
    names=[n for n in new if f'-{width}-' in n]
    def quantiles(k, rows):
        values=sorted(rows[n][k] for n in names)
        return statistics.median(values),values[math.ceil(.95*len(values))-1]
    for key in ['calls','tri','ms']:
        print(width,key,quantiles(key,old),quantiles(key,new))
