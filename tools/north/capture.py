"""Vite + system Chromium, headless, inspector only. Run from repo root."""
import sys, json, base64, time
from pathlib import Path
from playwright.sync_api import sync_playwright
port, folder, *indices = sys.argv[1:]
down='--down' in indices
if down: indices.remove('--down')
out = Path(folder)
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    for route in (['namba-up'] if down else ['namba','namba-up']):
        for w,h in [(960,600),(320,690),(393,852)]:
            if down and w!=320: continue
            t=b.new_page(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500)
            t.on('pageerror',lambda e:print('ERR',str(e)[:120]))
            t.route('https://**',lambda r:r.abort())
            cfg=dict(quality='low' if w<500 else 'mid',timeOfDay='night' if w==393 else 'noon',weather='rain' if w==393 else 'clear',intensity=.6)
            t.add_init_script("""localStorage.setItem('densha.env.v1',JSON.stringify(%s));
            let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
            window.q=[];window.requestAnimationFrame=f=>q.push(f);
            window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));"""%json.dumps(cfg))
            start=time.monotonic()
            t.goto(f'http://localhost:{port}/?inspect=1&route={route}',wait_until='domcontentloaded',timeout=300000)
            t.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=300000)
            print(route,w,'ready',round(time.monotonic()-start,2),flush=True)
            for i in map(int,indices or range(8)):
                for label,f in [('mid',.5),('arrival',.88 if route=='namba' else .12)]:
                    row=t.evaluate("""([i,f,w])=>{
                      const c=__densha, r=c.renderer, st=c.route.stations.map(x=>(x.platform.from+x.platform.to)/2);
                      if(c.route.id==='namba-up')st.reverse();
                      const s=st[i]+(st[i+1]-st[i])*f,l=c.track.pathLat(s);
                      if(w<500)r.setPixelRatio(.75);
                      c.state.train.s=s;
                      window.__inspectCam={s,lat:l,y:3.35,ls:s+60,llat:c.track.pathLat(s+60),ly:2.3};
                      tick();let a=performance.now();tick();
                      const url=r.domElement.toDataURL('image/jpeg',.9);
                      return {s,l,ms:Math.round(performance.now()-a),calls:r.info.render.calls,tri:r.info.render.triangles,url};
                    }""",[i,f,w])
                    name=f'{i}-{route}-{w}-{label}'
                    (out/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
                    print(name,json.dumps(row),flush=True)
            t.close()
