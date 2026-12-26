"""Capture in-engine rail, platform, and side views on the running namba course."""
from pathlib import Path
import sys,base64,json
from playwright.sync_api import sync_playwright
port,folder=sys.argv[1:3]
out=Path(folder);out.mkdir(exist_ok=True,parents=True)
cams={}
route='shiokaze' if '--hamadera' in sys.argv else 'namba'
if '--hamadera' in sys.argv:
 sys.argv.remove('--hamadera')
 cams={'residential':[6240,0,3.35,6271,-20,3.6],'roof':[6510,0,3.35,6540,-4.3,3.55]}
else:
 for i,(s,l,side) in enumerate([(910,0,-1),(1950,0,-1),(3710,9.4,1),(4510,9.4,1),(5410,9.4,1),(6460,0,-1),(7710,0,1),(9210,0,-1)]):
  cams[str(i)]=[s,l,3.35,s+31,l+side*20,3.6]
 cams.update({'hallA':[6830,0,3.35,6860,-4.3,3.55],'hallB':[8430,0,3.35,8460,-4.3,3.55],
  'sky':[9820,-6,3.35,9842,-6,8.7],'garden':[9530,-29,15,9560,-63,8]})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':960,'height':540})
 files=[]
 t.on('response',lambda r: files.append([r.url.split('/')[-1],r.status]) if '.glb.gz' in r.url and ('north-city' in r.url or 'platform-bench' in r.url or 'hamadera' in r.url) else None)
 t.route('https://**',lambda r:r.abort())
 t.on('pageerror',lambda e:print('ERR',str(e)[:256],flush=True))
 t.on('console',lambda m: print(m.text[:450],flush=True) if m.type=='error' and 'CERT_AUTHORITY' not in m.text or '大阪の近景' in m.text else None)
 t.add_init_script("""localStorage.setItem('densha.env.v1',JSON.stringify({quality:'mid',timeOfDay:'noon',weather:'clear'}));let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 window.q=[];window.requestAnimationFrame=f=>q.push(f);window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""")
 t.goto(f'http://localhost:{port}/?inspect=1&route={route}',wait_until='domcontentloaded',timeout=300000)
 t.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=300000)
 print('assets',files,flush=True)
 for name in sys.argv[3:] or cams:
    row=t.evaluate("""([s,lat,y,ls,llat,ly])=>{
      const c=__densha,r=c.renderer;
      c.state.train.s=s;window.__inspectCam={s,lat,y,ls,llat,ly};tick();tick();
      return {calls:r.info.render.calls,tris:r.info.render.triangles,url:r.domElement.toDataURL('image/jpeg',.96)};
    }""",cams[name])
    (out/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
    print(name,json.dumps(row),flush=True)
