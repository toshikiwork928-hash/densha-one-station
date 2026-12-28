"""Inspect on-screen samples separately from production and profiling.

Run this after the ordinary captures. It never modifies those files.
For each case the raw WebGL canvas and trajectory must match the unprobed
run. The figure reported is the area of the new buildings on the canvas,
before the separate HTML cab instruments. Older houses are also in mixed
town batches, so we do not try to infer an equivalent old-lot pixel count.
"""
from pathlib import Path
import argparse,csv,json,os,subprocess,sys,time
sys.dont_write_bytecode=True
from compare import compare,read

HERE=Path(__file__).resolve().parent
SAMPLES=['photo-photo','pc-downentry','pc-up','phone-downentry','phone-upentry','photo-photomid',
         'photo-photocab','photo-photocabmid']

def controls(port):
    # Known geometry. A 48x64 px facade on each of three lots. One is
    # half visible, the middle one is hidden, the last has a 16px strip
    # of Detail in front of its Shell. Both parts belong to the same lot.
    from playwright.sync_api import sync_playwright
    script="""async antialias=>{
      const inspect=INSPECT;
      const T=await import('/node_modules/three/build/three.module.js');
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,2,-2,.1,200);
      const renderer=new T.WebGLRenderer({antialias});
      renderer.setSize(256,128);
      camera.position.set(0,1,8);
      const material=new T.MeshStandardMaterial({color:0x754324});
      scene.add(new T.AmbientLight(0xffffff,1));
      const make=(w,z)=>new T.BoxGeometry(w,2,1).translate(0,1,z);
      function row(key,width,z,offsets){
        const item=new T.InstancedMesh(make(width,z),material,offsets.length);
        item.name='osaka-'+key+'_OS_Test';
        offsets.forEach((x,i)=>item.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,0)));
        scene.add(item);
      }
      row('Shell',1.5,0,[-2,0,2]);
      row('Detail',.5,.75,[2]);
      for(const [x,w] of [[-2.375,.75],[0,1.5]]){
        const wall=new T.Mesh(make(w,2),material);
        wall.position.x=x;
        scene.add(wall);
      }
      const plan={names:['Test'],bounds:[[-.75,0,-1,.75,2,1]],
        sites:[-2,0,2].map(s=>[s,0,1.5,1,0,0,2,0])};
      renderer.render(scene,camera);
      const data=await inspect({ctx:{scene,camera,renderer},three:T,plan,
        track:{at:x=>({x,z:0})},render:renderer.render});
      renderer.dispose();
      return data;
    }""".replace('INSPECT',(HERE/'exposure.js').read_text())
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page()
        page.set_default_timeout(90000)
        url='http://127.0.0.1:'+str(port)+'/exposure-control'
        page.route(url,lambda r:r.fulfill(body='<!doctype html><title>Occlusion fixture</title>',content_type='text/html'))
        page.goto(url)
        errors=[]
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        for aa in [False,True]:
            data=page.evaluate(script,aa)
            assert not errors,errors
            print('antialias',aa,'IDs and counted pixels',data['rows'])
            assert data['tags']==4 and data['total']==data['changed']==4608
            assert data['rows']==[[0,1536,0,1536,0],[2,2048,1024,0,3072]],data
        browser.close()

def run(root,port,case):
    log=root/('visibility-'+case+'.log')
    print(time.strftime('%T'),case,log,flush=True)
    device,mode=case.split('-',1)
    env={k:v for k,v in os.environ.items() if not k.startswith(('OS_','NM_'))}
    env.update(OS_EXPOSURE='1',QA_OUT=str(root),QA_CACHE=str(Path(env['QA_CACHE']).resolve()))
    with log.open('wb') as f:
        subprocess.run([sys.executable,HERE/'run.py',str(port),'visibility',device,mode],
                       env=env,cwd=HERE.parents[1],stdout=f,stderr=subprocess.STDOUT,check=True)

def check(root,case):
    assert list(compare(root,case,'visibility','final'))
    a=root/'final'/case
    b=root/'visibility'/case
    ref,sample=[read(p,'stats') for p in (a,b)]
    low=ref['meta']['quality']=='low'
    sites=read(HERE.parents[1]/'src/world/field','osaka-south-lots')['sites']
    for x,y in zip(ref['stats'],sample['stats']):
        name=y['name']
        assert (a/(name+'.png')).read_bytes()==(b/(name+'.png')).read_bytes(),(case,name,'canvas')
        v=read(b,name+'-visible')
        assert v['px']==x['px'] and len(v['passes'])==4
        for counts in v['passes']:
            assert counts==[x['api']['calls'],x['api']['triangles']],(case,name,counts)
        by_id={}
        for i,shell,detail,left,right in v['rows']:
            assert 0<=i<len(sites) and i not in by_id
            assert 0<shell+detail==left+right
            if low:assert detail==0
            by_id[i]=[shell,detail,left,right]
        w,h=x['px']
        totals=[sum(t[k] for t in by_id.values()) for k in range(4)]
        assert totals[0]+totals[1]==v['total']<=v['changed']<=w*h
        assert len(by_id)<=v['tags']
        # Leave the threshold explicit. Even one tile corner can project a
        # pixel. Count only lots covering at least 16 pixels as a second row.
        large=[i for i,t in by_id.items() if t[0]+t[1]>=16]
        heights=[sum(sites[i][6]<n for i in large) for n in (12,24)]
        yield [case,name,ref['meta']['quality'],round(x['canonical'],2),w,h,v['tags'],
               v['changed'],v['total'],*totals,len(by_id),len(large),heights[0],
               heights[1]-heights[0],len(large)-heights[1]]

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('--port',type=int)
    parser.add_argument('--controls',type=int,metavar='PORT',help='only run the small occlusion fixture')
    parser.add_argument('--cases',nargs='+',choices=SAMPLES,default=SAMPLES)
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    if args.controls:
        controls(args.controls)
        sys.exit()
    folder=args.root.resolve()
    data=[]
    for case in args.cases:
        if args.port:run(folder,args.port,case)
        rows=list(check(folder,case))
        data.extend(rows)
        print(case,'visible area',sum(t[8] for t in rows),'pixels, lots >=16 px',[t[14] for t in rows])
    if args.out:
        with args.out.open('w',newline='') as f:
            w=csv.writer(f,lineterminator='\n')
            w.writerow(('case view quality s width height instances affected_px clear_px shell_px detail_px '
                        'left_px right_px lots_any lots_16px under_12m from_12_to_24m from_24m').split())
            w.writerows(data)
