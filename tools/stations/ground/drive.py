"""Run both sections through the public menu. Keep the pilot's seeded clock and QA notch driver."""
import argparse
import base64
import json
import re
import sys
import time
from pathlib import Path
from types import SimpleNamespace
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from transport import asset_digest
from menu import ADVANCE, CASES, GET, READY, make_page

# Keep the pilot's ten conditions as the default. The extra pair reverses
# the quality of the landscape night/rain runs, with the same pixel size.
ALL_CASES={**CASES,'wet-up':('852x393','mid',True,'night','rain'),
           'wet-down':('852x393','low',False,'night','rain')}
SECTIONS = {
    'north': ('namba-izumisano', 'izumisano-namba', 'station-senshu', [
        ('ta', '忠岡', '泉大津', '春木'), ('io', '和泉大宮', '春木', '岸和田')]),
    'south': ('izumisano-wakayamako', 'izumisano-wakayamako-up', 'station-kyoshi', [
        ('ky', '孝子', 'みさき公園', '和歌山大学前')]),
}
ADVANCE_STOPS = ADVANCE.replace("if(phase==='open')", """if(phase==='closing'||phase==='closed')
     return s.state==='dwell'&&s.doors===phase&&c.route.stations[s.target]?.name===name;
   if(phase==='open')""")
WATCH = """()=>{
 const c=__densha;
 window.events1a=[];
 for(const event of ['arrive','doorOpen','doorWarning','doorClose','doorsClosed','depart'])
   c.events.on(event,e=>events1a.push([event,e.station?.name,+c.state.t.toFixed(3)]));
}"""
ORDER = ['arrive','doorOpen','doorWarning','doorClose','doorsClosed','depart']

# For the supplementary door views only, aim nearer the centre of the existing
# stop marker. Use ordinary notch inputs for the last 32 m. Never change the
# target, train position, incoming velocity, door state or simulation clock.
NEAR_MARKER = ADVANCE_STOPS.replace(' const stop=()=>{',""" const drive=()=>{
   const v=s.train, metres=t.stopS-v.s;
   if(phase!=='open'||s.state!=='run'||metres>32||s.ats.state!=='normal'||
      s.sigLimit<25||c.track.limitAt(v.s)<25)return __qa.hook();
   const speed=Math.max(0,Math.sqrt(1.2*c.trainEnv.perf.bMax*Math.max(0,metres+.26))-.6);
   const delta=v.v+.9*Math.max(0,v.acc-9.81*c.track.gradeAt(v.s)/1000)-speed;
   c.actions.setNotch(delta>0?-Math.min(8,Math.ceil(3+6*delta)):v.v>speed-.8?0:2);
 };
 const stop=()=>{""").replace('stop()||__qa.hook()','stop()||drive()')

def drive(browser,args,key,section):
    size,quality,up,hour,weather=ALL_CASES[key]
    opt=SimpleNamespace(size=size,quality=quality,hour=hour,weather=weather,scale=.75 if key.startswith('lite-') else 1)
    page=make_page(browser,opt)
    down,reverse,asset,stops=SECTIONS[section]
    route=reverse if up else down
    prior={'service':'local','mode':'normal','stageId':'all','routeId':route,'vehicles':{}}
    page.add_init_script("localStorage.setItem('densha.selection.v1',JSON.stringify("+json.dumps(prior)+"));")
    folder=args.out/key/section
    folder.mkdir(parents=True,exist_ok=True)
    touch=int(size.split('x')[0])<=900
    errors=[]
    requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:350]))
    expected=asset+('-lite' if quality=='low' else '')+'.glb.gz'
    warnings=[]
    if args.fallback:
        page.route('**/'+expected+'*',lambda r:r.fulfill(status=404,body='Missing test asset'))
    def console(m):
        if m.type=='warning' and '地上駅の部材を読み込めない' in m.text:warnings.append(m.text[:240])
        if m.type=='error':
            if args.fallback and expected in m.location.get('url','') and '404' in m.text:return
            errors.append(m.text[:350])
    page.on('console',console)
    fetched=[]
    boarding_modules=set()
    boarding_path='/src/world/scenery-pilot-boarding.ts'
    def received(r):
        if args.boarding and r.status==200 and re.fullmatch(
                re.escape(f'http://127.0.0.1:{args.port}'+boarding_path)+r'(?:\?t=\d+)?',r.url):
            # Vite can append a timestamp. An unversioned import would get
            # an independent WeakMap with no passengers from this scene.
            boarding_modules.add(r.url)
        if '.glb.gz' not in r.url:return
        name=r.url.split('/')[-1].split('?')[0]
        requests.append([name,r.status])
        if name.startswith(('station-senshu','station-kyoshi')):fetched.append((name,r))
    page.on('response',received)
    def click(selector):
        loc=page.locator(selector).first
        (loc.tap if touch else loc.click)(timeout=90000)
    def camera():
        if touch:click('#touch [data-k=cam]')
        else:page.keyboard.press('v')
    def state():return page.evaluate(GET)
    def shot(name):
        page.screenshot(path=folder/(name+'.jpg'),type='jpeg',quality=92,timeout=120000)
    log={'case':key,'section':section,'events':{},'requests':requests,'errors':errors}
    started=time.monotonic()
    def save():
        (folder/'checks.json').write_text(json.dumps(log,ensure_ascii=False,indent=2)+'\n')
    def platform(alias,phase):
        probe=Path(__file__).with_name('boarding-view.js').read_text()
        assert len(boarding_modules)==1,boarding_modules
        result=page.evaluate(probe,[phase,next(iter(boarding_modules))])
        (folder/(alias+'-'+phase+'.webp')).write_bytes(base64.b64decode(result.pop('image')))
        log.setdefault('boarding',{}).setdefault(alias,{})[phase]=result
        print(key,alias,phase,result['open'],result['walking'],result['arrived'],flush=True)
        save()
    def observe(name, photo=False):
        data=state()
        assert not page.locator('section[role="alert"]').count(),page.locator('section[role="alert"]').inner_text()
        assert not page.evaluate('__densha.renderer.getContext().isContextLost()'),name
        if photo:shot(name)
        log['events'][name]=data
        print(key,round(time.monotonic()-started,2),name,data['phase'],data['doors'],data['error'],data['camera'],flush=True)
        save()
        return data
    try:
        page.goto(f'http://127.0.0.1:{args.port}/',wait_until='domcontentloaded')
        page.wait_for_function("window.__densha?.assetsReady && document.querySelector('[data-line=shiokaze]')",polling=500)
        click('[data-line=shiokaze]')
        page.wait_for_function(READY,polling=350)
        if page.evaluate('__densha.route.id')!=route:
            print(key,'direction',page.locator('#selDir').inner_html(),flush=True)
            click('#selDir [data-dir]:not(.on)')
            page.wait_for_function(READY+' && __densha.route.id==='+json.dumps(route),polling=350)
        click('[data-service=local]')
        page.wait_for_function(READY+" && document.querySelector('[data-service=local].on')",polling=350)
        log['renderer']=page.evaluate("""()=>{
             const gl=__densha.renderer.getContext();
             return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
        }""")
        if args.base:assert not fetched
        elif args.fallback:
            assert len(fetched)==1 and fetched[0][0]==expected and fetched[0][1].status==404 and warnings
            log['failure']=warnings
        else:
            assert len(fetched)==1 and fetched[0][0]==expected,requests
            log['glb']={expected:asset_digest(*fetched[0])}
        page.evaluate(WATCH)
        for j,(alias,name,prev,nxt) in enumerate(stops):
            if j:
                click('#pauseBtn')
                click('#quitBtn')
                click('#quitBtn')
                page.wait_for_function(READY,polling=300)
            start,end=(nxt,prev) if up else (prev,nxt)
            page.locator('[data-range=from]').select_option(label=start,timeout=30000)
            page.locator('[data-range=to]').select_option(label=end,timeout=30000)
            shot(alias+'-menu')
            click('#go')
            page.evaluate('qaTick()')
            s=observe(alias+'-start')
            assert (s['route'],s['service'],s['phase'],s['target'])==(route,'local','dwell',start),s
            assert (s['env']['timeOfDay'],s['env']['weather'])==(hour,weather)
            assert (s['kind'],s['cars'])==('commuter-new',4),s
            if opt.scale==.75:assert s['pixels']==[864,513],s['pixels']
            if not args.base:
                parts=dict(s['parts'])
                for _,stop,*_ in stops:
                    if args.fallback:assert 'StationPilot_'+stop not in parts
                    else:assert (parts['StationPilot_'+stop]==0)==(quality=='low'),parts
            if touch:
                click('#touch [data-k=up]')
                n=state()['notch']
                click('#touch [data-k=down]')
            else:
                page.keyboard.press('w');n=state()['notch'];page.keyboard.press('s')
            assert n==s['notch']+1 and state()['notch']==s['notch']
            for phase in ('approach','open','closing','closed','departure'):
                page.evaluate(NEAR_MARKER if args.boarding else ADVANCE_STOPS,[name,phase])
                data=observe(alias+'-'+phase, phase!='closing')
                assert data['overflow']<=0
                if phase=='open':
                    assert data['target']==name and data['doors']=='open' and data['v']==0 and abs(data['error'])<2
                    assert data['side']=='L'
                    if args.fallback:assert not data['visible']
                    elif not args.base:assert any(p.startswith('Shell_') for p in data['visible'])
                    camera()
                    page.evaluate('qaTick()')
                    assert observe(alias+'-outside',True)['camera']=='outside'
                    for _ in range(4):camera()
                    page.evaluate('qaTick()')
                    assert state()['camera']=='cab'
                    click('#pauseBtn')
                    assert state()['paused']
                    click('#resumeBtn')
                    assert not state()['paused']
                    if args.boarding:
                        camera()
                        platform(alias,'full')
                        platform(alias,'walk')
                elif phase in ('closing','closed'):
                    assert data['v']==0 and data['doors']==phase and data['target']==name
                    if args.boarding:
                        platform(alias,'slide' if phase=='closing' else 'shut')
                        if phase=='closed':
                            for _ in range(4):camera()
                elif phase=='departure':
                    assert data['phase']=='run' and data['doors']=='closed' and data['v']>0
            log[alias+'-log']=page.evaluate('__qa.log.slice(-13)')
            steps=[row for row in page.evaluate('window.events1a') if row[1]==name]
            log[alias+'-doors']=steps
            assert [row[0] for row in steps]==ORDER,steps
        if not args.base:
            assert [expected,404 if args.fallback else 200] in requests,requests
            assert not any(q[0].startswith(SECTIONS['north' if section=='south' else 'south'][2]) for q in requests)
        assert not errors, errors
        log['passed']=True
    except Exception:
        print(key,'BLOCK',page.evaluate('document.body.innerText.slice(0,250)'),flush=True)
        shot('problem')
        raise
    finally:
        save()
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--port',type=int,default=4318)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--base',action='store_true')
    modes.add_argument('--fallback',action='store_true')
    modes.add_argument('--boarding',action='store_true',help='Supplemental dry-weather platform views at the stop marker')
    parser.add_argument('--sections',nargs='+',choices=SECTIONS,default=list(SECTIONS))
    parser.add_argument('--cases',nargs='+',choices=ALL_CASES,default=list(CASES))
    args=parser.parse_args()
    if args.boarding and any(k not in ('pc-down','pc-up','lite-down','lite-up') for k in args.cases):
        parser.error('--boarding requires --cases pc-down pc-up lite-down lite-up (or a subset)')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',
                   args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
        for key in args.cases:
            for section in args.sections:drive(browser,args,key,section)
        browser.close()
