"""Count random values consumed before the first rain buffer in two local builds.

Development-only diagnostics. In a dedicated pair of pages, add counters before
known statements of the project's own modules. Use the fixed camera seed and
compare the resulting rain arrays with the uninstrumented captures separately.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import views
from views_1a import VIEW, VIEWS

MARKS={
    '/src/main.ts':[
        ('modules','const [shore] = await Promise.all('),
        ('loadAssets','const world = buildWorld(ctx);'),
        ('worldFinish','installIshizuShore(ctx, lowDetail, shore);'),
        ('north','installSeating(ctx);'),
        ('seats','const game = createGame(ctx,'),
        ('game','const envSystem = attachEnvSystem(ctx);'),
        ('environment','if (supportsSceneryPilot(route.id)) {'),
        ('scenery','attachSuwaMaterials(ctx);'),
        ('ui','world.loadAssets().catch(')],
    '/src/world/index.ts':[
        ('beforeStations','buildStations(ctx);'),
        ('stations','buildAirportTerminal(ctx);'),
        ('afterStations','const town = buildTown(ctx);'),
        ('town','buildSignals(ctx);')],
    '/src/env/index.ts':[
        ('sky','const lights = createNightLights(ctx);'),
        ('lights','const shadows = createShadows(')],
    '/src/env/precip.ts':[('rain','function rainGeometry(n) {')],
}

def measure(browser,port):
    origin=f'http://127.0.0.1:{port}'
    opt=SimpleNamespace(size='1152x684',scale=1,quality='mid',hour='night',weather='rain')
    page=views.make_page(browser,opt)
    loaded=set()
    def annotate(route):
        path=urlsplit(route.request.url).path
        assert route.request.method=='GET' and path in MARKS and path not in loaded
        source=route.fetch(max_redirects=0)
        assert source.status==200
        script=source.text()
        for key,token in MARKS[path]:
            assert script.count(token)==1,(key,script.count(token))
            marker=f'window.rainMarks.push(["{key}",window.nRandom]);'
            script=script.replace(token,token+marker if key=='rain' else marker+token)
        loaded.add(path)
        route.fulfill(response=source,body=script)
    paths='|'.join(map(re.escape,MARKS))
    page.route(re.compile('^'+re.escape(origin)+'(?:'+paths+r')(?:\?t=\d+)?$'),annotate)
    try:
        page.goto(origin+'/?inspect=1&route=namba-izumisano',wait_until='domcontentloaded')
        page.wait_for_function('window.__densha?.assetsReady && document.querySelector(".scene-inspector")',polling=500)
        assert loaded==set(MARKS)
        page.evaluate(VIEW,[*VIEWS['s-west'],0])
        marks,values=page.evaluate("""()=>{
           const a=__densha.scene.getObjectByName('env-rain').geometry.attributes;
           return [window.rainMarks,[...a.position.array,...a.aRnd.array]];
        }""")
        assert len(values)==48000
        assert marks[-1][0]=='rain' and len(marks)==sum(map(len,MARKS.values()))
        assert {k for k,n in marks}=={k for rows in MARKS.values() for k,_ in rows}
        data=json.dumps(values,separators=(',',':')).encode()
        return dict(marks=marks,sha256=hashlib.sha256(data).hexdigest())
    finally:
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out',type=Path)
    parser.add_argument('--ports',nargs=2,type=int,default=[4317,4318])
    args=parser.parse_args()
    assert 'let seed=3283;' in views.INIT
    views.INIT=views.INIT.replace('let seed=3283;', 'window.rainMarks=[];window.nRandom=0;let seed=3283;').replace(
        'Math.random=()=>(', 'Math.random=()=>(window.nRandom++,')
    assert 'window.nRandom++' in views.INIT
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=[
            '--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
        a,b=[measure(browser,port) for port in args.ports]
        browser.close()
    prior=0
    delta={}
    for (left,n),(right,m) in zip(a['marks'],b['marks'],strict=True):
        assert left==right
        delta[left]=m-n-prior
        prior=m-n
    report=dict(base=a,candidate=b,stageDifference=delta,total=prior)
    args.out.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(delta),prior,flush=True)
