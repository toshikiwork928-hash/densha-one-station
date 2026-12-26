"""Capture in-engine rail, platform, and side views on the running namba course."""
from pathlib import Path
import sys,base64,json
from playwright.sync_api import sync_playwright
port,folder=sys.argv[1:3]
out=Path(folder);out.mkdir(exist_ok=True,parents=True)
cams={'seat':[1650.31,2.23,2.48,1651,4.41,1.99],'underside':[2220,0,3.35,2254,0,5.1],'side':[2227,27,10.1,2229,6,9.6],'gap':[2202,23,5,2234,4.7,7.75],'rail':[2184,0,3.35,2246,0,3.05],'under':[2210,0,3.35,2250,0,6.7],
'east':[2213,49,5,2228,3,5.4],'bench':[1644,2.55,2.84,1648.8,4.42,2.05],
'platform':[1640,0,3.35,1670,4.3,3.55],'water':[2194,35,-1,2245,0,1.5],
'city':[910,0,3.35,965,0,2.3],'over':[2265,94,10,2265,4.7,3.7]}
route='shiokaze' if '--hamadera' in sys.argv else 'namba'
if route=='shiokaze':
 sys.argv.remove('--hamadera')
 cams={'rail':[6078,0,3.35,6140,0,3.05], 'city':[6240,0,3.35,6295,0,2.3],
       'platform':[6510,0,3.35,6540,-4.3,3.55]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':960,'height':540})
 t.route('https://**',lambda r:r.abort())
 t.on('pageerror',lambda e:print('ERR',str(e)[:256],flush=True))
 t.on('console',lambda m: print(m.text[:450],flush=True) if m.type=='error' and 'CERT_AUTHORITY' not in m.text or '大阪の近景' in m.text else None)
 t.add_init_script("""localStorage.setItem('densha.env.v1',JSON.stringify({quality:'mid',timeOfDay:'noon',weather:'clear'}));let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 window.q=[];window.requestAnimationFrame=f=>q.push(f);window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""")
 t.goto(f'http://localhost:{port}/?inspect=1&route={route}',wait_until='domcontentloaded',timeout=300000)
 t.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=300000)
 for name in sys.argv[3:] or cams:
    row=t.evaluate("""([s,lat,y,ls,llat,ly])=>{
      const c=__densha,r=c.renderer;
      c.state.train.s=s;window.__inspectCam={s,lat,y,ls,llat,ly};tick();tick();
      return {calls:r.info.render.calls,tris:r.info.render.triangles,url:r.domElement.toDataURL('image/jpeg',.96)};
    }""",cams[name])
    (out/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
    print(name,json.dumps(row),flush=True)
