"""Additional forward views for release review. Run on each Vite server separately."""
from pathlib import Path
import base64, json, sys
from playwright.sync_api import sync_playwright

port, folder = sys.argv[1:3]
dest = Path(folder)
dest.mkdir(exist_ok=True, parents=True)
region=sys.argv[3]
# feature chainage, lateral look offset relative to running track
sites={'kishiwada':[(1112,3),(2600,-19),(3650,3),(5240,14)],
       'izumisano':[(535,-16),(1637,2),(3950,4),(5004,3),(5910,18),(7380,-18)]}
if region=='shiokaze':sites[region]=[(6240,-16),(6510,-3.6)]
extra='--bridge' in sys.argv
if extra or '--all' in sys.argv:
    details={'izumisano':[(1692,2.1,2.1,1710,6.5,.53),(4010,2.1,2.1,4028,6.5,.53),(5055,2.1,2.1,5073,6.5,.53),(4020,-215,12,4037,-227,-1),(6378,167,19,6401,175,0),(7310,0,3.35,7338,22,1.3)],
             'kishiwada':[(1168,2.1,2.1,1186,6.5,.53),(3695,2.1,2.1,3713,6.5,.53),(2650,0,3.35,2678,22,1.3)]}
    if extra:sites[region]=[(a,b) for a,b,*_ in details[region]]
offset=0 if region=='kishiwada' else 4
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
    for w, h in [(960, 600), (320, 690), (393, 852)]:
        if any(arg.startswith("--width=") for arg in sys.argv) and f"--width={w}" not in sys.argv:continue
        route=region+("-up" if w==320 else "")
        tab = browser.new_page(viewport={'width':w, 'height':h}, is_mobile=w<500, has_touch=w<500)
        tab.route('https://**', lambda r:r.abort())
        tab.on('console',lambda m:print('ERR',m.text[:450],flush=True) if ('Shader Error' in m.text or '泉州の近景' in m.text or '駅の座席は従来' in m.text) else None)
        tab.on('pageerror', lambda e:print('ERR', str(e)[:160], flush=True))
        cfg = dict(quality='low' if w<500 else 'mid', timeOfDay='night' if w==393 else 'noon',
                   weather='rain' if w==393 else 'clear', intensity=.6)
        tab.add_init_script("""localStorage.setItem('densha.env.v1',JSON.stringify(%s));
            let seed=81;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
            window.q=[];window.requestAnimationFrame=f=>q.push(f);
            window.tick=()=>q.splice(0).forEach(f=>f(performance.now()));""" % json.dumps(cfg))
        tab.goto(f'http://localhost:{port}/?inspect=1&route={route}',wait_until='domcontentloaded',timeout=600000)
        tab.wait_for_function("window.__densha?.assetsReady && document.querySelector('.scene-inspector')",polling=500,timeout=600000)
        if '--all' in sys.argv:
            print('BANK',tab.evaluate('''()=>{const result=[];__densha.scene.traverse(o=>{
              if(o.name==='Shell_SenshuBank')result.push(o.userData.banks);
              if(o.name==='river'&&o.material.name==='Senshu-Estuary')result.push('water')
            });return result}'''),flush=True)
        sequence=[(i,a,b,extra) for i,(a,b) in enumerate(sites[region])]
        if '--all' in sys.argv and w==960:
            sequence=[(i,v[0],v[1],True) for i,v in enumerate(details[region])]+sequence
        for i,mid,side,detail in sequence:
          for view in ['way'] if detail else (['way'] if i==0 else ['roof']) if region=='shiokaze' else (['way','platform'] if w==960 and i+offset!=9 else ['way'] if w==320 or i+offset==9 else ['platform']):
            row = tab.evaluate('''([i,mid,side,w,view,override])=>{
              const c=__densha,r=c.renderer,st=c.route.stations.map(x=>(x.platform.from+x.platform.to)/2);
              if(c.route.id.includes('-up'))st.reverse();
              const rev=w===320;
              const s=view==='platform'?st[i+1]-67:rev?st[0]+110-mid:mid;
              const l=c.track.pathLat(s),ls=s+(view!=='way'?30:Math.abs(side)>10?22:58);
              const ll=view==='platform'?l-(i===0&&st.length===5?4:3.6):l+(rev?-side:side);
              if(w<500)r.setPixelRatio(.75);
              c.state.train.s=s;
              window.__inspectCam={s,lat:l,y:3.35,ls,llat:ll,ly:view!=='way'?2.35:Math.abs(side)>10?1.35:1.85};
              if(override){
                const [s,lat,y,ls,llat,ly]=override;
                window.__inspectCam={s,lat,y,ls,llat,ly};
              }
              // Advance culling to the new camera before rendering the measured frame.
              const draw=r.render;r.render=()=>{};tick();r.render=draw;tick();
              return {s:window.__inspectCam.s,l:window.__inspectCam.lat,ls:window.__inspectCam.ls,ll:window.__inspectCam.llat,calls:r.info.render.calls,tri:r.info.render.triangles,url:r.domElement.toDataURL('image/jpeg',.95)};
            }''', [i,mid,side,w,view,details[region][i] if detail else None])
            name=f'{offset+i}-{w}-{view}' if region!='shiokaze' else 'hamadera-'+view
            if detail:name=region+'-detail-'+str(i)
            (dest/(name+'.jpg')).write_bytes(base64.b64decode(row.pop('url').split(',')[1]))
            print(name,json.dumps(row),flush=True)
        tab.close()
