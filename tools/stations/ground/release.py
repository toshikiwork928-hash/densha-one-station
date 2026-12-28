"""Open dist/ through a loopback server with gzip delivered as a normal file.

The production game has no DEV inspector, clock hook or automation driver.
Use the public departure selectors to check each station as an origin.
"""
import argparse
import hashlib
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from drive import SECTIONS

class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def check(browser,base,section,folder,low):
    down,reverse,asset,stops=SECTIONS[section]
    route=reverse if low else down
    quality='low' if low else 'mid'
    name=asset+('-lite' if low else '')+'.glb.gz'
    stem=name[:-3]
    storage={'densha.selection.v1':dict(routeId=route,mode='normal',vehicles={},stageId='all',service='local'),
             'densha.env.v1':dict(quality=quality,timeOfDay='noon',weather='clear',intensity=.6)}
    target=folder/(section+'-'+quality)
    target.mkdir(parents=True,exist_ok=True)
    page=browser.new_page(viewport={'width':1152,'height':684},device_scale_factor=.75 if low else 1,
                          locale='ja-JP')
    page.set_default_timeout(480000)
    page.add_init_script('for(const [k,v] of Object.entries('+json.dumps(storage)+')) localStorage.setItem(k,JSON.stringify(v));')
    # No remote fonts, live APIs or public host.
    page.route('**/*',lambda x:x.continue_() if x.request.url.startswith((base,'blob:','data:'))
               else x.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*'}))
    failures=[]
    received=[]
    def response(r):
        basename=Path(urlsplit(r.url).path).name
        if basename.startswith(('station-senshu','station-kyoshi')):received.append((basename,r))
    def message(m):
        if m.type=='error' or '地上駅の部材を読み込めない' in m.text:
            failures.append(m.text[:350])
    page.on('pageerror',lambda e:failures.append(str(e)[:500]))
    page.on('console',message)
    page.on('response',response)
    result=dict(quality=quality,route=route,images=[],errors=failures)
    try:
        page.goto(base,wait_until='domcontentloaded')
        page.locator('[data-line=shiokaze]').first.click()
        page.locator('#go:enabled').wait_for()
        page.locator('[data-service=local]').first.click()
        page.locator('#go:enabled').wait_for()
        assert not page.evaluate("Boolean(window.__qa||window.__advance||window.__densha)")
        assert len(received)==1,[entry[0] for entry in received]
        filename,r=received[0]
        assert filename.startswith(stem+'-') and filename.endswith('.gz') and r.status==200,filename
        data=r.body()
        assert not r.headers.get('content-encoding') and data[:2]==b'\x1f\x8b'
        assert data==(Path('src/world/field')/name).read_bytes()
        result.update(bundle=filename,source=name,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),
                      contentType=r.headers.get('content-type'),contentEncoding=r.headers.get('content-encoding'))
        print(route,quality,filename,len(data),flush=True)
        for i,(key,station,prev,nxt) in enumerate(stops):
            if i:
                for selector in ('#pauseBtn','#quitBtn','#quitBtn'):
                    page.locator(selector).click()
                page.locator('#go:enabled').wait_for()
            end=prev if low else nxt
            page.locator('[data-range=from]').select_option(label=station)
            page.locator('[data-range=to]').select_option(label=end)
            page.locator('#go:enabled').click()
            page.wait_for_function('name=>document.getElementById("nextSta").textContent===name',
                                   arg=station, polling=500)
            page.locator('#pauseBtn').wait_for(state='visible')
            assert not page.locator('section[role=alert]').count()
            status=page.locator('#c').evaluate('''c=>{
                const gl=c.getContext('webgl2');
                return {pixels:[c.width,c.height],lost:gl.isContextLost(),
                  renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
            }''')
            assert not status['lost'] and not failures,failures
            page.screenshot(path=target/(key+'.jpg'),type='jpeg',quality=92)
            result['images'].append(dict(start=station,end=end,**status))
            print('start',station,end,status['pixels'],flush=True)
        assert not failures,failures
        result['passed']=True
    except Exception:
        print('blocked',page.locator('body').inner_text()[:240],failures,flush=True)
        page.screenshot(path=target/'problem.jpg',type='jpeg')
        raise
    finally:
        (target/'checks.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--sections',nargs='+',choices=SECTIONS,default=list(SECTIONS))
    parser.add_argument('--quality',nargs='+',choices=['mid','low'],default=['mid','low'])
    args=parser.parse_args()
    assert Path('dist/index.html').is_file(),'Run npm run build first'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(StaticFiles,directory='dist')) as server:
        thread=Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path='/usr/bin/chromium',
                    args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
                for quality in args.quality:
                    for section in args.sections:
                        check(browser,f'http://127.0.0.1:{server.server_port}/',section,args.out,quality=='low')
                browser.close()
        finally:
            server.shutdown()
            thread.join()
