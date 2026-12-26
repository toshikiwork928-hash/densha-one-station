"""QA on dev Vite with existing debug controls, normal TOP and unmodified game code."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time,json,base64
port,index,out=sys.argv[1:4];index=int(index)
route,first,last=[
 ('namba-izumisano','なんば','泉佐野'),('izumisano-namba','泉佐野','なんば'),
 ('airport','泉佐野','関西空港'),('airport-up','関西空港','泉佐野'),
 ('izumisano-wakayamako','紀ノ川','和歌山市'),('izumisano-wakayamako-up','和歌山市','紀ノ川')][index]
line='airport' if index in (2,3) else 'shiokaze'
night=index%2==1
width,height=[(393,820),(320,690),(960,600),(393,820),(320,690),(960,600)][index]
dest=Path(out)/str(index);dest.mkdir(exist_ok=True,parents=True)
env=dict(timeOfDay='night' if night else 'noon',weather='rain' if night else 'clear',quality='low' if width<500 else 'mid',intensity=.6)
sel=dict(routeId=route,service='local',stageId='all',mode='normal',vehicles={})
def record(k,v):
 print(k,json.dumps(v,ensure_ascii=False),flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500)
 t.route('**/*',lambda r:r.abort() if r.request.url.startswith('https:') else r.continue_())
 t.on('requestfailed',lambda r:record('failed', [r.url.split('/')[2],r.failure]))
 t.on('pageerror',lambda e:record('ERR',str(e)[:200]))
 t.on('console',lambda m:record('ERR',m.text[:300]) if m.type=='error' else None)
 t.add_init_script("""localStorage.setItem('densha.selection.v1',JSON.stringify(%s));localStorage.setItem('densha.env.v1',JSON.stringify(%s));
 window.queueQA=[];window.requestAnimationFrame=f=>queueQA.push(f);window.tickQA=()=>queueQA.splice(0).forEach(f=>f(performance.now()))"""%(json.dumps(sel),json.dumps(env)))
 start=time.monotonic()
 t.goto('http://127.0.0.1:'+port+'/',wait_until='domcontentloaded',timeout=1200000)
 t.wait_for_function("window.__densha?.assetsReady && window.__qa && document.querySelector('.landing [data-line]')",polling=400,timeout=1400000)
 record('top',[route,b.version,width,height,env,round(time.monotonic()-start,2),t.evaluate("()=>[__densha.route.id,__densha.state.sel.service,document.querySelector('h1').innerText]")])
 t.evaluate("line=>document.querySelector('.landing [data-line='+line+']').click()",line)
 t.wait_for_function("document.querySelector('#go:enabled')",polling=300,timeout=1200000)
 record('menu',t.evaluate("()=>[__densha.route.id,__densha.state.sel.service,__densha.route.stations.map(x=>[x.name,x.stopS]),Array.from(document.querySelectorAll('[data-range]')).map(o=>[o.dataset.range,o.value])]"))
 exec(Path(__file__).with_name('capture.py').read_text())
