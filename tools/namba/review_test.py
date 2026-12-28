"""Exercise the extracted static gallery over loopback, without a backend."""
import hashlib,json,os,sys
import functools,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(root,origin,photos=None):
    root=Path(root).resolve()
    data=json.loads((root/'shots.json').read_text())
    frames=data['frames']
    from review import check_review_modes
    for key,session in data['sessions'].items():
        modes=[f['match'] for f in frames if f['key']==key]
        check_review_modes(dict(session,pairs=modes))
        if session['manualCameraChanges']:
            for k in (1,2):
                try:check_review_modes(dict(session,pairs=modes+[dict(mode=k)]))
                except AssertionError:continue
                raise AssertionError('changed manual probe admitted as a matched photograph')
    originals={}
    if photos:
        originals={hashlib.sha256(p.read_bytes()).hexdigest()[:12]:p.resolve()
                   for p in Path(photos).iterdir() if p.suffix.lower() in ('.jpg','.jpeg')}
        assert any('trace' in f for f in frames) and originals
    for f in frames:
        for path,expected in zip(f['photos']+f.get('hud',[]),f['match']['hashes']+f.get('hudHashes',[]),strict=True):
            assert (root/path).resolve().is_relative_to(root)
            assert hashlib.sha256((root/path).read_bytes()).hexdigest()==expected
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                            args=['--disable-gpu','--disable-dev-shm-usage'])
        for w,h in [(1320,840),(393,798),(320,690),(844,390)]:
            errors=[]
            page=b.new_page(viewport={'width':w,'height':h},locale='ja-JP',
                            has_touch=w<=844,is_mobile=w<=844,device_scale_factor=1)
            page.set_default_timeout(20000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda x:errors.append(x.text) if x.type=='error' else None)
            page.on('request',lambda x:errors.append(x.url) if not x.url.startswith(origin+'/') else None)
            page.on('response',lambda x:errors.append(f'{x.status} {x.url}') if x.status>=400 else None)
            page.goto(origin+'/index.html')
            assert page.locator('option').count()==len(frames)
            assert page.locator('#sha').text_content()==data['candidate']
            assert page.locator('#ref').text_content()==data['reference']
            def display(i,mode='wipe',hud=False):
                f=frames[i]
                page.evaluate("Promise.all(['old','new'].map(k=>document.getElementById(k).decode()))")
                assert page.locator('#select').input_value()==str(f['no'])
                assert page.locator('#title').text_content()==f['title']
                assert f['recordedRevision'] in page.locator('#facts').text_content()
                reused=f['recordedRevision']!=data['candidate']
                assert ('配電柱の変更' in page.locator('#notice').text_content())==reused
                if reused:assert f['poleClearance']>=.5 and f['pose']['mode'] in ('fixed','map')
                assert page.locator('#viewer').get_attribute('data-mode')==mode
                assert page.locator('#status').text_content()==''
                assert page.locator('#range').is_visible()==(mode=='wipe')
                assert page.locator('#hudrow').is_visible()==('hud'in f)
                assert page.locator('#hud').is_checked()==hud
                for key,file in zip(('old','new'),f['hud' if hud else 'photos'],strict=True):
                    assert page.locator('#'+key+'link').get_attribute('href')==file
                    img=page.locator('#'+key)
                    assert img.get_attribute('src')==file
                    assert img.evaluate('(i)=>[i.naturalWidth,i.naturalHeight]')==f['pose']['px']
                    assert img.is_visible()==(mode not in ('old','new') or key==mode)
                old,new=[page.locator('#'+key).bounding_box()for key in ('old','new')]
                if mode=='pair':
                    assert old['x']+old['width']<new['x'] and abs(old['width']-new['width'])<.1
                if mode=='wipe':
                    assert old==new and old['width']>50 and old['height']>50
                width=page.evaluate('document.documentElement.scrollWidth')
                assert width<=w,(w,h,width,i,mode)
                assert not errors,errors[:2]
            display(0)
            page.locator('#range').press('Home')
            assert page.locator('#viewer').evaluate("e=>e.style.getPropertyValue('--split')")=='0%'
            page.locator('#range').press('End')
            assert page.locator('#range').get_attribute('aria-valuetext')=='公開版 100%'
            page.locator('#range').press('ArrowLeft')
            assert page.locator('#range').input_value()=='99.5'
            click=lambda selector:getattr(page.locator(selector),'tap' if w<=844 else 'click')()
            click('#prev')
            display(-1)
            click('#next')
            display(0)
            page.locator('#next').focus()
            page.keyboard.press('ArrowRight')
            display(1%len(frames))
            page.keyboard.press('ArrowLeft')
            display(0)
            click('#factsTitle')
            assert data['frames'][0]['destination'] in page.locator('#facts').inner_text()
            variations={tuple(f['pose']['px']):i for i,f in enumerate(frames)}
            indices=range(len(frames)) if w>844 else sorted(variations.values())
            for i in indices:
                page.locator('#select').select_option(str(i+1))
                display(i)
                if 'hud' in frames[i]:
                    click('#hudrow')
                    display(i,hud=True)
                    click('#hudrow')
                    display(i)
                if i in variations.values():
                    for mode in ('pair','old','new','wipe'):
                        click(f'[data-view="{mode}"]')
                        display(i,mode)
            tested=0
            for i,f in enumerate(frames):
                if 'trace' not in f:continue
                t=f['trace']
                if w<=844 and t['number'] not in (1,3,8):continue
                page.locator('#select').select_option(str(i+1))
                display(i)
                click('#traceTitle')
                page.locator('#traceMap svg').wait_for()
                assert page.locator('#traceMap circle').count()==len(t['points'])
                page.locator('#traceMap img').evaluate('(el)=>el.decode()')
                if t.get('viewport'):
                    assert not page.locator('#pointKey').is_visible()
                    assert page.locator('#traceMap img').get_attribute('src')==f['hud'][1]
                else:
                    click('#pointsOn')
                    assert not page.locator('#traceMap svg').is_visible()
                    click('#pointsOn')
                if photos:
                    local=page.locator('#localFile')
                    wrong=next(p for k,p in originals.items() if k!=t['digest'])
                    local.set_input_files(wrong)
                    page.locator('#localStatus').filter(has_text='一致しません').wait_for()
                    assert not page.locator('#original').count()
                    local.set_input_files(originals[t['digest']])
                    page.locator('#original').wait_for()
                    assert page.locator('#original').bounding_box()==page.locator('#traceMap img').first.bounding_box()
                    if t.get('viewport'):
                        assert page.locator('#original').evaluate("""el=>{
                            const [x,y]=el.style.objectPosition.split(' ').map(parseFloat);
                            return el.style.objectFit==='cover' && x===50 &&
                              Math.abs((2048-922*794/412)*y/100-235)<.01;
                        }""")
                    page.locator('#strength').fill('26')
                    assert page.locator('#original').evaluate('el=>el.style.opacity')=='0.26'
                assert page.evaluate('document.documentElement.scrollWidth')<=w
                click('#traceTitle')
                page.locator('#traceMap svg').wait_for(state='detached')
                assert not page.locator('#traceMap img').count()
                assert page.locator('#localFile').input_value()==''
                assert not errors,errors[:2]
                tested+=1
            print(w,h,'verified',len(indices),'frames',len(variations),'aspect presets',tested,'traces',flush=True)
            page.close()
        b.close()

class Folder(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

if __name__=='__main__':
    root=Path(sys.argv[1]).resolve()
    handler=functools.partial(Folder,directory=str(root))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            check(root,'http://127.0.0.1:'+str(server.server_port),sys.argv[2] if len(sys.argv)>2 else None)
        finally:
            server.shutdown()
