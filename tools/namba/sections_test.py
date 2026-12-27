"""Negative controls for aggregation, using real successful section logs."""
import argparse,json,tempfile
from pathlib import Path
from sections import read,name

def check(root):
    count=0
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)
        (dest/'logs').mkdir()
        for joined in (False,True):
            folder=root/'joined' if joined else root
            for low in (False,True):
                args=('airport-namba-up','limited',low)
                key=name(*args)
                source=(folder/'logs'/(key+'.log')).read_text()
                path=dest/'logs'/(key+'.log')
                def read_as(text):
                    path.write_text(text)
                    return read(dest,joined,*args)
                assert read_as(source)['unexpected_cuts']==0
                def reject(bad):
                    nonlocal count
                    assert source!=bad
                    try:read_as(bad)
                    except (AssertionError,KeyError,ValueError):count+=1;return
                    raise AssertionError('accepted inconsistent report '+key)
                reject(source[:source.rindex('exit ')])
                reject(source.replace('exit 0','exit 1'))
                reject(source.replace('walks airport-namba-up 34 2 ','walks airport-namba-up 30 2 '))
                reject(source.replace('walks airport-namba-up 34 2 ','walks airport-namba-up 34 1 '))
                letters,=[s for s in source.splitlines() if s.startswith('lettering ')]
                reject(source.replace(letters,'lettering airport-namba-up 32 .075 .101'))
                reject(source.replace(letters,'lettering airport-namba-up 34 .001 .101'))
                reject(source.replace(letters,'lettering airport-namba-up 34 .071 .187'))
                for label,field in [('ends','triangles'),('pairs','findings'),('cameras','hits'),
                                    ('shapes','passageSections'),
                                    ('shapes','edgeCount'),('gauge','issues'),('shelters','faces'),
                                    ('shelters','open'),('shelters','covered'),('shelters','leastGap')]:
                    line,=[s for s in source.splitlines() if s.startswith(label+' ')]
                    msg=json.loads(line[line.index('{'):])
                    msg[field]+=1
                    reject(source.replace(line,line[:line.index('{')]+json.dumps(msg)))
                if joined:
                    reject(source.replace('hamadera-lite' if low else 'hamadera.glb',
                                          'hamadera' if low else 'hamadera-lite.glb'))
    print(count,'inconsistent reports rejected')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    check(parser.parse_args().root)
