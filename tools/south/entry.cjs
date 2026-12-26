const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:800,height:480}});
p.setDefaultTimeout(540000);
p.on('pageerror',e=>console.log(e.message));
await p.addInitScript(()=>localStorage.setItem('densha.env.v1',JSON.stringify({quality:'low'})));
await p.goto('http://localhost:'+process.argv[2]+'/');
for(const sel of ['[data-line=shiokaze]','[data-section=izumisano-wakayamako]','#go:enabled']){
 await p.waitForSelector(sel);
 console.log(sel,await p.evaluate(()=>window.__densha?.route.id));
 await p.locator(sel).evaluate(b=>b.click());
}
await p.waitForTimeout(4000);
await p.evaluate(()=>window.__advance(21));
await p.keyboard.press('n');
for(let i=0;i<4;i++)await p.keyboard.press('w');
await p.evaluate(()=>window.__advance(6));
await p.waitForTimeout(7000);
console.log(await p.evaluate(()=>[__densha.route.id,__densha.state.state,__densha.state.train.s,__densha.state.train.v,__densha.state.train.notch,__densha.service?.id]));
await p.screenshot({path:process.argv[3]});
}finally{await b.close()}
})()
