"""Passenger-facing controls and actual simulated arrivals. No inspector or train teleport."""
import argparse
import json
import time
from pathlib import Path
from types import SimpleNamespace
from playwright.sync_api import sync_playwright
from views import make_page

CASES = {
    'pc-down': ('1400x822','mid',False,'noon','clear'),
    'pc-up': ('1400x822','mid',True,'noon','clear'),
    'lite-down': ('1152x684','low',False,'noon','clear'),
    'lite-up': ('1152x684','low',True,'noon','clear'),
    'phone-down': ('393x852','mid',False,'noon','clear'),
    'phone-up': ('393x852','mid',True,'noon','clear'),
    'small-down': ('320x640','low',False,'noon','clear'),
    'small-up': ('320x640','low',True,'noon','clear'),
    'wide-up': ('852x393','low',True,'night','rain'),
    'wide-down': ('852x393','mid',False,'night','rain'),
}
GET = """() => {
 const c=__densha,s=c.state, r=c.renderer, t=c.route.stations[s.target];
 const service=c.route.services?.find(v=>v.id===c.route.activeServiceId);
 const a=[],parts=[];
 c.scene.traverse(o=>{
  if(o.name.startsWith('StationPilot_'))parts.push([o.name,o.children.filter(v=>v.name.startsWith('Detail_')).length]);
  if(o.name==='StationPilot_'+t?.name)o.traverseVisible(m=>{if(m.isMesh)a.push(m.name)});
 });
 return {route:c.route.id,service:c.route.activeServiceId,phase:s.state,doors:s.doors,paused:s.paused,
    kind:service?.kind,cars:service?.cars,stop:t?.stopS,dpr:devicePixelRatio,
    target:t?.name,side:t?.platform.side,s:+s.train.s.toFixed(3),v:+s.train.v.toFixed(3),notch:s.train.notch,
    time:+s.t.toFixed(3),error:t?+(s.train.s-t.stopS).toFixed(3):null,camera:c.cameraMode,
    env:c.envState,calls:r.info.render.calls,triangles:r.info.render.triangles,
    pixels:[r.domElement.width,r.domElement.height],parts,visible:a,
    width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth}
}"""
ADVANCE = """([name,phase])=>{
 const c=__densha, s=c.state,t=c.route.stations.find(st=>st.name===name);
 const stop=()=>{
   if(phase==='approach')return s.state==='run'&&s.train.s>=t.stopS-132;
   if(phase==='open')return s.state==='dwell'&&s.doors==='open'&&c.route.stations[s.target]?.name===name;
   if(phase==='departure')return s.state==='run'&&s.doors==='closed'&&s.train.s>t.stopS+4;
   return false;
 };
 // No displayed frames during fast-forward. Precipitation otherwise draws
 // thousands of unused orthographic depth maps in this headless-only span.
 // Restore the renderer before the camera moves and refresh a full 3-frame
 // weather cycle from the new viewpoint before capturing any rainy image.
 const r=c.renderer, render=r.render, rain=c.envState.weather==='rain';
 if(rain)r.render=function(scene,cam){
   if(scene===c.scene && cam.isOrthographicCamera && scene.overrideMaterial?.colorWrite===false
       && r.getRenderTarget()?.depthTexture)return;
   return render.call(r,scene,cam);
 };
 try { __advance(1200,1/30,()=>stop()||__qa.hook()); }
 finally { if(rain)r.render=render; }
 if(!stop())throw Error(JSON.stringify({name,phase,train:s.train,doors:s.doors,state:s.state,log:__qa.log.slice(-8)}));
 qaTick();
 if(rain)for(let i=0;i<3;i++)qaTick();
}"""
READY="window.__densha?.assetsReady && window.__qa?.hook && document.querySelector('#go:enabled')"
def run(browser,args,key):
    size,quality,up,hour,weather=CASES[key]
    opt=SimpleNamespace(size=size,quality=quality,hour=hour,weather=weather,scale=.75 if key.startswith('lite-') else 1)
    page=make_page(browser,opt)
    route='izumisano-namba' if up else 'namba-izumisano'
    # Use the normal last-selected direction and the visible route, service,
    # range and start controls. No inspection route, no mounted station overrides.
    prior={'service':'local','mode':'normal','stageId':'all','routeId':route,'vehicles':{}}
    page.add_init_script("localStorage.setItem('densha.selection.v1',JSON.stringify("+json.dumps(prior)+"));")
    folder=args.out/key
    folder.mkdir(parents=True,exist_ok=True)
    touch=int(size.split('x')[0])<=900
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:350]))
    page.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
    requests=[]
    page.on('response',lambda r:requests.append([r.url.split('/')[-1].split('?')[0],r.status]) if 'station-pilot' in r.url and '.gz' in r.url else None)
    def click(selector):
        loc=page.locator(selector).first
        (loc.tap if touch else loc.click)(timeout=90000)
    def camera():
        if touch:click('#touch [data-k=cam]')
        else:page.keyboard.press('v')
    def state():return page.evaluate(GET)
    def shot(name):
        page.screenshot(path=folder/(name+'.jpg'),type='jpeg',quality=92,timeout=120000)
    log={'case':key,'events':{},'requests':requests,'errors':errors}
    started=time.monotonic()
    def observe(name, photo=False):
        data=state()
        if photo:shot(name)
        log['events'][name]=data
        print(key,round(time.monotonic()-started,2),name,data['phase'],data['doors'],data['error'],data['camera'],flush=True)
        (folder/'checks.json').write_text(json.dumps(log,ensure_ascii=False,indent=2)+'\n')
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
        for j,(alias,name,prev,nxt) in enumerate([('s','七道','住ノ江','堺'),('t','蛸地蔵','岸和田','貝塚')]):
            if j:
                click('#pauseBtn')
                click('#quitBtn')
                click('#quitBtn')
                page.wait_for_function(READY,polling=300)
            start,end=(nxt,prev) if up else (prev,nxt)
            page.locator('[data-range=from]').select_option(label=start)
            page.locator('[data-range=to]').select_option(label=end)
            shot(alias+'-menu')
            click('#go')
            page.evaluate('qaTick()')
            s=observe(alias+'-start')
            assert (s['route'],s['service'],s['phase'],s['target'])==(route,'local','dwell',start),s
            assert (s['env']['timeOfDay'],s['env']['weather'])==(hour,weather)
            assert (s['kind'],s['cars'])==('commuter-new',4)
            if opt.scale==.75:assert s['pixels']==[864,513],s['pixels']
            if not args.base:
                assert len(s['parts'])==2 and all((v==0)==(quality=='low') for _,v in s['parts']),s['parts']
            if touch:
                click('#touch [data-k=up]')
                n=state()['notch']
                click('#touch [data-k=down]')
            else:
                page.keyboard.press('w');n=state()['notch'];page.keyboard.press('s')
            assert n==s['notch']+1 and state()['notch']==s['notch']
            for phase in ('approach','open','departure'):
                page.evaluate(ADVANCE,[name,phase])
                data=observe(alias+'-'+phase, True)
                assert data['overflow']<=0
                if phase=='open':
                    assert data['target']==name and data['doors']=='open' and data['v']==0 and abs(data['error'])<2
                    assert data['side']==('R' if alias=='s' else 'L')
                    if not args.base:assert any(p.startswith('Shell_') for p in data['visible'])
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
                elif phase=='departure':
                    assert data['phase']=='run' and data['doors']=='closed' and data['v']>0
            log[alias+'-log']=page.evaluate('__qa.log.slice(-13)')
        if not args.base:assert any(q[1]==200 and ('-lite' in q[0])==(quality=='low') for q in requests)
        assert not errors, errors
        log['passed']=True
    except Exception:
        print(key,'BLOCK',page.evaluate('document.body.innerText.slice(0,250)'),flush=True)
        shot('problem')
        raise
    finally:
        (folder/'checks.json').write_text(json.dumps(log,ensure_ascii=False,indent=2)+'\n')
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--port',type=int,default=4318)
    parser.add_argument('--base',action='store_true')
    parser.add_argument('--cases',nargs='+')
    args=parser.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',
                   args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
        for key in (args.cases or CASES):run(browser,args,key)
        browser.close()
