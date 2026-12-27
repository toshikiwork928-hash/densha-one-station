// Link the game's own reference fixture against the exact shipped Blender
// geometries. Sampling and train bounds in src/debug/clearance are unchanged.
// Run from the checkout being evaluated. Node 24 + the repo's dev dependencies.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const outfile=resolve('node_modules/.cache/namba-audit-'+process.pid+'.mjs');
const include=readFileSync(here+'/fixture.ts','utf8');
await build({entryPoints:['scripts/check-clearance.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},
 plugins:[{name:'actual-namba-build',setup(b){
  b.onLoad({filter:/check-clearance\.ts$/},({path})=>{
    const pieces=readFileSync(path,'utf8').split('const all = process.argv');
    if(pieces.length!==2)throw Error('clearance fixture boundary changed');
    let f=pieces[0];
    // A stale hook must fail here instead of silently dropping a layer.
    // Anchor the station landmarks to the normal path, after the early
    // return for --station-landmarks.
    function patch(search,body){
      if(f.split(search).length!==2)throw Error('ambiguous or missing clearance fixture hook '+search);
      f=f.replace(search,body);
    }
    patch('env: null!', 'env: {fog:{color:0}}');
    patch('style: {}, getContext:', 'style: {}, setAttribute() {}, getContext:');
    patch('  buildTerrain(ctx);', '  await install(ctx); buildTerrain(ctx);');
    patch('  const town = buildTown(ctx);', "  const before=ctx.scene.children.length;const town=buildTown(ctx);for(const o of ctx.scene.children.slice(before))o.traverse(m=>m.userData.qaPair='town');");
    patch('  buildSigns(ctx);', "  layer(ctx,'signs',()=>buildSigns(ctx));");
    patch('  buildSignals(ctx);', "  layer(ctx,'signals',()=>buildSignals(ctx));");
    patch('  buildCatenary(ctx);', "  layer(ctx,'wiring',()=>buildCatenary(ctx));");
    patch('\n  buildStationLandmarks(ctx);', "\n  layer(ctx,'landmarks',()=>buildStationLandmarks(ctx));");
    patch('  buildStations(ctx);', "  layer(ctx,'stations',()=>buildStations(ctx));");
    patch('  buildStructures(ctx);', "  layer(ctx,'piers',()=>buildStructures(ctx));");
    patch("    (await import('../src/world/namba-terminal')).buildNambaTerminal(nctx);",
          "    const terminal=await import('../src/world/namba-terminal');layer(ctx,'terminal',()=>terminal.buildNambaTerminal(nctx,ctx));");
    patch("    (await import('../src/world/koya-traffic')).buildKoyaPlatforms(nctx);",
          "    const koya=await import('../src/world/koya-traffic');layer(ctx,'koya',()=>koya.buildKoyaPlatforms(nctx));");
    patch("    (await import('../src/world/namba-landmarks')).buildNambaLandmarks(nctx);",
          "    const landmarks=await import('../src/world/namba-landmarks');layer(ctx,'crossing',()=>landmarks.buildNambaLandmarks(nctx));");
    patch('  placeScenery(ctx,', '  if(connected)installIshizuShore(ctx,low,shore);finishNorth(ctx);installSeating(ctx);forestPass(ctx,()=>finishForest(ctx));placeScenery(ctx,');
    return {contents:f+include.replaceAll('@offline',here+'/../north/offline')
      .replaceAll('@test',here+'/volumes').replaceAll('@pairs',here+'/pairing')
      .replaceAll('@tie-check',here+'/tie-test').replaceAll('@blade-check',here+'/blade-test')
      .replaceAll('@range-check',here+'/range-test').replaceAll('@root-check',here+'/root-test')
      .replaceAll('@shelter-check',here+'/shelter-test')
      .replaceAll('@end-check',here+'/end-test')
      .replaceAll('@yard-check',here+'/yard-test')
      .replaceAll('@sweep',here+'/sweep'),loader:'ts'};
  });
 }}]});
await import(outfile);
