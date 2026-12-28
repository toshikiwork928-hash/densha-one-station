"""Local train from the regular TOP. The test clock and controls are those of tools/namba."""
from pathlib import Path
import base64, json, os, sys, time
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
nm=here.parent/'namba'
# Keep this corridor's compare.py ahead of the Namba reference module.
sys.path.insert(1,str(nm))
from webgl import open_game
import controls
from playwright.sync_api import sync_playwright

port,tag,device,case=sys.argv[1:5]
origin='http://127.0.0.1:'+port
out=Path(os.environ['QA_OUT'])/tag/(device+'-'+case)
out.mkdir(parents=True,exist_ok=True)
cache=Path(os.environ['QA_CACHE'])
w,h,ratio={'pc':(1100,650,1),'phone':(393,798,1),'small':(320,690,.75),
 'wide':(844,390,.75),'photo':(1129,938,1),'test':(800,472,1),'trace':(900,600,1)}[device]
mobile=device not in ('pc','test','trace')
up=case.startswith('up')
photo=case.startswith('photo')
entry='entry' in case
night='night' in case
pilot='pilot' in case
broken='fallback' in case
quality='high' if 'high' in case else 'mid' if 'mid' in case else 'low' if mobile or 'low' in case else 'mid'
env=dict(timeOfDay='night' if night else 'morning' if photo else 'evening' if 'evening' in case else 'noon',
         weather='rain' if night else 'clear',intensity=.6,quality=quality)
route='izumisano-namba' if up else 'namba-izumisano'
first,last=('天下茶屋','春木') if photo else ('岸里玉出','住吉大社') if pilot else ('新今宮','住ノ江')
if 'seam' in case:first,last='なんば','七道'
if up:first,last=last,first
selection=dict(routeId=route,service='local',stageId='all',mode='normal',vehicles={})
def log(*s):print(time.strftime('%T'),*s,flush=True)
def save(name,value):
 (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=1))
def drive():
 js=(nm/'drive.js').read_text()
 def change(a,b):
  nonlocal js
  assert a in js,a
  js=js.replace(a,b)
 change('step<8500','step<24800')
 change("'running-rails'","'osaka-','running-rails'")
 change("['なんば',9910]", "['住ノ江',3210,11.4],['住吉大社',4210,11.4],['粉浜',4810,11.4],['北側',5190,22.8],['岸里玉出',6010,13.4],['天下茶屋',6910],['萩ノ茶屋',8020,13],['なんば',9910]")
 if photo:
  change('time+=50;window.tick();step++','if(smoothPhoto)for(let frame=0;frame<2+(step%2);frame++){time+=20;window.tick()}else{time+=50;window.tick()}step++')
  change('const driver=()=>{',(here/'approach.js').read_text()+'\n const driver=()=>{if(photoDrive())return;')
 return js
def fixed():
 js=(nm/'fixed.js').read_text()
 # Keep the original game camera and render path for measurements between
 # train runs. Only the photograph registration points and frame names vary.
 defs=json.loads((here/('lens.json' if 'lens' in case else 'views.json')).read_text())
 js=js[:js.index(' const defs=[')]+' const defs='+json.dumps(defs)+';\n'+js[js.index(' const names=new Set();'):]
 return js.replace('/^(NM_|','/^(osaka-|NM_|')
with sync_playwright() as p:
 b,t,errors,warnings,assets=open_game(p,origin,w,h,mobile,cache)
 if broken:
  t.route('**/osaka-south*.glb.gz',lambda r:r.fulfill(status=200,body=b'missing kit'))
 t.add_init_script("""if(!%s){localStorage.setItem('densha.selection.v1',JSON.stringify(%s));localStorage.setItem('densha.env.v1',JSON.stringify(%s));}
 performance.setResourceTimingBufferSize(4096);
 const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{if(f.name==='loop'){window.tick=f;return 0}return raf(f)};
 let seed=12127;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const tm=setTimeout.bind(window);window.setTimeout=(f,n,...a)=>tm(f,n===20000?240000:n,...a)"""%(json.dumps(entry),json.dumps(selection),json.dumps(env)))
 t.on('pageerror',lambda e:log('pageerror',e))
 t.on('console',lambda m:log(m.type,m.text[:240]) if m.type in ('warning','error') else None)
 log('loading',origin,device,case,env)
 t.goto(origin+'/',wait_until='domcontentloaded')
 t.wait_for_function("window.__densha?.assetsReady && window.__qa && window.tick && document.querySelector('.landing [data-line]')",polling=250)
 log('landing',len(assets),errors[:2],warnings[:2])
 if entry and up:
  # Changing direction reloads the page. A frozen RAF has allowed only
  # one title frame so far. Let the normal second frame report a healthy
  # GPU; a pending boot would correctly trigger low-quality recovery.
  health=t.evaluate("""()=>{
   const pending=()=>sessionStorage.getItem('densha.render.pending.v1');
   const first=pending();
   window.tick();
   return [first,pending(),!!document.querySelector('[role=alert]')];
  }""")
  log('title frames',health)
  assert health==['pending',None,False],health
 if entry:t.screenshot(path=str(out/'landing.png'))
 controls.press(t,mobile,'.landing [data-line=shiokaze]')
 t.wait_for_function("document.querySelector('#go:enabled')",polling=250)
 init=controls.select(t,mobile,route,'local',first,last,log)
 log('menu',init)
 t.screenshot(path=str(out/'menu.png'))
 controls.press(t,mobile,'#go')
 meta=t.evaluate(drive(),dict(up=up,ratio=ratio,device=device,case=case,env=env,ham=False))
 meta['downloads']=t.evaluate(r"""()=>performance.getEntriesByType('resource')
   .filter(e=>/\.(glb\.gz|mp3)$/.test(e.name)).map(e=>({file:e.name.split('/').pop(),bytes:e.decodedBodySize,status:e.responseStatus}))""")
 meta['quality']=t.evaluate("async()=> (await import('/src/env/settings.ts')).loadSettings().quality")
 if broken:
  meta['fallback']=t.evaluate("""()=>{
    const names=[];
    __densha.scene.traverse(o=>{if(o.name)names.push(o.name)});
    return {osaka:names.filter(n=>/^osaka-(Shell_OS_|Detail_OS_|park-)/.test(n)).length,
      original:names.filter(n=>/^North_Shell_(Tile|Hip|Flat|Court|Tower)/.test(n)).length,
      namba:names.filter(n=>/^North_Shell_NM_/.test(n)).length}
  }""")
  fallback=meta['fallback']
  assert not fallback['osaka'] and fallback['original'] and fallback['namba'],fallback
 meta.update(menu=init,assets=assets,version=b.version,case=case)
 log('train',meta['train'],meta['car'],meta['cars'],meta['stops'],meta['env'],meta['quality'])
 assert meta['stops']==[first,last] and meta['service']=='local' and meta['quality']==quality
 assert meta['env']['timeOfDay']==env['timeOfDay'] and meta['env']['weather']==env['weather']
 if photo:assert (meta['train'],meta['car'],meta['cars'])==('6821','commuter-new',4)
 if entry:
  meta['controls']=controls.departure(t,mobile,log)
 stats=[]
 def record():
  save('stats',dict(meta=meta,stats=stats,errors=errors,warnings=warnings))
  save('journey',t.evaluate('()=>window.journey'))
 def capture(row,hud=False):
  name=row['name']
  (out/(name+'.png')).write_bytes(base64.b64decode(row.pop('image')))
  stats.append(row)
  log(name,'km',round(row.get('canonical',0),2),'v',round(row['v']*3.6,3),'clock',row['clock'],'rest',row.get('remaining'),row['api'],[k for k in row['draws'] if 'OS_' in k or 'osaka-' in k][:6])
  record()
  if hud:t.screenshot(path=str(out/(name+'-hud.png')))
  if os.getenv('OS_EXPOSURE')=='1':
   visible=t.evaluate((here/'exposure.js').read_text())
   save(name+'-visible',visible)
   log('visible',name,visible['total'],len(visible['rows']))
  if name in os.getenv('OS_PARITY','').split(','):
   parity=t.evaluate((nm/'parity.js').read_text(),True)
   save(name+'-parity',parity)
   log('rail pixels changed',parity['pixels'],parity['unculled'],parity['culled'])
   assert parity['pixels']==0 and parity['unculled']['triangles']>=parity['culled']['triangles'],parity
  if name in os.getenv('OS_PROFILE','').split(','):
   timing=t.evaluate((nm/'measure.js').read_text(),dict(warmup=3,samples=int(os.getenv('OS_SAMPLES','20'))))
   save(name+'-profile',timing)
  assert not row['lost'] and (row['mode']==row['realMode'] or row['mode']=='fixed')
 record()
 if 'rolling' in case:
  from rolling import script,check
  meta['shots']=[[0,'outside',2]]
  capture(t.evaluate('a=>sampleNamba(...a)',meta['shots'][0]))
  moving=t.evaluate(script())
  save('cars',moving)
  meta['result']=moving['result']
  log('body',moving['frames'],moving['placements'],moving['maxStep'],moving['narrow'],moving['conflicts'])
  record()
  check(moving,meta['cars'])
 elif 'fixed' in case:
  meta['shots']=t.evaluate(fixed(),dict(ratio=ratio,filter=os.getenv('OS_VIEWS')))
  for index,name,_ in meta['shots']:capture(t.evaluate('i=>fixedNamba(i)',index))
 elif photo:
  row=t.evaluate('view=>takePhoto(view)',0 if 'cab' in case else 2)
  capture(row,True)
  assert row['hud']=='7:39:22' and round(row['remaining'])==410 and int(row['v']*3.6)==71 and row['notch']==0,row
  meta['shots']=[]
 else:
  marks=[8350,8120,7850,7430,7110,6700,6400,6220,5790,5520,5190,4980,4620,4390,3990,3670,3430]
  if pilot:marks=[5580,5190,4980,4550]
  if 'brief' in case:marks=[7880,6510,5190,4490,3650]
  # Run beyond both ends with a local. Include the last roof bay, the
  # first open span and the approach on the opposite side of each change.
  if 'seam' in case:marks=[9890,9180,8650,8530,8460,8400,8240,8120,8020,7870,7050,6990,6920,6840,5510,5250,4890,4410,3870,3310,3230,3170,3010,2600]
  starts=t.evaluate("async marks=>{const {terminalSection}=await import('/src/world/north/namba.ts');return marks.map(x=>terminalSection(__densha.route).mapS(x)-__densha.state.train.s)}",marks)
  exterior={9180,8460,8020,6990,5510,5250,4890,4410,3870,3230}
  def mode(s):
   if 'seam' not in case or s not in exterior:return 0
   return 2 if s in (5510,4890,3870) else 3
  meta['shots']=sorted([[d,('formation' if mode(s)==3 else 'angle' if mode(s) else 'cab')+str(s),mode(s)] for s,d in zip(marks,starts) if d>=0])
  for shot in meta['shots']:capture(t.evaluate('a=>sampleNamba(...a)',shot),shot[1] in ('cab7880','cab5190','cab4490'))
 if not pilot and not photo and 'fixed' not in case and 'rolling' not in case:
  meta['result']=t.evaluate('()=>finishNamba()')
  log('finish',str(meta['result'])[:400])
  t.screenshot(path=str(out/'result.png'))
  assert meta['result']['state']=='result'
 record()
 b.close()
 assert not errors and (not warnings if not broken else any('大阪市南部' in w for w in warnings)),(errors,warnings)
