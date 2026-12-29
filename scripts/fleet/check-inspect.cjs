/** オフライン比較画面の両側、原寸、測点、変更前をPC幅・タッチ幅で確認する。
 * QA_BROWSER=/path/to/chromium node scripts/fleet/check-inspect.cjs 1000-inspect.html
 */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(require.resolve('playwright-core',{paths:[path.resolve(process.env.QA_TOOLS||'.')]}));
const src=fs.readFileSync(process.argv[2],'utf8');
const ids=['1002','1802','1302','1602','1102','1502','1032','1702',
           '1001','1801','1301','1601','1101','1501','1031','1701'];

async function verify(browser,width,height){
  const touch=width<500;
  const p=await browser.newPage({viewport:{width,height},locale:'ja-JP',isMobile:touch,hasTouch:touch});
  const errors=[];
  p.setDefaultTimeout(180000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    errors.push(route.request().url().slice(0,128));
    return route.abort();
  });
  await p.setContent(src,{waitUntil:'domcontentloaded'});
  const choose=async key=>{
    const label=p.locator('.fv label[for="fv-'+key+'"]');
    if(touch)await label.tap();else await label.click();
  };
  const visible=selector=>p.locator('.fv '+selector+':visible');
  assert.deepEqual(await p.locator('.fv-row label').allTextContents(),ids);
  await choose('old');
  assert.equal(await visible('.fv-before').count(),1);
  await choose('old');
  assert.equal(await visible('.fv-before').count(),0);
  await choose('guides');assert.equal(await visible('svg').count(),0);
  await choose('guides');assert.equal(await visible('svg').count(),1);
  await choose('zoom');assert.equal(await visible('.fv-scroll').evaluate(e=>e.scrollWidth),1200);
  await choose('zoom');
  const seen=new Set();
  for(const [i,n] of ids.entries()){
    await choose(n);
    for(const [side,label] of [['sea','海側'],['hill','山側']]){
      await choose(side);
      const v=await visible('.fv-case').evaluate(async card=>{
        const visible=e=>e.getBoundingClientRect().width>0;
        const images=Array.from(card.querySelectorAll('img')).filter(visible);
        await Promise.all(images.map(im=>{im.loading='eager';return im.decode()}));
        const host=Array.from(card.querySelectorAll('.fv-scroll')).find(visible);
        const photo=Array.from(card.querySelectorAll('a')).find(visible);
        return {alt:images.map(x=>x.alt),dims:images.map(x=>[x.naturalWidth,x.naturalHeight]),
          photo:photo.href,pane:host.scrollWidth-host.clientWidth,
          guides:host.querySelectorAll('svg path').length,
          overflow:document.documentElement.scrollWidth-window.innerWidth};
      });
      const cab=[0,5,6,7].includes(i%8);
      const text=n+'号　'+label;
      assert.deepEqual(v.alt,[text,text+'の車番',...(cab?[n+'号の正面の車番']:[])]);
      assert.deepEqual(v.dims,[[1200,342],[1040,480],...(cab?[[940,870]]:[])]);
      assert.equal(v.pane,0);assert.equal(v.overflow,0);assert.equal(v.guides,6);
      assert(v.photo.startsWith('https://'));
      assert.equal(await visible('label[for="fv-old"]').count(),i<6?1:0);
      seen.add(v.alt[0]);
    }
  }
  assert.equal(seen.size,32);assert.deepEqual(errors,[]);
  console.log(width+'×'+height,touch?'touch':'mouse',seen.size,'面 外部読込0件');
  await p.close();
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_BROWSER});
  try{
    await verify(browser,1220,920);
    await verify(browser,390,844);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
