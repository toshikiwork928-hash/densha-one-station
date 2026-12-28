"""Check the comparison in Chromium over a loopback-only asset server.

Use the same command with compare.html or the generated one-file copy.
External source links in the page are never followed.
"""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
import threading
from playwright.sync_api import sync_playwright


def inspect(page, folder, width, height):
    def check():
        page.evaluate('()=>el("current").decode()')
        dims=page.evaluate('''()=>{
            const r=el('image').getBoundingClientRect(), i=el('current');
            return [document.documentElement.scrollWidth,r.width,r.height,
                i.naturalWidth,i.naturalHeight,views.length,el('stages').childElementCount]
        }''')
        print(width,height,dims,flush=True)
        assert dims[0]<=width and dims[1]>110 and dims[2]>118,dims
        assert abs(dims[1]/dims[2]-dims[3]/dims[4])<.0007,dims

    def save(stem):
        page.screenshot(path=str(folder/(stem+str(width)+'.png')),full_page=True)

    check()
    save('still')
    page.locator('#split').check()
    slider=page.locator('#slider')
    assert slider.is_visible()
    slider.press('ArrowLeft')
    assert slider.get_attribute('aria-valuetext')=='46.9%'
    save('split')
    versions=page.evaluate('()=>views[0].stages.map(s=>s[0])')
    assert versions in (['base','first','revision','final'],['base','final'])
    for version in versions[1:-1]+['base','final']:
        btn=page.locator('button[data-stage='+version+']')
        btn.click()
        assert btn.get_attribute('aria-pressed')=='true'
        page.evaluate('()=>el("current").decode()')
        assert page.evaluate('''async()=>{
            const img=new Image();img.src=el('native').href;await img.decode();
            return img.naturalWidth===el('current').naturalWidth&&img.naturalHeight===el('current').naturalHeight
        }''')

    bed=page.locator('#bed')
    bed.locator('summary').click()
    page.wait_for_function("()=>el('bedAfter').textContent.length>0")
    canvas=lambda:page.evaluate("()=>el('section1').toDataURL()")
    down=canvas()
    assert '4.99 m' in page.locator('#bedBefore').inner_text()
    assert '0.00 m' in page.locator('#bedAfter').inner_text()
    check()
    bed.screenshot(path=str(folder/('bed'+str(width)+'.png')))
    page.select_option('#bedSide',value='1')
    assert canvas()!=down
    page.select_option('#bedSide',value='0')
    assert canvas()==down
    bed.locator('summary').click()
    plan=page.locator('#plan')
    plan.locator('summary').click()
    page.wait_for_function('()=>el("count1").textContent.length>0')
    check()
    plan.screenshot(path=str(folder/('plan'+str(width)+'.png')))
    counts=page.evaluate("()=>[el('count0'),el('count1')].map(node=>parseInt(node.textContent,10))")
    print('Kohama',counts,flush=True)
    assert counts[1]>counts[0]>0
    assert page.locator('#pair').inner_text()=='岸里玉出〜粉浜'
    assert page.locator('#recent').is_visible()
    assert page.locator('#recent').get_attribute('href')=='https://ameblo.jp/pon-918/entry-12906784427.html'
    if page.evaluate('()=>Array.isArray(views[0].visible)'):
        assert page.locator('#seen').is_visible()
        ids=page.evaluate('()=>views[0].visible')
        assert len(set(ids))==len(ids)>0
        assert f'画面全体で{len(ids)}棟' in page.locator('#visibleCount').inner_text()
        original=page.evaluate('()=>el("blocks1").toDataURL()')
        page.locator('#highlight').uncheck()
        assert page.evaluate('()=>el("blocks1").toDataURL()')!=original
        page.locator('#highlight').check()
        assert page.evaluate('()=>el("blocks1").toDataURL()')==original
    along=page.locator('#along')
    aerial=lambda:page.locator('#aerial').get_attribute('href')
    first=aerial()
    assert first.startswith('https://maps.gsi.go.jp/#17/34.622') and 'nendophoto2017' in first
    assert page.locator('#excluded').is_hidden()
    for key,expected in [('Home','新今宮〜天下茶屋'),('End','住吉大社〜住ノ江')]:
        along.press(key)
        assert page.locator('#pair').inner_text()==expected
        assert ('34.650' if key=='Home' else '34.605') in aerial()
        assert page.locator('#excluded').is_visible()
        if key=='Home':
            assert 'なんば' in page.locator('#excluded').inner_text()
            assert all(page.locator('#count'+str(i)).inner_text()=='集計外' for i in range(2))
        else:
            assert '七道' in page.locator('#excluded').inner_text()
            assert all(page.locator('#count'+str(i)).inner_text().endswith('棟') for i in range(2))
        if width==393:plan.screenshot(path=str(folder/('plan'+key+'.png')))
    page.locator('#here').click()
    assert page.locator('#where').inner_text()=='5,180 m'
    assert page.locator('#excluded').is_hidden()
    assert aerial()==first
    plan.locator('summary').click()
    if page.evaluate('views.length')>1:
        assert page.evaluate('()=>views.slice(0,4).map(v=>v.case)')==[
            'photo-photo','photo-photomid','photo-photocab','photo-photocabmid']
        legs=page.locator('#legs')
        legs.locator('summary').click()
        assert legs.locator('button').count()==30
        check()
        legs.get_by_role('button',name='天下茶屋〜岸里玉出 高架の俯瞰').click()
        assert page.evaluate('()=>views[index].view')=='matsuAbove'
        assert not page.evaluate("()=>el('legs').open")
        page.select_option('#group','粉浜まで410 m')
        page.select_option('#view',value='2')
        check()
        assert '運転台' in page.locator('#conditions').inner_text()
        assert bed.is_visible()
        save('cab')
        page.select_option('#group','沿線の近景')
        assert '大阪市' in page.locator('#landmark').inner_text()
        assert '計画図' in page.locator('#about').inner_text()
        page.select_option('#group','実写との照合')
        assert page.locator('#site').is_hidden()
        assert bed.is_hidden()
        assert page.locator('#recent').is_hidden()
        assert page.locator('#source').get_attribute('href').endswith('17-06-09_3302.jpg')
        page.locator('#contours').check()
        assert page.locator('#marks circle').count()>=16
        check()
        save('rails')
        page.locator('#next').click()
        assert '天下茶屋' in page.locator('#title').text_content()
        page.locator('#prev').click()
        assert '新今宮' in page.locator('#title').text_content()
        page.select_option('#group','スマホ幅393 px')
        check()
        page.select_option('#group','上り運転台')
        plan.locator('summary').click()
        page.wait_for_function('()=>views[index].map==="up"&&el("plan").open')
        check()
        page.select_option('#group','浜寺の対照')
        assert plan.is_hidden()
        check()
        if width==1240:
            print('All images',page.evaluate('''async()=>{
                let count=0;
                for(let i=0;i<views.length;i++){
                    show(i);
                    for(const k of views[i].stages){
                        choose(k[0]);await el("current").decode();
                        if(el("current").naturalWidth!==views[i].size[0]||
                           el("current").naturalHeight!==views[i].size[1])throw Error(i+' '+k[0]);
                        count++;
                    }
                }
                return count;
            }'''),flush=True)


def verify(docs, out):
    out.mkdir(exist_ok=True,parents=True)
    errors=[]
    class Assets(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(docs.parent),**kwargs)
        def log_message(self,*args):pass
        def do_GET(self):
            if self.path not in ['/'+docs.name,'/scenes.js'] and not re.fullmatch(
                r'/shots/[a-zA-Z0-9_.-]+\.webp',self.path
            ):return self.send_error(404)
            super().do_GET()

    with ThreadingHTTPServer(('127.0.0.1',0),Assets) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin='http://127.0.0.1:'+str(server.server_port)
        def same_site(route):
            url=route.request.url
            if url.startswith(origin+'/'):return route.continue_()
            errors.append(url[:120])
            route.abort()
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                            args=['--disable-dev-shm-usage'])
        try:
            for w,h in [(1240,940),(393,830),(320,714),(844,390)]:
                t=b.new_page(viewport={'width':w,'height':h},is_mobile=w!=1240,has_touch=w!=1240)
                t.on('pageerror',lambda e:errors.append(str(e)))
                t.route('**/*',same_site)
                t.set_default_timeout(30000)
                t.goto(origin+'/'+docs.name)
                assert not errors,errors
                inspect(t,out,w,h)
                assert not errors,errors
                t.close()
        finally:
            b.close()
            server.shutdown()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('page',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    verify(args.page.resolve(),args.output.resolve())
