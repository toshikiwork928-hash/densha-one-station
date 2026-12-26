"""Additional forward views for release review. Run on each Vite server separately."""
from pathlib import Path
import base64, json, sys
from playwright.sync_api import sync_playwright

port, folder = sys.argv[1:3]
dest = Path(folder)
dest.mkdir(exist_ok=True, parents=True)
# Deck, river approach, six stations. Distances from the Sakai end of namba.
positions = [910, 2190, 4160, 4765, 5970, 6830, 8430, 9820]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
    for w, h in [(960, 600), (320, 690), (393, 852)]:
        if any(arg.startswith("--width=") for arg in sys.argv) and f"--width={w}" not in sys.argv:continue
        tab = browser.new_page(viewport={'width':w, 'height':h}, is_mobile=w<500, has_touch=w<500)
        tab.route('https://**', lambda r:r.abort())
        tab.on('console',lambda m:print('ERR',m.text[:450],flush=True) if ('Shader Error' in m.text or '大阪の近景' in m.text or '駅の座席は従来' in m.text) else None)
        tab.on('pageerror', lambda e:print('ERR', str(e)[:160], flush=True))
        cfg = dict(quality='low' if w<500 else 'mid', timeOfDay='night' if w==393 else 'noon',
                   weather='rain' if w==393 else 'clear', intensity=.6)
        tab.add_init_script("""localStorage.setItem('densha.env.v1',JSON.stringify(%s));
            let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
            window.q=[];window.requestAnimationFrame=f=>q.push(f);
            window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""" % json.dumps(cfg))
        tab.goto(f'http://localhost:{port}/?inspect=1&route=namba',wait_until='domcontentloaded',timeout=300000)
        tab.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=360000)
        for i,s in enumerate(positions):
            if "--terminal" in sys.argv and i!=7:continue
            row = tab.evaluate("""([s,w])=>{
              const c=__densha, r=c.renderer, l=c.track.pathLat(s);
              if(w<500)r.setPixelRatio(.75);
              c.state.train.s=s;
              window.__inspectCam={s,lat:l,y:3.35,ls:s+60,llat:c.track.pathLat(s+60),ly:s>3000?3.85:2.3};
              tick();tick();
              return {s,l,calls:r.info.render.calls,tri:r.info.render.triangles,url:r.domElement.toDataURL('image/jpeg',.94)};
            }""",[s,w])
            name=f'{i}-{w}'
            (dest/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
            print(name, json.dumps(row), flush=True)
        tab.close()
