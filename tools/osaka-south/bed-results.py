"""Compare actual cross sections, including the user's 410 m approach."""
from pathlib import Path
import argparse,csv,json,sys
sys.dont_write_bytecode=True
from compare import read,source

def vertices(file,a,b):
    meta=['count','meshes','toes','sha256']
    assert all(a[k]==b[k] for k in meta),(file,a['sha256'],b['sha256'])
    assert len(a['top'])==len(b['top'])==a['toes']
    full=[]
    changed=0
    for (s,y),(t,z) in zip(a['top'],b['top']):
        assert s==t
        blend=max(0,min(1,(s-3210)/48,(8440-s)/48))
        # The measured mesh UVs and positions are float32. The vertical
        # tolerance includes round-off in the distance at either ramp.
        delta=z-y
        assert max(0,.075*blend-.000012)<=delta<=.083*blend+.000012,(file,s,delta)
        if blend==1:full.append(delta)
        if delta>0:changed+=1
    return [a['meshes'],a['count'],a['toes'],changed,
            round(min(full),6),round(max(full),6),a['sha256']]

def compare(root,old,new):
    # Both touch settings and both versions must agree on the actual
    # unsnapped train position. The opposite route uses the same physical
    # cross section, not a second train with that service number.
    scenes=[]
    for tag in ['base','final']:
        for case in ['photo-photo','photo-photomid']:
            stats=read(source(root,tag,case),'stats')
            shot,=stats['stats']
            assert stats['meta']['train']=='6821' and shot['hud']=='7:39:22' and round(shot['remaining'])==410
            scenes.append(shot['canonical'])
    assert len(set(scenes))==1
    traces=[]
    sections=[]
    profiles=[]
    for route in ['namba-izumisano','izumisano-namba']:
        for quality in ['pc','low']:
            file=f'{route}-local-{quality}-bed.json'
            a,b=[json.loads((d/file).read_text()) for d in [old,new]]
            assert a['samples']==b['samples']==3457
            assert a['table'].keys()==b['table'].keys() and a['failures'] and not b['failures']
            assert sorted(a['photo'])==sorted(b['photo'])==['photo-0','photo-13.4']
            profiles.append([route,quality,*vertices(file,a['profile'],b['profile'])])
            for key,oldRow in a['table'].items():
                row=b['table'][key]
                assert oldRow['count']==row['count'] and oldRow['expect']==row['expect']
                assert not oldRow['addition']
                if row['expect']!='shoulder':
                    # At deck +23 mm the existing slopes intersect up to
                    # 2 * .9 * .023 * (1/.215 - 1/.298) metres wider.
                    # The unraised toes are checked byte for byte above.
                    upper=2*.9*.023*(1/.215-1/.298)+.001
                    assert row['addition']==0
                    for k in ['minimum','maximum']:
                        assert 0<=row[k]-oldRow[k]<=upper,(file,key,k,oldRow,row)
                    assert 0<=oldRow['opening']-row['opening']<=upper
                else:
                    assert row['addition']>0 and row['opening']<=.05
                if key in b['photo']:continue
                sections.append([route,quality,key,row['expect'],row['count'],
                    *[section[k] for k in ['minimum','maximum','opening'] for section in [oldRow,row]]])
            for key,x in a['photo'].items():
                y=b['photo'][key]
                assert abs(y['s']-scenes[0])<.001 and abs(y['r']-y['l']-9.4)<.0001
                assert x['s']==y['s'] and x['lid']==x['shoulder']==0
                # One main line and one separate local line, with 220 mm
                # and 215 mm nominal crowns respectively.
                gain=lambda h:sum(.9*.023*(1/y-1/(y+h)) for y in [.215,.220])
                assert gain(.075)-.0001<=y['original']-x['original']<=gain(.083)+.0001
                assert x['gap']>4.8 and y['gap']<.05 and y['lid']>0
                traces.append([route,quality,round(y['s'],4),y['l'],y['r'],
                    *[round(val,4) for val in [x['stone'],y['stone'],y['lid'],
                     x['uncovered'],y['uncovered'],x['gap'],y['gap']]]])
    return traces,sections,profiles

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for key in ['root','old','new','out']:parser.add_argument(key,type=Path)
    args=parser.parse_args()
    traces,sections,profiles=compare(args.root,args.old,args.new)
    args.out.mkdir(exist_ok=True,parents=True)
    for name,rows,header in [
      ('profiles',profiles,'route quality meshes vertices same_toes raised full_min full_max same_sha256'),
      ('kohama',traces,'route quality s l r stone_before stone_after lid_after open_before open_after largest_before largest_after'),
      ('bed',sections,'route quality key expected samples min_before min_after max_before max_after gap_before gap_after')]:
        with (args.out/(name+'.csv')).open('w',newline='') as f:
            writer=csv.writer(f,lineterminator='\n')
            writer.writerow(header.split())
            writer.writerows(rows)
        print(name,len(rows),rows[0])
