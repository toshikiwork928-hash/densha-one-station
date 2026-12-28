"""Fixed game cameras. Use inspector only for image and render-load comparison."""
import argparse
import base64
import hashlib
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from transport import asset_digest
from views import VIEW, VIEWS as PILOT, make_page

# Same frame as the pilot, including the camera's eye height above the track.
# On south services Misaki comes after Kyoshi only on the return trip.
VIEW=VIEW.replace("st.findIndex(s=>s.name==='堺')>st.findIndex(s=>s.name==='泉佐野')",
                  "st.findIndex(s=>s.name==='みさき公園')>st.findIndex(s=>s.name==='孝子') || "
                  "(st.some(s=>s.name==='堺') && st.findIndex(s=>s.name==='堺')>st.findIndex(s=>s.name==='泉佐野'))")
VIEW=VIEW.replace('for(let i=0;i<2;i++)qaTick();','for(let i=0;i<(c.envState.weather==="rain"?4:2);i++)qaTick();')
VIEW=VIEW.replace('const frameMs=[];', '''const frameMs=[];
 const model=c.scene.getObjectByName("StationPilot_"+name),pieces=[];
 model?.traverseVisible(o=>{if(o.isMesh)pieces.push(o.name)});
 const modelMatrix=model?.matrixWorld.toArray();
 const viewMatrix=cam.matrixWorldInverse.toArray(), projection=cam.projectionMatrix.toArray();''').replace(
    'const stats={...r.info.render,parts,','const stats={...r.info.render,viewMatrix,projection,modelMatrix,pieces,parts,')
# Optional draw attribution for the control views only. Track the last real
# camera pass. Keep the hooks entirely out of timed runs, including warm-up.
CENSUS=VIEW.replace(' r.render=function(scene,camera){', ''' const direct=r.renderBufferDirect;
 let census={};
 r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
   const info=r.info.render,calls=info.calls,tris=info.triangles;
   const result=direct.call(this,camera,scene,geometry,material,object,group);
   if(camera===cam&&info.calls>calls){
     let host=object,labels=[];
     while(host&&host!==c.scene){if(host.name)labels.push(host.name);host=host.parent;}
     const id=JSON.stringify([labels.reverse().join('/'),object.type,geometry.type,material.name,material.type]);
     const row=census[id]??=[0,0];
     row[0]+=info.calls-calls;row[1]+=info.triangles-tris;
   }
   return result;
 };
 r.render=function(scene,camera){
   if(scene===c.scene&&camera===cam)census={};''').replace(
 ' r.render=render;', ' r.render=render;r.renderBufferDirect=direct;').replace(
 ' stats.pixels=', ' stats.census=census;stats.pixels=')
assert 'stats.census=' in CENSUS and 'let census={}' in CENSUS
# The two builds may consume a different number of Math.random calls before
# env-rain allocates its particles. Keep the original pair. On a second pass
# save the reference positions, then change only those two input arrays on
# the candidate page. Rain intensity, depth occlusion and rendering stay live.
RAIN_PAIR=VIEW.replace('eye,aim,fov,samples]', 'eye,aim,fov,samples,reference]').replace(
    ' r.render=function(scene,camera){', """ r.render=function(scene,camera){
   if(scene===c.scene&&camera===cam) {
     const rain=scene.getObjectByName('env-rain');
     if (!rain?.visible || !rain.geometry.attributes.aEnd) throw Error('rain not ready');
     const geo=rain.geometry, {position,aRnd}=geo.attributes;
     if (!window.__stationRain) {
       const values=()=>[...position.array,...aRnd.array];
       const initial=values();
       if(reference){
         if (reference.length!==initial.length) throw Error('rain capacity mismatch');
         position.array.set(reference.slice(0,position.array.length));
         aRnd.array.set(reference.slice(position.array.length));
         position.needsUpdate=true; aRnd.needsUpdate=true;
       }
       window.__stationRain={initial,current:values(),geo};
     }
     if (geo!==__stationRain.geo) throw Error('rain geometry changed');
   }""").replace(
    ' return {stats, data:', """ const png=r.domElement.toDataURL('image/png');
 const rain=__stationRain.geo;
 stats.particles={count:rain.attributes.position.count/2,vertices:rain.drawRange.count};
 return {stats,png:png.slice(png.indexOf(',')+1), data:""")
assert 'samples,reference]' in RAIN_PAIR and 'stats.particles=' in RAIN_PAIR

def verify_rain(page,args,reference):
    particles=page.evaluate('()=>[__stationRain.initial,__stationRain.current]')
    initial,current=particles
    assert initial and len(initial)==len(current) and len(initial)%8==0
    def pack(values):
        return json.dumps(values,separators=(',',':')).encode()
    if args.base:
        assert initial==current and not reference
        args.rain_particles.parent.mkdir(parents=True,exist_ok=True)
        args.rain_particles.write_bytes(pack(initial))
    else:
        assert current==reference
        # Keep the original candidate arrays for comparison, alongside the
        # image pair. Nothing under src/ or dist/ uses these files.
        (args.out/'original.json').write_bytes(pack(initial))
    return {key:hashlib.sha256(pack(values)).hexdigest()
            for key,values in [('original',initial),('applied',current)]}

VIEWS={
    'ta-bent':('忠岡',(5.739,20.332,3.048),(6.891,25.512,3.981),57),
    'ta-roof':('忠岡',(-4.794,-16.759,3.092),(-.725,1.662,3.266),47),
    'ta-rear':('忠岡',(-5.011,42.939,3.197),(-8.352,40.157,3.137),43),
    'io-rear':('和泉大宮',(4.824,36.861,3.047),(8.269,34.593,3.282),48),
    'ky-rear':('孝子',(5.213,8.939,3.069),(8.238,8.121,2.987),37),
    'ta-frontage':('忠岡',(29.57,111.892,1.631),(14.474,107.539,2.113),43),
    'ta-window':('忠岡',(-13.981,122.156,1.798),(-12.812,111.687,2.035),37),
    'ta-lounge':('忠岡',(6.41,-6.07,3.18),(11.54,-5.517,2.989),48),
    'ta-case':('忠岡',(-11.523,102.68,1.762),(-8.83,102.5,1.76),61),
    'ta-two': ('忠岡',(-13.5,120,1.72),(-12.68,111.6,2.39),37),
    'ta-one': ('忠岡',(24.0,110.8,1.7),(14,106,2.04),37),
    'ta-hall': ('忠岡',(-10.48,100.9,2.11),(-11.19,112,2.04),52),
    'ta-out': ('忠岡',(9.804,108.118,1.768),(15.407,108.266,2.045),53),
    'ta-turn': ('忠岡',(15.7,109,1.79),(9.29,105,1.93),54),
    'ta-over': ('忠岡',(26,147,29),(0,95,.1),54),
    'ta-ramp': ('忠岡',(-11.14,103.4,2.13),(-10.7,82,2.39),46),
    'ta-stairs': ('忠岡',(9.73,101.46,2.09),(9.9,91.15,2.42),55),
    'ta-throat':('忠岡',(-4.482,-61.143,3.123),(-1.63,5,3.154),41),
    'ta-platform': ('忠岡',(-4.12,-73,3.05),(-1.2,-25,3.13),44),
    'ta-wait': ('忠岡',(4.6,-17,3.05),(8.42,-5,3.07),45),
    'ta-end': ('忠岡',(-3.89,96.5,3.05),(-6.52,109.7,2.56),51),
    'ta-approach': ('忠岡',(-2,125,3.24),(-2,0,3.24),44),
    'io-bench':('和泉大宮',(-6.974,18.335,3.089),(-7.754,29.241,2.828),49),
    'io-line':('和泉大宮',(-14.656,129.954,1.731),(-14.209,112.574,3.86),35),
    'io-bay':('和泉大宮',(-5.108,32.731,3.074),(-8.49,16.557,2.943),53),
    'io-taxi':('和泉大宮',(-18.21,124.152,2.213),(-17.295,116.747,2.319),42),
    'io-court':('和泉大宮',(-19.18,122.222,2.071),(-13.217,112.21,2.589),49),
    'io-face':('和泉大宮',(-14.014,139.216,1.656),(-14.231,112.63,4.277),23),
    'io-two': ('和泉大宮',(-12.13,128.73,1.65),(-14.67,112.6,3.9),35),
    'io-one': ('和泉大宮',(11.97,120.5,1.65),(12.26,112.49,2.19),41),
    'io-gate': ('和泉大宮',(10.91,114.35,2.17),(10.91,100.5,2.19),50),
    'io-hall': ('和泉大宮',(-15.14,113.57,2.55),(-14.73,102.5,2.34),56),
    'io-over': ('和泉大宮',(-25,148,30),(0,98,.1),56),
    'io-steps': ('和泉大宮',(-10.22,90.3,2.77),(-9.71,100,2.36),54),
    'io-turn': ('和泉大宮',(-10.482,97.398,2.554),(-12.71,102.959,2.755),57),
    'io-leave': ('和泉大宮',(-15.446,102.103,2.538),(-15.669,108.782,2.501),57),
    'io-ahead': ('和泉大宮',(-6.781,61.43,3.056),(-6.531,71.437,3.373),46),
    'io-ramp': ('和泉大宮',(10.6,105,2.44),(10.21,88,2.96),47),
    'io-platform': ('和泉大宮',(5.74,63,3.13),(6.1,27,3.26),47),
    'io-column': ('和泉大宮',(-4.28,84.2,3.08),(-3.45,-11,3.24),45),
    'io-end': ('和泉大宮',(-6.24,-92.5,3.15),(-6.56,-110,2.42),47),
    'io-approach': ('和泉大宮',(-2,125,3.24),(-2,0,3.24),44),
    'ky-street-close':('孝子',(-23.83,-68.892,.835),(-13.118,-64.049,2.046),39),
    'ky-street':('孝子',(-26.314,-70.317,1.365),(-13.269,-63.212,2.08),43),
    'ky-hut':('孝子',(4.461,-64.171,3.179),(8.455,-63.751,2.662),63),
    'ky-pair':('孝子',(-.12,-76.512,2.351),(.411,-54.412,2.312),43),
    'ky-wc':('孝子',(-9.147,-78.453,1.565),(-11.543,-74.885,1.615),57),
    'ky-front': ('孝子',(-24.3,-67.2,1.19),(-13.1,-63.1,2.41),45),
    'ky-gate': ('孝子',(-15,-65.2,2.81),(-8.6,-65.3,2.98),58),
    'ky-reader':('孝子',(-13.162,-65.827,2.954),(-10.518,-66.127,2.969),62),
    'ky-exit':('孝子',(-5.133,-65.97,3.068),(-10.051,-65.395,2.987),53),
    'ky-turn':('孝子',(4.24,-78.434,1.953),(8.191,-76.467,1.535),61),
    'ky-return':('孝子',(-4.28,-78.441,2.009),(-10.661,-75.887,1.372),61),
    'ky-porch': ('孝子',(-17.9,-70.65,1.66),(-12.56,-65.75,2.92),57),
    'ky-lanes':('孝子',(-37.18,-14.332,29.234),(-11.757,-58.281,1.53),54),
    'ky-over': ('孝子',(-22,-99,19),(0,-63,1.44),49),
    'ky-track': ('孝子',(1.96,-78.5,1.95),(.6,-45,2.35),42),
    'ky-crossing': ('孝子',(-7.7,-71,3.06),(-2,-78.42,.36),57),
    'ky-stairs': ('孝子',(-8.66,-78.8,1.66),(7.7,-74.02,1.85),45),
    'ky-platform': ('孝子',(-4.19,-71.5,3.09),(-3.71,-39,3.11),46),
    'ky-wait': ('孝子',(4.31,-52.49,3.1),(7.35,-62,2.91),50),
    'ky-reverse': ('孝子',(4.33,28.7,3.1),(2.19,-59,3.09),38),
    'ky-approach': ('孝子',(-2,125,3.24),(-2,0,3.24),44),
    **{k:PILOT[k] for k in ('s-west','t-front','s-approach','t-approach','h-approach')},
    'n-approach':('なんば',(-2,125,3.24),(-2,0,3.24),44),
    'n-city':('新今宮',(-2,125,3.24),(-2,0,3.24),44),
    'h-suwa':('諏訪ノ森',(-2,125,3.24),(-2,0,3.24),44),
    # Additional front elevations from 10/12/11 manual reference pairs.
    # These are photographic comparison poses, not passenger eye heights.
    'ta-trace':('忠岡',(-10.928,117.969,2.3),(-12.231,111.541,2.598),60.64),
    'io-trace':('和泉大宮',(-13.578,138.073,1.593),(-13.751,112.622,4.761),27.074),
    'ta-refit':('忠岡',(-10.79,118.087,2.3),(-12.231,111.534,2.596),59.046),
    'ta-ticket':('忠岡',(-13.01,113.81,1.632),(-13.85,110.49,1.81),56),
    'ta-entry':('忠岡',(-10.27,115.21,1.608),(-10.992,110.82,1.89),54),
    'ky-trace':('孝子',(-21.855,-68.965,1.156),(-13.17,-65.897,2.621),62.672),
}
# Keep these first in each section. The sky atlas fades in over multiple calls
# even while the train is paused. New close-ups must not change the control sky.
MATCHED = (
    'ta-two','ta-one','ta-hall','ta-turn','ta-over','ta-ramp','ta-stairs',
    'ta-platform','ta-wait','ta-end','ta-approach','io-two','io-one','io-gate',
    'io-hall','io-over','io-steps','io-ramp','io-platform','io-column','io-end',
    'io-approach','s-west','t-front','s-approach','t-approach','h-approach',
    'n-approach','n-city','h-suwa','ky-front','ky-gate','ky-porch','ky-over',
    'ky-track','ky-crossing','ky-stairs','ky-platform','ky-wait','ky-reverse','ky-approach')
VIEWS = {**{k: VIEWS[k] for k in MATCHED}, **VIEWS}
# Use a separate camera fit that excludes the measured features. The aim does
# not move to compensate for changes in the ticket opening, windows or eave.
STANDARD=tuple(VIEWS)
VIEWS.update({
    'ta-anchors':('忠岡',(-10.826,118.318,2.185),(-12.276,111.549,2.586),57.183),
    'io-anchors':('和泉大宮',(-13.509,139.489,1.59),(-13.705,112.621,4.714),25.651),
    'ky-anchors':('孝子',(-20.754,-68.195,1.618),(-13.165,-65.889,2.668),71.057),
    'io-stand':('和泉大宮',(-10.171,119.5,2.282),(-17.29,112.62,2.715),62.2),
    'io-queue':('和泉大宮',(-15.453,115.182,2.29),(-17.056,118.546,1.924),51.22),
    'io-oblique':('和泉大宮',(-10.344,121.713,2.205),(-13.741,112.623,3.059),61.05),
    'io-gaps':('和泉大宮',(-20.003,120.331,2.179),(-17.402,118.345,1.96),57),
    # Separate, matched triplet for the inside of the Kyoshi gate.
    'ky-panel': ('孝子',(-6.666,-65.662,3.113),(-9.574,-64.656,2.654),47),
    'ky-strip': ('孝子',(-4.91,-68.879,3.56),(-7.737,-66.084,1.921),58),
    'ky-eaves': ('孝子',(-6.207,-74.121,3.149),(-4.992,-32.625,3.018),48),
})

def batches(args,selected):
    # A second 20-frame timing sequence can overlap the fade-in of the sky
    # atlas, which is generated in wall-clock slices. Measure each point on
    # a fresh game page. Normal comparison views retain the pilot's order.
    routes=('izumisano-namba' if args.up else 'namba-izumisano',
            'izumisano-wakayamako-up' if args.up else 'izumisano-wakayamako')
    for south,route in enumerate(routes):
        if ('south' if south else 'north') not in args.sections:continue
        keys=[k for k in selected if (VIEWS[k][0]=='孝子')==south]
        if args.samples:
            for key in keys:yield south,route,[key]
        elif keys:yield south,route,keys

def capture(args):
    args.out.mkdir(parents=True,exist_ok=True)
    stats={}
    reference=None
    if args.rain_particles:
        assert args.weather=='rain' and not args.fallback
        assert args.views and not any(k.startswith('ky-') for k in args.views)
        if not args.base:reference=json.loads(args.rain_particles.read_text())
    selected=args.views or (MATCHED if args.base else STANDARD)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/chromium',
             args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--lang=ja-JP'])
        for south,route,keys in batches(args,selected):
            page=make_page(b,args)
            requests=[]
            delivered=[]
            errors=[]
            warnings=[]
            expected=('station-kyoshi' if south else 'station-senshu')+('-lite' if args.quality=='low' else '')+'.glb.gz'
            if args.fallback:
                page.route('**/'+expected+'*',lambda r:r.fulfill(status=404,body='Missing test asset'))
            def issue(message):
                errors.append(message[:1400])
                print('browser',message[:1400],flush=True)
            page.on('pageerror',lambda e:issue(str(e)))
            page.add_init_script("addEventListener('webglcontextlost',()=>console.error('WebGL context lost'),true)")
            def console(m):
                if m.type=='warning' and '地上駅の部材を読み込めない' in m.text:warnings.append(m.text[:240])
                if m.type=='error':
                    if args.fallback and expected in m.location.get('url','') and '404' in m.text:return
                    issue(m.text)
            page.on('console',console)
            def received(r):
                if '.glb.gz' not in r.url:return
                name=r.url.split('/')[-1].split('?')[0]
                requests.append([name,r.status])
                if name.startswith(('station-senshu','station-kyoshi')):delivered.append((name,r))
            page.on('response',received)
            page.goto(f'http://127.0.0.1:{args.port}/?inspect=1&route={route}',wait_until='domcontentloaded')
            page.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500)
            assert page.evaluate('__densha.route.id')==route
            info=page.evaluate("""()=>{const c=__densha,gl=c.renderer.getContext();
                  return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
                   time:c.envState.timeOfDay,weather:c.envState.weather}}""")
            page.evaluate("""()=>{
              const debug=__densha.renderer.debug,report=debug.onShaderError;
              debug.onShaderError=(gl,p,v,f)=>{
                console.error('shader',gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f));
                report?.(gl,p,v,f);
              };
            }""")
            info['glb']={}
            if args.base:assert not delivered
            elif args.fallback:
                assert len(delivered)==1 and delivered[0][0]==expected and delivered[0][1].status==404 and warnings
                info['failure']=warnings
            else:assert len(delivered)==1 and delivered[0][0]==expected,requests
            for name,response in (delivered if not args.fallback else []):
                info['glb'][name]=asset_digest(name,response)
            print('loaded',route,info,flush=True)
            for key in keys:
                inputs=[*VIEWS[key],args.samples]
                if args.rain_particles:
                    result=page.evaluate(RAIN_PAIR,[*inputs,reference])
                    if 'rainInputs' not in info:info['rainInputs']=verify_rain(page,args,reference)
                    (args.out/f'{key}.png').write_bytes(base64.b64decode(result['png']))
                else:
                    result=page.evaluate(CENSUS if args.census else VIEW,inputs)
                assert not errors,errors[:3]
                assert not page.locator('section[role="alert"]').count(),page.locator('section[role="alert"]').inner_text()
                assert not page.evaluate('__densha.renderer.getContext().isContextLost()'),key
                assert len(result['data'])>6000,(key,len(result['data']))
                if key.startswith(('ta-','io-','ky-')):
                    shown=result['stats']['pieces']
                    assert any(n.startswith('Shell_') for n in shown)==(not args.base and not args.fallback),(key,shown)
                (args.out/f'{key}.webp').write_bytes(base64.b64decode(result['data']))
                sky=page.evaluate("""()=>{
                  const u=__densha.scene.getObjectByName('env-sky').material.uniforms;
                  return {cumulus:u.uCumulus.value,time:u.uTime.value};
                }""")
                stats[key]={**result['stats'],**info,'sky':sky,'route':route,'requests':requests}
                print(key,stats[key]['triangles'],stats[key]['calls'],flush=True)
                (args.out/'views.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
            page.close()
        b.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--port',type=int,default=4318)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--base',action='store_true')
    modes.add_argument('--fallback',action='store_true')
    parser.add_argument('--size',default='1152x684')
    parser.add_argument('--scale',type=float,default=1)
    parser.add_argument('--quality',choices=['low','mid'],default='mid')
    parser.add_argument('--hour',default='noon')
    parser.add_argument('--weather',default='clear')
    parser.add_argument('--up',action='store_true')
    instrumentation=parser.add_mutually_exclusive_group()
    instrumentation.add_argument('--samples',type=int,default=0)
    instrumentation.add_argument('--census',action='store_true')
    instrumentation.add_argument('--rain-particles',type=Path,help='Save baseline rain inputs or reuse them on the candidate')
    parser.add_argument('--sections',nargs='+',choices=['north','south'],default=['north','south'])
    parser.add_argument('--views',choices=VIEWS,nargs='+')
    capture(parser.parse_args())
