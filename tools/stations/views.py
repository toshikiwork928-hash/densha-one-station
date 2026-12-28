"""Repeat station camera comparisons against a local Vite build (DEV inspector only)."""
import argparse, base64, json
from pathlib import Path
from playwright.sync_api import sync_playwright

# Canonical axes are shared with the obstacle export. X=east, Z=Wakayama, H=height above track.
# These are frame matches, not camera calibration or survey positions.
VIEWS = {
    's-west': ('七道', (-34.5, 16.1, -7.28), (-18.2, 5.65, -5.67), 38),
    's-gates': ('七道', (-19.19, 1.112, -7.35), (-10.41, 2.617, -7.51), 55),
    's-mezz': ('七道', (-2.13, .85, -2.23), (.12, 3.68, -2.53), 66),
    's-platform': ('七道', (1.13, -47.9, 3.05), (.04, -3, 3.31), 42),
    's-stair': ('七道', (-.32, 11.63, 3.04), (0, 3.73, 1.25), 55),
    's-roof': ('七道', (0.09, 92.7, 3.03), (0, 74, 3.49), 33),
    's-over': ('七道', (-17, 23, 13), (0, 1, -.39), 55),
    't-west': ('蛸地蔵', (-22.67, 113.42, 1.65), (-14.65, 101.56, 3.13), 39),
    't-front': ('蛸地蔵', (-14.45, 112.86, 1.68), (-14.6, 104, 3.57), 49),
    't-east': ('蛸地蔵', (11.981, 111, 1.68), (11.981, 104, 2.2), 49),
    't-lobby': ('蛸地蔵', (-13.06, 100.6, 1.7), (-16.59, 104.07, 3.25), 60),
    't-ramp': ('蛸地蔵', (11.54, 95.27, 1.78), (11.53, 80, 1.94), 46),
    't-platform': ('蛸地蔵', (-7.19, 89.06, 3.1), (-4.7, 57.43, 3.16), 46),
    't-west-side': ('蛸地蔵', (-29, 100.8, 1.71), (-17.75, 99.56, 3.38), 41),
    't-over': ('蛸地蔵', (-12.7, 122.5, 21.2), (0, 93, 1.8), 53),
    's-approach': ('七道', (4.7, -103, 3.24), (4.7, 0, 3.24), 44),
    't-approach': ('蛸地蔵', (-2, 125, 3.24), (-2, 0, 3.24), 44),
    'h-approach': ('浜寺公園', (-2, 125, 3.24), (-2, 0, 3.24), 44),
}
INIT = """([quality, hour, weather])=>{
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=cb=>{if(cb.name==='loop'){window.qaTick=cb;return 0}return raf(cb)};
 localStorage.setItem('densha.env.v1',JSON.stringify({timeOfDay:hour,quality,weather,intensity:.6}));
 let seed=3283;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}"""
VIEW = """([name,eye,aim,fov,samples])=>{
 const c=__densha,st=c.route.stations, p=st.find(s=>s.name===name), mid=(p.platform.from+p.platform.to)/2;
 const up=st.findIndex(s=>s.name==='堺')>st.findIndex(s=>s.name==='泉佐野')?1:-1;
 const lat=p.customPlatforms?.[0].lat??2;
 const at=([x,z,y])=>[mid-up*z,lat+up*x,y];
 const [s,l,y]=at(eye),[ls,llat,ly]=at(aim);
 c.state.train.s=mid-280;
 window.__inspectCam={s,lat:l,y,ls,llat,ly};
 const r=c.renderer, render=r.render.bind(r),cam=c.camera;
 r.render=function(scene,camera){
   if(scene===c.scene && camera===cam){cam.fov=fov;cam.updateProjectionMatrix()}
   return render(scene,camera)
 };
 c.state.paused=true;
 for(let i=0;i<2;i++)qaTick();
 const frameMs=[];
 const gl=r.getContext(),pixel=new Uint8Array(4);
 if(samples){
   // Complete the warmup. Read one pixel after each render to include GPU work
   // instead of timing command submission alone on a software renderer.
   const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   sync();
   for(let j=0;j<samples;j++){
     const start=performance.now();
     qaTick();sync();
     frameMs.push(Number((performance.now()-start).toFixed(1)));
   }
 }
 r.render=render;
 if(gl.isContextLost())throw Error('lost WebGL context');
 const parts=[]; c.scene.traverseVisible(o=>{if(o.name.includes('Pilot_')||o.name.includes('Hamadera_2021'))parts.push(o.name)});
 const stats={...r.info.render,parts,mid,lat,up,eye,aim,fov,station:name,trackY:c.track.trackAt(mid).y};
 stats.pixels=[r.domElement.width,r.domElement.height];
 if(samples){
   const sorted=[...frameMs].sort((a,b)=>a-b);
   stats.frameMs=frameMs;
   stats.median=(sorted[Math.floor((samples-1)/2)]+sorted[Math.floor(samples/2)])/2;
   stats.p95=sorted[Math.ceil(samples*.95)-1];
 }
 const data=r.domElement.toDataURL('image/webp',.94);
 return {stats, data:data.slice(data.indexOf(',')+1)};
}"""

def make_page(browser, args):
    w,h = (int(x) for x in args.size.split('x'))
    page=browser.new_page(viewport={'width':w,'height':h},locale='ja-JP',
                          device_scale_factor=args.scale,has_touch=w<=900,is_mobile=w<=900)
    page.set_default_timeout(480000)
    page.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
    page.on('console',lambda m:print(m.type,m.text[:180],flush=True) if m.type=='error' or '読み込め' in m.text else None)
    # Hold Vite's socket open locally. Closing it would trigger a client reconnection.
    page.route_web_socket('**',lambda socket: None)
    page.route('https://**/*',lambda r:r.fulfill(status=204,headers={'access-control-allow-origin':'*'}))
    page.add_init_script('('+INIT+')('+json.dumps([args.quality,args.hour,args.weather])+')')
    return page

def run(args):
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
        page=make_page(b,args)
        route='izumisano-namba' if args.up else 'namba-izumisano'
        page.goto(f'http://127.0.0.1:{args.port}/?inspect=1&route={route}',wait_until='domcontentloaded')
        page.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=400)
        print('loaded',page.evaluate('()=>[__densha.route.id,__densha.envState]'),flush=True)
        assert page.evaluate('__densha.route.id')==route
        output={}
        for key in (args.views or VIEWS):
            result=page.evaluate(VIEW,[*VIEWS[key],args.samples])
            (args.out/f'{key}.webp').write_bytes(base64.b64decode(result['data']))
            output[key]=result['stats']
            print(key,output[key]['triangles'],output[key]['calls'],flush=True)
            (args.out/'views.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
        b.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--port',type=int,default=4318)
    parser.add_argument('--size',default='1152x684')
    parser.add_argument('--scale',type=float,default=1)
    parser.add_argument('--quality',choices=['low','mid','high'],default='mid')
    parser.add_argument('--hour',default='noon')
    parser.add_argument('--weather',default='clear')
    parser.add_argument('--up',action='store_true')
    parser.add_argument('--samples',type=int,default=0)
    parser.add_argument('--views',choices=VIEWS,nargs='+')
    run(parser.parse_args())
