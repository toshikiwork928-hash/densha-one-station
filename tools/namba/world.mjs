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
    let f=readFileSync(path,'utf8').split('const all = process.argv')[0];
    f=f.replace('env: null!', 'env: {fog:{color:0}}')
       .replace('style: {}, getContext:', 'style: {}, setAttribute() {}, getContext:')
       .replace('  buildTerrain(ctx);', '  await install(ctx); buildTerrain(ctx);')
       .replace('  const town = buildTown(ctx);', "  const before=ctx.scene.children.length;const town=buildTown(ctx);for(const o of ctx.scene.children.slice(before))o.traverse(m=>m.userData.qaPair='town');")
       .replace('  buildSigns(ctx);', "  layer(ctx,'signs',()=>buildSigns(ctx));")
       .replace('  buildSignals(ctx);', "  layer(ctx,'signals',()=>buildSignals(ctx));")
       .replace('  buildCatenary(ctx);', "  layer(ctx,'wiring',()=>buildCatenary(ctx));")
       .replace('  buildStationLandmarks(ctx);', "  layer(ctx,'landmarks',()=>buildStationLandmarks(ctx));")
       .replace('  buildStations(ctx);', "  layer(ctx,'stations',()=>buildStations(ctx));")
       .replace('  buildStructures(ctx);', "  layer(ctx,'piers',()=>buildStructures(ctx));")
       .replace("    (await import('../src/world/namba-terminal')).buildNambaTerminal(nctx);",
          "    const terminal=await import('../src/world/namba-terminal');layer(ctx,'terminal',()=>terminal.buildNambaTerminal(nctx,ctx));")
       .replace("    (await import('../src/world/koya-traffic')).buildKoyaPlatforms(nctx);",
          "    const koya=await import('../src/world/koya-traffic');layer(ctx,'koya',()=>koya.buildKoyaPlatforms(nctx));")
       .replace("    (await import('../src/world/namba-landmarks')).buildNambaLandmarks(nctx);",
          "    const landmarks=await import('../src/world/namba-landmarks');layer(ctx,'crossing',()=>landmarks.buildNambaLandmarks(nctx));")
       .replace('  placeScenery(ctx,', '  finishNorth(ctx);installSeating(ctx);finishForest(ctx);placeScenery(ctx,');
    return {contents:f+include.replaceAll('@offline',here+'/../north/offline')
      .replaceAll('@test',here+'/volumes').replaceAll('@pairs',here+'/pairing')
      .replaceAll('@tie-check',here+'/tie-test').replaceAll('@blade-check',here+'/blade-test')
      .replaceAll('@range-check',here+'/range-test').replaceAll('@sweep',here+'/sweep'),loader:'ts'};
  });
 }}]});
await import(outfile);
