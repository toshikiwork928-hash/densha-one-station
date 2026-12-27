"""A fresh local Chromium context, the game assets and its CC0 cache."""
import hashlib,os
from pathlib import Path

def open_game(p,origin,width,height,mobile,cache,fallback=False):
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 t=b.new_page(viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile,device_scale_factor=1)
 t.set_default_timeout(900000)
 errors=[];assets=[];warnings=[]
 def serve(r):
  u=r.request.url
  if fallback and u.split('/')[-1] in ('namba-city.glb.gz','namba-city-lite.glb.gz'):
   return r.fulfill(status=200,body=b'invalid glb for fallback test')
  if u.startswith(origin+'/'):return r.continue_()
  f=cache/(hashlib.sha256(u.encode()).hexdigest()+Path(u.split('?')[0]).suffix)
  if not f.exists():errors.append('No cache for '+u);return r.abort()
  return r.fulfill(path=f,headers={'access-control-allow-origin':'*','content-type':'image/png' if f.suffix=='.png' else 'model/gltf-binary'})
 t.route('**/*',serve)
 t.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
 t.on('pageerror',lambda e:errors.append(str(e)[:300]))
 t.on('console',lambda m: (errors if m.type=='error' else warnings).append(m.text[:480]) if m.type in ('error','warning') else None)
 t.on('response',lambda r:assets.append([r.url.split('/')[-1],r.status]) if any(ext in r.url for ext in ['.glb','.webp','.mp3','.wav','.ogg','.m4a','.aac']) else None)
 return b,t,errors,warnings,assets
