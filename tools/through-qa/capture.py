# Executed with the launcher's browser scope.
def js(name):
 return Path(__file__).with_name(name+'.js').read_text()
def imagefile(name,data):
 (dest/(name+'.jpg')).write_bytes(base64.b64decode(data.split(',')[1]))
def go():
 top=t.evaluate("""([first,last])=>{
 const c=__densha, names=c.route.stations.map(x=>x.name);
 for(const [key,label] of [['from',first],['to',last]]){
   const el=document.querySelector('[data-range="'+key+'"]');
   el.value=String(names.indexOf(label));
   if(!el.value)throw Error(key+':'+label+' '+Array.from(el.options,o=>o.textContent));
   el.dispatchEvent(new Event('change',{bubbles:true}))
 }
 document.querySelector('#go').click();
 const st=c.state;
 return [c.route.id,names[st.fromIndex],names[st.endIndex],st.state,c.cameraMode,st.sel.service,c.envState]
}""",[first,last])
 record('selected',top)
 assert top[:3]==[route,first,last] and top[3] in ['dwell','run'] and top[4]=='cab'
 record('geometry',t.evaluate(js('audit')))
 plan=t.evaluate(js('drive'),index)
 record('plan',plan)
 for i,(s,tag,n) in enumerate(plan):
  for j in range(n):
   row=t.evaluate('a=>driveQA(...a)',[s,tag,j])
   imagefile('%03d-%02d'%(i,j),row.pop('image'))
   record('frame',row)
   if i==0 and j==0:
    t.screenshot(path=str(dest/'hud.jpg'),timeout=240000)
 record('finish',t.evaluate('finishQA()'))
 t.evaluate("()=>{document.querySelector('#quitBtn')?.click()}")
go()
