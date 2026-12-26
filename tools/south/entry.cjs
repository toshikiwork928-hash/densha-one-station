const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:800,height:480}});
p.setDefaultTimeout(540000);
p.on('pageerror',e=>console.log(e.message));
await p.addInitScript(()=>localStorage.setItem('densha.env.v1',JSON.stringify({quality:'low'})));
const run=process.argv[4] || 'izumisano-wakayamako';
const airport=run.startsWith('airport');
if(airport)await p.addInitScript(()=>{
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.name==='loop'?(window.drawGame=f,0):raf(f);
});
await p.goto('http://localhost:'+process.argv[2]+'/');
const steps=airport?['[data-line=airport]','[data-dir=airport-namba'+(run.endsWith('-up')?'-up':'')+']','[data-service=local]','[data-local='+run+']']:['[data-line=shiokaze]','[data-section=izumisano-wakayamako]'];
if(process.argv[4]&&!airport)steps.push('[data-dir='+run+']');
for(const sel of [...steps,'#go:enabled']){
 await p.waitForSelector(sel);
 if(sel==='#go:enabled')await p.waitForFunction(r=>window.__densha?.route.id===r,run);
 console.log(sel,await p.evaluate(()=>window.__densha?.route.id));
 await p.locator(sel).evaluate(b=>b.click());
}
await p.waitForTimeout(4000);
await p.evaluate(()=>window.__advance(21));
await p.keyboard.press('n');
for(let i=0;i<4;i++)await p.keyboard.press('w');
await p.evaluate(()=>window.__advance(6));
if(airport)await p.evaluate(()=>{drawGame();drawGame()});
await p.waitForTimeout(7000);
console.log(await p.evaluate(()=>[__densha.route.id,__densha.state.state,__densha.state.train.s,__densha.state.train.v,__densha.state.train.notch,__densha.service?.id]));
await p.screenshot({path:process.argv[3]});
}finally{await b.close()}
})()
