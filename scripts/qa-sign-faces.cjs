// Compare actual driver boards to the original double-sided print in WebGL.
// Optional browser dependencies and QA_TOOLS are shared with qa-touch.cjs.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const env = process.env,
  output = env.QA_OUT || 'output/sign-faces';
const dep = (id) => require(require.resolve(id, { paths: [path.resolve(env.QA_TOOLS || '.')] }));
const { chromium } = dep('playwright-core'),
  pkg = dep('@sparticuz/chromium'),
  bin = pkg.default || pkg;
const contents = `
import * as THREE from 'three';
import { buildSigns } from './src/world/signs';
import { limitTex, textBoard } from './src/world/canvas-tex';
import { ROUTES } from './src/route';
import { buildTrack } from './src/route/track';
import { EventBus } from './src/core/events';
window.inspectBoards=()=>{
 const route=structuredClone(ROUTES.sakuragaoka),scene=new THREE.Scene(),events=new EventBus();
 route.services=undefined; route.signs=[
   {kind:'stopMarker',s:200,cars:4},{kind:'distance',s:400,meters:200},{kind:'limit',s:600,kmh:45},
   {kind:'limitEnd',s:800},{kind:'limitNotice',s:1000,kmh:70}
 ];
 const ctx={route,scene,events,track:buildTrack(route)};
 buildSigns(ctx);scene.updateMatrixWorld(true);
 const boards=scene.children.filter(g=>g.children[0]?.geometry?.isPlaneGeometry || g.children[0]?.geometry?.type==='PlaneGeometry');
 const size=256,renderer=new THREE.WebGLRenderer({alpha:true,preserveDrawingBuffer:true});
 renderer.setClearColor(0,0);renderer.setSize(size,size);
 const gl=renderer.getContext();
 const output=[];
 for(const group of boards){
  const board=group.children[0],{width,height}=board.geometry.parameters;
  const origin=board.getWorldPosition(new THREE.Vector3()),axis=board.getWorldDirection(new THREE.Vector3());
  const f=Math.max(width,height)*.56;
  const cam=new THREE.OrthographicCamera(-f,f,f,-f,.1,8);
  const fixed=board.material,tex=fixed.map;
  const kind=route.signs.find(x=>Math.abs(ctx.track.at(x.s,0,0).distanceTo(group.position))<20).kind;
  const legacy=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,transparent:true});
  function draw(material,sign){
    board.material=material;
    cam.position.copy(origin).addScaledVector(axis,sign*3);cam.lookAt(origin);
    renderer.render(scene,cam);
    const px=new Uint8Array(size*size*4);
    gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,px);
    return {px,png:renderer.domElement.toDataURL('image/png'),calls:renderer.info.render.calls};
  }
  function changes(a,b,onlyAlpha=false){
    let n=0;
    for(let i=onlyAlpha?3:0;i<a.px.length;i+=onlyAlpha?4:1) if(a.px[i]!==b.px[i])n++;
    return n;
  }
  const original=draw(legacy,1),oldBack=draw(legacy,-1);
  const front=draw(fixed,1),back=draw(fixed,-1);
  const alternate=kind==='limit'?limitTex(90):textBoard([{t:'TEST'}],'#f56500','#000',tex.image.width,tex.image.height);
  fixed.map=alternate;
  const otherFront=draw(fixed,1),otherBack=draw(fixed,-1);
  fixed.map=tex;
  output.push({kind,frontDelta:changes(original,front),rearDelta:changes(oldBack,back),rearMaskDelta:changes(oldBack,back,true),
    alteredTextFrontDelta:changes(front,otherFront),alteredTextRearDelta:changes(back,otherBack),
    originalCalls:original.calls,frontCalls:front.calls,backCalls:back.calls,
    images:{front:front.png,oldBack:oldBack.png,back:back.png}});
 }
 return output;
};
`;
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const code = require('esbuild').buildSync({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    platform: 'browser',
    format: 'iife',
    write: false,
    define: { 'import.meta.env.DEV': 'true' },
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: await bin.executablePath(),
    headless: true,
    args: [...bin.args, '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addScriptTag({ content: code });
    const rows = await page.evaluate(() => window.inspectBoards());
    for (const row of rows) {
      for (const [suffix, url] of Object.entries(row.images))
        fs.writeFileSync(
          path.join(output, row.kind + '-' + suffix + '.png'),
          Buffer.from(url.split(',')[1], 'base64'),
        );
      delete row.images;
      console.log(JSON.stringify(row));
    }
    fs.writeFileSync(path.join(output, 'comparison.json'), JSON.stringify({ rows, errors }, null, 2));
    assert.deepEqual(errors, []);
    assert.equal(new Set(rows.map((r) => r.kind)).size, 5);
    for (const row of rows) {
      assert.equal(row.frontDelta, 0, row.kind + ' front');
      assert.equal(row.rearMaskDelta, 0, row.kind + ' silhouette');
      assert(row.rearDelta > 100 && row.alteredTextFrontDelta > 100, row.kind + ' visible');
      assert.equal(row.alteredTextRearDelta, 0, row.kind + ' print leaked onto back');
      assert(
        row.frontCalls <= row.originalCalls && row.backCalls <= row.originalCalls,
        row.kind + ' draw calls',
      );
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
