"""Additional comparison for the bridge. The east view looks west."""
import base64,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
stations=[('Shichido',1640,0,3),('Suminoe',3180,9.4,-3),('Sumiyoshitaisha',4160,9.4,-3),('Kohama',4765,9.4,-3),('Kishinosatotamade',5970,9.4,3),('Tengachaya',6830,0,1),('Shinimamiya',8430,0,1),('Namba',9820,-6,3)]
views=[('entry',[2190,0,3.35,2250,0,2.3]),('east',[2265,80,4,2265,4.7,4])]
if '--stations' in sys.argv:
    views=[(name,[s,l,3.25,s+24,l+d,4.7]) for name,s,l,d in stations]
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    for tag,port in [('base',sys.argv[2]),('north',sys.argv[3])]:
        t=b.new_page(viewport={'width':800,'height':450},has_touch=True,is_mobile=True)
        t.route('https://**',lambda r:r.abort())
        t.add_init_script("""let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
            window.q=[];window.requestAnimationFrame=f=>q.push(f);
            window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""")
        t.goto(f'http://localhost:{port}/?inspect=1&route=namba',wait_until='domcontentloaded',timeout=240000)
        t.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=300000)
        for view,cam in views:
            data=t.evaluate("""([s,lat,y,ls,llat,ly])=>{
                __densha.state.train.s=s;
                window.__inspectCam={s,lat,y,ls,llat,ly};
                tick();tick();
                return __densha.renderer.domElement.toDataURL('image/jpeg',.94);
            }""",cam)
            (out/f'{tag}-{view}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
            print(tag,view,flush=True)
        t.close()
