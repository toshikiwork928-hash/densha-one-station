"""Open dist/ on a Pages-style subpath with no dev globals or clock changes.

Requires npm run build, Python Playwright, Chromium and the CC0 cache (cache.py).
The game, including all .mp3 and .glb.gz files, comes from the actual build.
The only interception serves the normal, unmodified third-party art from cache.
"""
import json,math,os,statistics,sys,time,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from controls import press,select
from webgl import open_game

root=Path(__file__).resolve().parents[2]
base='/densha-one-station'
tag=sys.argv[1] if len(sys.argv)>1 else 'built'
width=int(sys.argv[2]) if len(sys.argv)>2 else 320
height={320:690,393:798,1100:650}[width]
mobile=width!=1100
out=Path(os.environ.get('QA_OUT','out/namba'))/tag/str(width)
out.mkdir(exist_ok=True,parents=True)
cache=Path(os.environ.get('QA_CACHE','out/cc0'))
reference=os.getenv('NM_RELEASE_DIST')
dist=Path(reference).resolve() if reference else root/'dist'
assert (dist/'index.html').is_file() and not any(p.is_symlink()for p in dist.rglob('*'))
assert bool(list((dist/'assets').glob('namba-city*.gz')))==(not reference)

class Assets(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):super().__init__(*args,directory=str(dist),**kw)
    def log_message(self,*args):pass
    def do_GET(self):
        if not self.path.startswith(base+'/'):return self.send_error(404)
        self.path=self.path[len(base):]
        return super().do_GET()

def log(*args):print(time.strftime('%T'),*args,flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),Assets) as server,sync_playwright() as p:
    worker=threading.Thread(target=server.serve_forever,daemon=True)
    worker.start()
    origin=f'http://127.0.0.1:{server.server_port}'
    b,t,errors,warnings,assets=open_game(p,origin,width,height,mobile,cache)
    result=dict(version=b.version,size=[width,height],reference=bool(reference),assets=assets,errors=errors,warnings=warnings,states=[])
    started=time.monotonic()
    def write():
        (out/'built.json').write_text(json.dumps(result,indent=1,ensure_ascii=False))
    def snapshot(which):
        row=t.evaluate("""()=>Object.fromEntries(['clock','doorLamp','routeDistance','nextSta','banner',
                'notches .on'].map(id=>[id,document.querySelector('#'+id)?.textContent]))""")
        row['state']=which
        row['elapsed']=round(time.monotonic()-started,2)
        result['states'].append(row)
        log(row)
        write()
        t.screenshot(path=str(out/(which+'.png')))
        return row
    def cadence(count):
        # Observe consecutive browser callbacks during production play.
        # No scene access, frame interception, clock overrides or captures
        # while the observer is active. This is not a GPU throughput test.
        assert 10<=count<=300
        data=t.evaluate("""n=>new Promise(resolve=>{
          const c=document.querySelector('#c'),times=[],samples=[];
          let warm=3;
          function sample(t){
            if(warm){warm--;requestAnimationFrame(sample);return}
            if(!times.length||times.length===n)samples.push({
              distance:document.querySelector('#routeDistance').textContent,
              clock:document.querySelector('#clock').textContent,
              position:document.querySelector('#notches .on').textContent,
              visible:document.visibilityState
            });
            times.push(t);
            if(times.length<=n)requestAnimationFrame(sample);
            else resolve({times,samples,px:[c.width,c.height],warmup:3});
          }
          requestAnimationFrame(sample);
        })""",count)
        assert all(s['visible']=='visible' and s['position']=='P3' for s in data['samples'])
        dt=[b-a for a,b in zip(data['times'],data['times'][1:])]
        assert len(dt)==count and min(dt)>0
        data.update(median=statistics.median(dt),p95=sorted(dt)[math.ceil(.95*count)-1])
        result['animationFrames']=data
        log('rAF',count,'intervals',data['px'],'median/p95',data['median'],data['p95'])
        write()
    try:
        t.set_default_timeout(3600000)
        t.goto(origin+base+'/',wait_until='domcontentloaded')
        t.wait_for_selector('.landing [data-line=shiokaze]')
        assert t.evaluate("!('__densha' in window || '__qa' in window || '__advance' in window)")
        snapshot('top')
        press(t,mobile,'.landing [data-line=shiokaze]')
        result['menu']=select(t,mobile,'namba-izumisano','southern','なんば','天下茶屋',log,production=True)
        snapshot('menu')
        press(t,mobile,'#go')
        t.wait_for_function("document.querySelector('#doorLamp')?.textContent==='ドア開'",polling=500)
        start=snapshot('dwell')
        assert start['notches .on']=='B4'
        # MAX_DT caps each simulated step. On a software renderer the
        # station wait can take minutes even though the clock is advancing.
        for minute in range(1,61):
            try:
                t.wait_for_function("document.querySelector('#doorLamp.on')?.textContent==='戸閉'",
                                    polling=500,timeout=60000)
                break
            except PlaywrightTimeout:
                log('dwell',minute,t.locator('#clock').text_content(),t.locator('#doorLamp').text_content())
                if minute==60 or errors:raise
        shut=snapshot('closed')
        assert shut['nextSta']=='なんば' and shut['notches .on']=='B4' and shut['doorLamp']=='戸閉',shut
        for _ in range(7):
            if mobile:press(t,True,'#touch [data-k="up"]')
            else:t.keyboard.press('ArrowUp')
        # depart() advances the target only after power is applied. The
        # journey panel has no distance at the origin while the brake is on.
        before=t.wait_for_function("""()=>{
            const d=parseInt(document.querySelector('#routeDistance').textContent);
            return document.querySelector('#notches .on')?.textContent==='P3'
                && document.querySelector('#nextSta')?.textContent==='新今宮' && d>1000 && d;
        }""",polling=500,timeout=180000).json_value()
        result['departureDistance']=before
        log('departed for Shin-Imamiya',before)
        t.wait_for_function("d=>parseInt(document.querySelector('#routeDistance').textContent)<d-3",
                            arg=before,polling=500,timeout=600000)
        if os.getenv('NM_RAF'):cadence(int(os.environ['NM_RAF']))
        moved=snapshot('moving')
        assert moved['notches .on']=='P3' and moved['doorLamp']=='戸閉' and moved['nextSta']=='新今宮'
        if mobile:press(t,True,'#touch [data-k="cam"]')
        else:t.keyboard.press('v')
        t.wait_for_function("document.body.classList.contains('cam-outside')",polling=500)
        snapshot('outside')
        press(t,mobile,'#pauseBtn')
        t.wait_for_selector('#pauseOverlay:not([hidden])')
        snapshot('paused')
        assert len({name for name,status in assets if name.endswith('.mp3') and status==200})==5
        assert any(name.startswith('namba-city') and status==200 for name,status in assets)==(not reference)
        assert not any('近景を読' in w or 'WebGL context lost' in w for w in warnings)
        assert not errors,errors[:5]
        result['success']=True
    finally:
        write()
        b.close()
        server.shutdown()
        worker.join()
