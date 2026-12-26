// Sweep the interior of the running car on the selected track, including turnouts.
// CPU-only scene in the repository's clearance harness. Never patch the game on disk.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const src=readFileSync('scripts/check-clearance.ts','utf8').split('const all = process.argv')[0]
const outfile=resolve('node_modules/.cache/qa-sweep-'+process.pid+'.mjs')
await build({stdin:{loader:'ts',resolveDir:resolve('scripts'),contents:
 src.replace('env: null!', 'env:{fog:new THREE.Fog(0xffffff,1,1000)}')
    .replace('  buildTerrain(ctx);','  offline();await loadNorth(ctx,lite);await loadSouth(ctx,lite);await loadSeating(ctx,lite);buildTerrain(ctx);')
    .replace(/^  releaseOsmData\(\);/m,'  finishNorth(ctx);installSeating(ctx);releaseOsmData();')+
 `
import {ROUTES} from '../src/route';
import {loadSeating,installSeating} from '../src/world/field/seating';
import {loadNorth,finishNorth} from '../src/world/north/field';
import {loadSouth} from '../src/world/field/south';
${readFileSync('tools/senshu/offline.ts','utf8').replace('north-city|','south|south-edge|kyoshi|north-city|').replace('export function offline','function offline')}
import {probe} from '../tools/run13/sweep';
const index=Number(process.argv[2]),lite=index<2;
const id='izumisano-wakayamako'+(index%2?'-up':'');
const ctx=context(ROUTES[id]);
ctx.route.timeOfDay=['noon','night','evening','night'][index];
ctx.service=applyService(ctx.route,lite?'local':'southern');
ctx.track=buildTrack(ctx.route);
await build(ctx);probe(ctx,index);
`},outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'}})
await import(outfile)
