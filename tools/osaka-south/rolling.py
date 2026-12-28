"""Adapt the existing Namba vehicle-triangle test to the five station pairs.

The hierarchy, two-way edge tests, collector classification, vehicle
transforms and flight recorder are those of tools/namba/cars.js.
"""
from pathlib import Path
import argparse,csv,json,re,subprocess,sys
sys.dont_write_bytecode=True
from compare import FIELDS,IGNORED,read

HERE=Path(__file__).resolve().parent
CASES=['pc-downrolling','pc-uprolling','phone-downrolling','phone-uprolling']

def script():
    text=(HERE.parent/'namba/cars.js').read_text()
    def replace(a,b):
        nonlocal text
        assert text.count(a)==1,a
        text=text.replace(a,b)
    replace("const {coordinates}=await import('/tools/namba/volumes.ts');",
            "const pass=[3210,4210,4810,6010,6910,8510];")
    replace("const frame=nambaFrame(c),{loc}=coordinates(frame);",'''
    const frame=nambaFrame(c),ref=frame.track.trackAt(5800);
    function loc({x,z}){
      let s=5800+(x-ref.x)*ref.rz-(z-ref.z)*ref.rx;
      for(let i=0;i<5;i++){
        const p=frame.track.trackAt(s),d=(x-p.x)*p.rz-(z-p.z)*p.rx;
        s+=d;
        if(Math.abs(d)<.0001)break;
      }
      const p=frame.track.trackAt(s);
      return [+s.toFixed(3),+((x-p.x)*p.rx+(z-p.z)*p.rz).toFixed(3)];
    }
    for(let u=3020;u<=8710;u+=23)for(const v of [-30,0,30]){
      const test=loc(frame.track.at(u,v,0));
      if(Math.abs(test[0]-u)>.005||Math.abs(test[1]-v)>.005)throw Error('vehicle loc '+test);
    }
    ''')
    replace('out={frames:0','out={segments:{},frames:0')
    replace('North_(Shell|Detail)_NM_|station-board-canopy-なんば|station-hall-新今宮|',
            'North_(Shell|Detail)_NM_(Peg|Witness|Mast|Portal)|osaka-(shoulders|channel)-|')
    replace('if(s+r<8300||s-r>10070||Math.abs(l)>r+80)',
            'if(s+r<3020||s-r>8710||Math.abs(l)>r+56)')
    replace('if(box.min.y>y+6.7+r*.05||box.max.y<y+.22-r*.05)',
            'if(box.min.y>y+10.5+r*.05||box.max.y<y-.01-r*.05)')
    replace(",'North_Shell_NM_Nose','North_Shell_NM_Post'",'')
    replace('if(s<8290||s>10065||Math.abs(l)>75)','if(s<3050||s>8680||Math.abs(l)>52)')
    replace('note(out.placements,name);',"""
       note(out.placements,name);
       if(name==='playerTrain')
         for(let j=1;j<pass.length;j++)
           if(s>=pass[j-1]&&s<pass[j])note(out.segments,pass[j-1]);
    """)
    # The parked trains are at the terminal. Keep them isolated from the
    # moving vehicles in the surveyed area even on a joined service.
    replace("scene.getObjectByName('namba-parked').children",
            "(scene.getObjectByName('namba-parked')?.children??[])")
    return text

def controls():
    # The Namba fixture uses a straight 1,450 m section north of 8400 m.
    # Translate the complete test rig into this corridor. No game data.
    text=(HERE.parent/'namba/cars_test.mjs').read_text()
    body=script().replace('await import(mod)','THREE').replace(
      "await import('/src/world/namba-frame.ts')",'{nambaFrame:c=>c}')
    assert 'import(' not in body
    text=text[:text.index('const source =')]+'const source='+json.dumps(body)+';\n'+text[text.index('assert(!source.includes'):]
    token='for (const test of'
    prefix,rig=text.split(token)
    rig=re.sub(r'\b9\d{3}\b',lambda m:str(int(m[0])-1500),rig)
    rig=rig.replace("set(66,0","set(46,0").replace('NM_Nose','NM_Witness').replace('NM_Post','NM_Mast')
    rig=rig.replace('trackAt:()=>({y:0})','trackAt:s=>({x:0,y:0,z:s,rx:-1,rz:0}),at:(s,l)=>({x:-l,z:s})')
    rig=rig.replace("'clear', 'post'", "'clear', 'post', 'raised shoulder'")
    rig=rig.replace("box('catenary-chunk4'", """box('osaka-shoulders-test',[3,.3,8],
       [0,test==='raised shoulder'?.5:-.3,8100]);
       box('catenary-chunk4'""")
    rig=rig.replace("r.conflicts>0,test==='post'", "r.conflicts>0,test==='raised shoulder'||test==='post'")
    subprocess.run(['node','--input-type=module'],input=prefix+token+rig,cwd=HERE.parents[1],text=True,check=True)

def check(report,cars):
    assert report['result']['state']=='result'
    assert report['frames']==report['result']['steps']-2 and report['frames']>4500
    assert report['sets']['playerTrain']==cars
    assert set(report['segments'])=={'3210','4210','4810','6010','6910'}
    assert all(n>400 for n in report['segments'].values())
    assert report['placements']['playerTrain']>10000
    assert report['maxStep']<3 and report['tops']['playerTrain']>4.5
    assert all(report['faces'][name]>0 for name in ['platform-slab','pilot-platform-trim','steel','catenary-wire'])
    assert report['broad']>0 and report['narrow']>0 and report['edges']>2

def compare(root,case):
    base,target=[root/tag/case for tag in ('base','final')]
    a,b=[read(p,'stats') for p in [base,target]]
    old,new=[read(p,'cars') for p in [base,target]]
    assert not (a['errors'] or a['warnings'] or b['errors'] or b['warnings'])
    assert read(base,'journey')==read(target,'journey')
    assert all(a['meta'].get(k)==b['meta'].get(k) for k in FIELDS)
    assert len(a['stats'])==len(b['stats'])==1
    x,y=a['stats'][0],b['stats'][0]
    assert x['mode']==y['mode']==2
    assert all(x.get(k)==y.get(k) for k in (x.keys()|y.keys())-IGNORED)
    for row in [old,new]:check(row,b['meta']['cars'])
    for field in ['frames','sets','placements','result','segments','tops','maxStep','wire','shoes','conflicts']:
        assert old[field]==new[field],(case,field,old[field],new[field])
    assert new['conflicts']==0,new['issues'][:5]
    assert new['faces']['North_Shell_NM_Mast']>0
    assert new['faces']['North_Shell_NM_Witness']>0
    assert new['faces']['North_Shell_NM_Portal']>0
    for prefix in ['osaka-shoulders-','osaka-channel-']:
        assert not any(k.startswith(prefix) for k in old['faces'])
        assert sum(v for k,v in new['faces'].items() if k.startswith(prefix))>0
    for version,row in [('base',old),('final',new)]:
        yield [case,version,b['meta']['train'],row['frames'],row['maxStep'],row['placements']['playerTrain'],
               sum(row['placements'].values()),*[row['segments'][k] for k in ['6910','6010','4810','4210','3210']],
               sum(row['faces'].values()),*[row[k] for k in ['broad','narrow','edges','wire','shoes','conflicts']]]

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('root',type=Path,nargs='?')
    ap.add_argument('--cases',nargs='+',choices=CASES,default=CASES)
    ap.add_argument('--out',type=Path)
    args=ap.parse_args()
    controls()
    if args.root is None:sys.exit()
    data=[]
    for case in args.cases:
        rows=list(compare(args.root,case))
        print(case,rows[-1])
        data.extend(rows)
    if args.out:
        with args.out.open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n')
            w.writerow(('case version train frames max_step player_placements placements s6910 s6010 s4810 s4210 s3210 '
                        'faces broad narrow edges wire shoes conflicts').split())
            w.writerows(data)
