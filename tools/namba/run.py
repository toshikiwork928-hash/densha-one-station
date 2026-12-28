"""Normal TOP, repeatable moving views and fixed supplementary cameras. Run in repository root."""
from pathlib import Path
import base64,json,sys,time,os
from webgl import open_game
import controls
from playwright.sync_api import sync_playwright
port,tag,device,case=sys.argv[1:5]
root=Path(__file__).parent
out=Path(os.environ.get('QA_OUT','out/namba'))/tag/(device+'-'+case)
out.mkdir(parents=True,exist_ok=True)
cache=Path(os.environ.get('QA_CACHE','out/cc0'))
origin='http://127.0.0.1:'+port
width,height,ratio={'pc':(1100,650,1),'393':(393,798,1),'photo':(412,794,1),'320':(320,690,.75),'land':(844,390,.75),'test':(840,500,1),'map':(922,2048,1),'aerial':(810,1020,1),'record':(2048,922,1),'museum':(762,799,1),'facade':(494,742,1),'brick':(540,720,1),'plaza':(1000,666,1),'naka':(800,421,1)}[device]
if device=='pc' and 'hall' in case:width,height=1100,824
mobile=device in ('393','320','land','photo')
up=case.startswith('up')
entry='entry' in case
if entry or 'native' in case:ratio=1
fallback='fallback' in case
short='short' in case
ham='hamadera' in case
reverse_ham=ham and 'return' in case
route=('shiokaze-up' if reverse_ham else 'shiokaze') if ham else ('namba' if up else 'namba-up') if short else ('izumisano-namba' if up else 'namba-izumisano')
service='local' if ham or 'local' in case else 'limited' if 'limited' in case else 'southern'
first,last=('浜寺公園','諏訪ノ森') if ham else ('新今宮','なんば') if up else ('なんば','天下茶屋')
if reverse_ham:first,last=last,first
sel=dict(routeId=route,service=service,stageId='all',mode='normal',vehicles={})
env=dict(timeOfDay='night' if 'night' in case else 'evening' if 'evening' in case else 'noon',weather='rain' if 'night' in case else 'clear',intensity=.6,quality='low' if mobile else 'mid')
if 'high' in case:env['quality']='high'
elif 'mid' in case:env['quality']='mid'
def js(f):return (root/(f+'.js')).read_text()
def save(name,v):
 (out/name).write_text(json.dumps(v,ensure_ascii=False,indent=1))
def log(*s):print(time.strftime('%T'),*s,flush=True)
with sync_playwright() as p:
 b,t,errors,warnings,assets=open_game(p,origin,width,height,mobile,cache,fallback)
 if case=='upwithouttramfixed':
  # The alternate road mask at Hamadera changes which infill houses can
  # fit farther along the northern part of this same through route.
  t.route('**/hamadera.glb.gz',lambda r:r.fulfill(status=200,body=b'invalid for field failure control'))
 t.add_init_script("""if(!%s){localStorage.setItem('densha.selection.v1',JSON.stringify(%s));localStorage.setItem('densha.env.v1',JSON.stringify(%s));}
 performance.setResourceTimingBufferSize(4096);
 const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{if(f.name==='loop'){window.tick=f;return 0}return raf(f)};
 let seed=12127;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const tm=setTimeout.bind(window);window.setTimeout=(f,n,...a)=>tm(f,n===20000?240000:n,...a)"""%(json.dumps(entry),json.dumps(sel),json.dumps(env)))
 launch=time.monotonic()
 t.goto(origin+'/',wait_until='domcontentloaded')
 t.wait_for_function("window.__densha?.assetsReady && window.__qa && window.tick && document.querySelector('.landing [data-line]')",polling=250)
 log('top',env,sel,'errors',errors[:3],warnings[:2])
 if entry:
  t.screenshot(path=str(out/'landing.png'))
  controls.press(t,mobile,'.landing [data-line=shiokaze]')
 elif mobile:t.locator('.landing [data-line=shiokaze]').tap(force=True)
 else:t.locator('.landing [data-line=shiokaze]').click(force=True)
 t.wait_for_function("document.querySelector('#go:enabled')",polling=250)
 init=controls.select(t,mobile,route,service,first,last,log) if entry else t.evaluate("""([first,last])=>{
  const c=__densha, names=c.route.stations.map(x=>x.name);
  for(const [key,label] of [['from',first],['to',last]]){
   const el=document.querySelector('select[data-range="'+key+'"]');
   el.value=String(names.indexOf(label));
   if(!el.value)throw Error(key+':'+label+' '+Array.from(el.options,o=>o.textContent));
   el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  return [c.route.id,c.state.sel.service,...[...document.querySelectorAll('select[data-range]')].map(el=>el.selectedOptions[0]?.textContent)];
 }""",[first,last])
 log('menu',init)
 t.screenshot(path=str(out/'menu.png'))
 if entry:controls.press(t,mobile,'#go')
 elif mobile:t.locator('#go').tap(force=True)
 else:t.locator('#go').click(force=True)
 args=dict(up=up,ratio=ratio,device=device,case=case,env=env,ham=ham)
 meta=t.evaluate(js('drive'),args)
 meta['qualityProbe']=t.evaluate("""async ()=>{
  const {loadSettings,qualitySpec}=await import('/src/env/settings.ts');
  const q=loadSettings().quality, spec=qualitySpec(q), c=window.__densha;
  return {quality:q,shadows:c.renderer.shadowMap.enabled,
    shadowSize:c.renderer.shadowMap.enabled?c.env.sun.shadow.mapSize.x:0,
    spec, dpr:devicePixelRatio, ratio:c.renderer.getPixelRatio()};
 }""")
 probe=meta['qualityProbe']
 def downloads():return t.evaluate("""()=>performance.getEntriesByType('resource')
   .filter(e=>/\\.(glb\\.gz|mp3)$/.test(e.name))
   .map(e=>({file:e.name.split('/').pop(),bytes:e.decodedBodySize,
             encoded:e.encodedBodySize,transfer:e.transferSize,status:e.responseStatus}))""")
 meta['downloads']=downloads()
 assert probe['quality']==env['quality'] and probe['dpr']==1,probe
 assert all(probe[k]==probe['spec'][k] for k in ('shadows','shadowSize')),probe
 if case=='upwithouttramfixed':
  assert any('浜寺の近景を読み込めないため' in w for w in warnings),warnings
  assert t.evaluate("()=>!__densha.scene.getObjectByName('Hamadera_2021')&&!!__densha.scene.getObjectByName('North_Shell_NM_Parks')")
 elif case=='upfixed':
  assert t.evaluate("()=>!!__densha.scene.getObjectByName('Hamadera_2021')")
 if fallback:
  assert any('なんば構内の近景' in w for w in warnings),warnings
  assert t.evaluate("()=>!__densha.scene.getObjectByName('North_Shell_NM_Parks')")
 # Network timeouts can leave an otherwise valid pose with the fallback town.
 # Only the deliberate corrupt-asset controls may emit their own warning.
 def check_assets():
  expected=('なんば構内の近景' if fallback else
            '浜寺の近景を読み込めないため' if case=='upwithouttramfixed' else None)
  bad=[w for w in warnings if not expected or expected not in w or 'AbortError' in w]
  if bad:raise RuntimeError(str(bad[:3]))
 check_assets()
 if not ham:
  meta['shinLighting']=t.evaluate(js('lighting'),False)
  log('shelter lighting',meta['shinLighting'])
 fixed='fixed' in case
 if fixed:meta['shots']=t.evaluate(js('fixed'),dict(ratio=ratio,filter=os.getenv('NM_VIEWS')))
 if 'rolling' in case:
  assert not (entry or fixed or ham or fallback)
  meta['shots']=[[0,'outside',2]]
 meta.update(menu=init,assets=assets,version=b.version,init_seconds=round(time.monotonic()-launch,2),case=case)
 log('ready',str(meta)[:385],errors[:2],warnings[:3])
 assert meta['stops']==[first,last] and meta['service']==service
 if entry:
  meta['controls']=controls.departure(t,mobile,log)
  save('controls.json',meta['controls'])
 stats=[]
 def record():
  save('stats.json',dict(meta=meta,stats=stats,errors=errors,warnings=warnings[:24]))
  save('journey.json',t.evaluate('()=>window.journey'))
 record()
 for mark,name,mode,*rest in meta['shots']:
  row=t.evaluate('i=>fixedNamba(i)',mark) if fixed else t.evaluate('a=>sampleNamba(...a)',[mark,name,mode,*rest])
  (out/(name+'.png')).write_bytes(base64.b64decode(row.pop('image')))
  stats.append(row)
  log(name,row.get('s'),row['eye'],row['api'],errors[:1])
  # The timing sequence skips arrival. Check the installed lights when
  # the train is stopped there instead of keeping the pre-departure sample.
  point_view=('exit' if entry else 'origin') if up else ('station2' if 'measure' in case else 'arrival')
  if not (ham or fixed) and name==point_view:
   meta['shinLighting']=t.evaluate(js('lighting'),True)
  if fixed and name.startswith('board'):
   mount=row['boardMount']
   log('200 m',mount)
   if os.getenv('NM_CHECK_MOUNT'):
    assert meta['train']=='0214' and meta['service']=='limited'
    assert all(abs(mount[k]-goal)<.003 for k,goal in
               dict(s=9780,l=-21.55,plate=2.2,width=.7,foot=1.51).items()),mount
  if not fixed and name in os.getenv('NM_PARITY','').split(','):
   bands=os.getenv('NM_BANDS')
   passes=[('rails-',True),('fittings-',False)] if bands=='both' else [('',bool(bands))]
   for label,rails in passes:
    result=t.evaluate(js('parity'),rails)
    save(name+'-'+label+'parity.json',result)
    log('geometry',name,result)
  if not fixed and name in os.getenv('NM_PROFILE','').split(','):
   timing=t.evaluate(js('measure'),dict(samples=int(os.getenv('NM_SAMPLES',0)),warmup=int(os.getenv('NM_WARMUP',0))))
   save(name+'-profile.json',timing)
   log('profile',name,timing['total'],len(timing['times']))
  if name in ('origin','station','station2','exit','incoming','arrival','start','formation'):
   t.screenshot(path=str(out/(name+'-hud.png')))
  if not fixed and name=='station2' and os.getenv('NM_STABILITY'):
   stability=t.evaluate(js('stability'))
   for frame in stability['frames']:
    (out/('roof-'+frame['name']+'.png')).write_bytes(base64.b64decode(frame.pop('image')))
   save('roof.json',stability)
   log('station roof',stability['covers'],'bays',stability['step'],'m per step')
  record()
 if 'rolling' in case:
  rolling=t.evaluate(js('cars'))
  save('cars.json',rolling)
  log('vehicle triangles',rolling['placements'],rolling['narrow'],'pairs',rolling['conflicts'],'cuts')
  assert rolling['frames']==rolling['result']['steps']-2 and rolling['frames']>500,rolling['frames']
  assert rolling['sets']['playerTrain']==meta['cars'] and rolling['placements']['playerTrain']>1000
  assert len(rolling['parked'])==5 and all(rolling['sets'].get(k)==n for k,(_,n) in rolling['parked'].items())
  assert rolling['faces'].get('platform-slab') and rolling['faces'].get('pilot-platform-trim')
  if case=='downshorteveningrolling':
   assert rolling['placements'].get('timetable-counter',0)>0
  assert rolling['maxStep']<3 and rolling['tops']['playerTrain']>4.5
  assert rolling['broad']>0 and rolling['narrow']>0
  assert not rolling['conflicts'],rolling['issues'][:3]
  meta['end']=rolling['result']
 else:meta['end']=None if fixed else t.evaluate('()=>finishNamba()')
 if fixed and os.getenv('NM_LOD'):
  lod=t.evaluate(js('lod'),probe['quality']=='low')
  save('lod.json',lod)
  log('LOD',len(lod),sum(v['range']==94 for v in lod))
 if os.getenv('NM_BEDS'):
  beds=t.evaluate("""async low=>{
    const {rootTest}=await import('/tools/namba/root-test.ts');
    const {nambaFrame}=await import('/src/world/namba-frame.ts');
    const c=window.__densha;
    return rootTest(c,nambaFrame(c),low,false);
  }""",probe['quality']=='low')
  save('beds.json',beds)
  log('plants',beds['sites'],len(beds['items']),len(beds['issues']))
  assert not beds['issues'],beds['issues'][:4]
 # The five speech banks are requested after start, not at the landing page.
 meta['downloads']=downloads()
 record()
 if not fixed:
  t.screenshot(path=str(out/'result.png'))
  assert meta['end']['state']=='result'
  if entry:
   meta['controls']['replay']=controls.replay(t,mobile,out)
   save('controls.json',meta['controls'])
   record()
 log('done',str(meta['end'])[:430],errors[:3])
 b.close()
 if errors:raise RuntimeError(str(errors[:4]))
 check_assets()
