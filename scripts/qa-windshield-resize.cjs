// Optional local WebGL regression. Not part of public Vite build; follows
// qa-sign-faces.cjs's independently installed QA_TOOLS dependencies.
// Run: QA_TOOLS=output/browser node scripts/qa-windshield-resize.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const env=process.env,dep=id=>require(require.resolve(id,{paths:[path.resolve(env.QA_TOOLS||'.')]}));
const {chromium}=dep('playwright-core'),pkg=dep('@sparticuz/chromium'),bin=pkg.default||pkg;
const contents=`
import * as THREE from 'three';
import {createWindshield} from './src/env/windshield';
import {buildCabShell} from './src/world/cab-shell';
window.inspectWindshieldResize=()=>{
 const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
 renderer.setSize(393,850);document.body.appendChild(renderer.domElement);
 const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1.5,1.5,1.8,-.3,.1,10);
 cam.position.set(0,0,3);cam.lookAt(0,0,0);
 const shield=createWindshield(),gl=renderer.getContext(),rows=[];
 let owner;
 function draw(label){
   renderer.render(scene,cam);
   rows.push({label,size:[shield.texture.image.width,shield.texture.image.height],error:gl.getError(),motor:shield.wiperOn,
     phase:shield.pose.phase,loss:gl.isContextLost(),textures:renderer.info.memory.textures});
 }
 for(const kind of ['commuter-old','limited','commuter-7100-restored','commuter-1000','commuter-9000']){
   if(owner){scene.remove(owner);owner.traverse(o=>{if(o.isMesh&&o.material.map!==shield.texture)o.geometry?.dispose();});}
   owner=new THREE.Group();buildCabShell(owner,kind,shield).setGlassEnabled(true);scene.add(owner);
   // Render the actual windscreen weather mesh, not unrelated lights/materials.
   const g=owner.getObjectByName('cab-windshield-weather');owner.traverse(o=>{if(o.isMesh&&o!==g)o.visible=false;});
   for(const scale of [.5,1,.75,.5]){
     shield.setScale(scale);shield.reset('clear');shield.update(.1,0,0,0,true);draw(kind+':clear:'+scale);
     shield.setWeather('rain');shield.update(.3,.7,0,15,true);draw(kind+':rain:'+scale);
     shield.setWeather('snow');shield.update(.3,0,.8,15,false);draw(kind+':offcam:'+scale);
     shield.update(.2,0,.8,15,true);draw(kind+':snow-return:'+scale);
     shield.setWeather('clear');shield.update(3,0,0,0,true);draw(kind+':park:'+scale);
   }
 }
 renderer.dispose();return rows;
};
`;
(async()=>{
 const out=env.QA_OUT||'output/windshield-resize';fs.mkdirSync(out,{recursive:true});
 const code=require('esbuild').buildSync({stdin:{contents,resolveDir:process.cwd()},bundle:true,platform:'browser',format:'iife',write:false,define:{'import.meta.env.DEV':'true'},loader:{'.css':'empty'}}).outputFiles[0].text;
 const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:393,height:850},deviceScaleFactor:1}),warnings=[];
   page.on('pageerror',e=>warnings.push({type:'pageerror',text:e.message}));
   page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push({type:m.type(),text:m.text()});});
   await page.addScriptTag({content:code});const rows=await page.evaluate(()=>window.inspectWindshieldResize());
   await page.waitForTimeout(300);
   fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({rows,warnings},null,2));
   assert.equal(rows.length,100);
   assert(rows.every(r=>r.textures===1&&!r.loss));
   for(const row of rows){
     const [,stage]=row.label.split(':');
     assert.equal(row.motor,!['clear','park'].includes(stage));
     if(stage==='park'||stage==='clear')assert.equal(row.phase,0);
   }
   const invalid=rows.filter(r=>r.error!==0);
   console.log(JSON.stringify({draws:rows.length,glErrors:invalid.length,warnings:warnings.length,textures:[rows[0].textures,rows.at(-1).textures]}));
   if(env.QA_EXPECT_RESIZE_BUG==='1'){
     assert(invalid.some(r=>r.error===1281));
     assert(warnings.some(r=>r.text.includes('Offset overflows texture dimensions')));
   }else{
     assert.deepEqual(invalid,[]);assert.deepEqual(warnings,[]);
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
