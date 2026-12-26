"""Exercise normal route migration and title selectors in Chromium. No inspector."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
port,out=sys.argv[1:3]
pc='--pc' in sys.argv
folder=Path(out)
folder.mkdir(exist_ok=True,parents=True)
stations='泉大津 忠岡 春木 和泉大宮 岸和田 蛸地蔵 貝塚 二色浜 鶴原 井原里 泉佐野'.split()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    for route in ['kishiwada','kishiwada-up']:
        t=browser.new_page(viewport={'width':1024,'height':640} if pc else {'width':393,'height':820},is_mobile=not pc,has_touch=not pc)
        assets=[]
        def loaded(response):
            file=response.url.split('/')[-1].split('?')[0]
            if file.startswith(('senshu-mid','senshu-bank','platform-bench')) and '.glb' in file and file.endswith('.gz'):
                assets.append((file,response.status))
        t.on('response',loaded)
        t.on('pageerror',lambda e: print('err',str(e)[:160],flush=True))
        t.route('https://**',lambda r:r.abort())
        t.add_init_script("""localStorage.setItem('densha.selection.v1',JSON.stringify({routeId:'%s',service:'local',stageId:'1-2',mode:'normal',vehicles:{}}))"""%route)
        if '--step' in sys.argv:
            t.add_init_script("""window.q=[];window.requestAnimationFrame=f=>q.push(f);
                window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""")
        if '--assets' in sys.argv:
            t.add_init_script("localStorage.setItem('densha.env.v1',JSON.stringify({quality:'%s'}))"%('mid' if pc else 'low'))
        t.goto(f'http://localhost:{port}/#line=shiokaze',wait_until='domcontentloaded',timeout=480000)
        t.wait_for_function("window.__densha?.assetsReady && document.querySelector('#go:enabled')",polling=500,timeout=1200000)
        if '--assets' in sys.argv:
            counts=t.evaluate('''()=>{const rows={};__densha.scene.traverse(o=>{
              if(o.isInstancedMesh&&/^(North_Shell_|station-bench-Shell_Frame)/.test(o.name))rows[o.name]=(rows[o.name]||0)+o.count
            });return rows}''')
            print(route,assets,counts,flush=True)
            assert all(counts.get(k,0)>0 for k in ['North_Shell_River','North_Shell_Border','North_Shell_Ash','station-bench-Shell_Frame'])
            assert len(assets)>=3 and all(code==200 for file,code in assets)
        for i in range(10):
            a,b=stations[i:i+2]
            if route.endswith('-up'): a,b=b,a
            status=t.evaluate("""([a,b])=>{
                const c=__densha, names=c.route.stations.map(x=>x.name);
                function select(side,station){
                  const el=document.querySelector('[data-range="'+side+'"]');
                  el.value=String(names.indexOf(station));
                  if(!el.value)throw Error('missing option '+station+' '+names);
                  el.dispatchEvent(new Event('change',{bubbles:true}));
                }
                select('from',a);select('to',b);
                document.querySelector('#go').click();
                return [c.route.id,names[c.state.fromIndex],names[c.state.endIndex],c.state.state,c.cameraMode,c.state.train.s,c.state.doors];
            }""",[a,b])
            print(i,status,flush=True)
            assert status[1:3]==[a,b] and status[3] in ('run','dwell')
            if '--step' in sys.argv:
                if i==0:
                    import base64
                    img=t.evaluate("()=>{const r=__densha.renderer,draw=r.render;r.render=()=>{};tick();r.render=draw;tick();return __densha.renderer.domElement.toDataURL('image/jpeg',.93)}")
                    (folder/(route+'.jpg')).write_bytes(base64.b64decode(img.split(',')[1]))
            elif i==0:
                t.wait_for_timeout(1200)
                t.screenshot(path=str(folder/(route+'.jpg')),timeout=180000)
            t.evaluate("""()=>{for(const id of ['pauseBtn','quitBtn','quitBtn']) document.getElementById(id).click();
              if(__densha.state.state!=='title')throw Error('failed to return to title')}""")
        t.close()
