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
if '--districts' in sys.argv:
 sys.argv.remove('--districts')
 cams={str(i)+('L' if side<0 else 'R'):[s,l,3.35,s+24,l+side*31,0] for i,(s,l) in enumerate([(910,0),(1950,0),(3710,9.4),(4510,9.4),(5410,9.4),(6460,0),(7710,0),(9210,0)]) for side in [-1,1]}
 cams.update({'end':[9530,-29,15,9560,-63,8],'road':[52,134,-2,53,177,-6],'pier':[2650,-229,14,2671,-263,6],'approach':[5815,113,21,5827,156,-2]})
 if route=='shiokaze':
  cams={side:[6240,0,3.35,6264,l,0] for side,l in [('L',-31),('R',31)]}
if '--ground' in sys.argv:
 sys.argv.remove('--ground')
 cams.update({'nagao':[3716.9,-32.1,3.7,3731,-13,4.6], 'sumiyoshi':[4554.8,-11,3.6,4534,-30,5.2],
       'kohama':[5431.5,-25.8,3.6,5458.9,-39.5,4.9], 'junction':[4557.3,20.9,3.6,4539.2,20.7,3.1],
       'east':[5445.6,24.2,3.6,5407.6,38.3,5.3], 'west':[3743.9,25.9,3.6,3767.6,24.7,3.2]})
if '--underpass' in sys.argv:
 sys.argv.remove('--underpass')
 cams.update({'2L':[3710,9.4,3.35,3734,-21.6,0],'2R':[3710,9.4,3.35,3734,40.4,0],
  'north':[3753,45,3.6,3721.1,1.7,3.7],'span':[3700,-40,26,3730,5,0]})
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
 t.goto(f'http://localhost:{port}/?inspect=1&route={route}',wait_until='domcontentloaded',timeout=540000)
 t.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=540000)
 print('assets',files,flush=True)
 for name in sys.argv[3:] or cams:
    row=t.evaluate("""([s,lat,y,ls,llat,ly])=>{
      const c=__densha,r=c.renderer;
      if(y===3.6||y===3.7){y-=c.track.trackAt(s).y;ly-=c.track.trackAt(ls).y;}
      c.state.train.s=s;window.__inspectCam={s,lat,y,ls,llat,ly};tick();tick();
      return {calls:r.info.render.calls,tris:r.info.render.triangles,url:r.domElement.toDataURL('image/jpeg',.96)};
    }""",cams[name])
    (out/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
    print(name,json.dumps(row),flush=True)
