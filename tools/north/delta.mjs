// Compare world-space triangle multisets before applying the stock .4 m test.
// Run from the candidate checkout, with the baseline checkout as argv[2].
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('node_modules/.cache');
assert(process.argv[2] && process.argv.some(s=>s.startsWith('--route=')));
const counts = new Map(), coords = new Float64Array(9), raw = Buffer.from(coords.buffer);
for (const tag of ['before','after']) {
  const dir = tag==='before' ? resolve(process.argv[2]) : process.cwd();
  const outfile = resolve(root,'north-delta-'+process.pid+'-'+tag+'.mjs');
  let matched=0, tested=0;
  globalThis.northDifference = (a,b,c) => {
    a.toArray(coords,0); b.toArray(coords,3); c.toArray(coords,6);
    const key=raw.toString('base64'), n=counts.get(key) ?? 0;
    if (tag==='before') { counts.set(key,n+1); matched++; return false; }
    if (n) { counts.set(key,n-1); matched++; return false; }
    tested++;
    return true;
  };
  await build({entryPoints:[resolve(dir,'scripts/check-clearance.ts')],outfile,bundle:true,external:['three'],
    format:'esm',platform:'node',loader:{'.css':'empty'},plugins:[{name:'north',setup(b){
      b.onLoad({filter:/\/(check-clearance|clearance)\.ts$/},({path})=>{
        if (!path.endsWith('/src/debug/clearance.ts') && !path.endsWith('/scripts/check-clearance.ts')) return;
        let source=readFileSync(path,'utf8');
        if(tag==='after' && path.endsWith('/scripts/check-clearance.ts') && process.env.NORTH_ASSETS){
          source="import {audit} from '../tools/north/block-audit';import {loadSeating,installSeating} from '../src/world/field/seating';import {offline} from '../tools/north/offline';import {loadNorth,finishNorth} from '../src/world/north/field';\n"+
            source.replace('  buildTerrain(ctx);', '  offline(); await loadSeating(ctx,process.env.NORTH_ASSETS==="lite"); await loadNorth(ctx,process.env.NORTH_ASSETS==="lite"); buildTerrain(ctx);')
              .replace('  placeScenery(ctx,','  finishNorth(ctx);installSeating(ctx);audit(ctx); if(!ctx.scene.getObjectByName("North_Shell_Bridge")) throw Error("missing GLB"); placeScenery(ctx,');
        }
        if(!source.includes('createElementNS:')) source=source.replace('createElement: () => canvas()', 'createElementNS: () => sink, createElement: () => canvas()');
        const contents=source
          .replace('env: null!', 'env: {fog:{color:0}}')
          .replace('tris++; split(', 'if (!globalThis.northDifference(a,b,c)) return; tris++; split(')
          .replace('if ((o as THREE.BatchedMesh).isBatchedMesh) {', 'if ((o as THREE.BatchedMesh).isBatchedMesh) { return;');
        assert.notEqual(contents,source);
        return {contents,loader:'ts'};
      });
    }}]});
  console.log(tag,dir===process.cwd()?'candidate':'baseline');
  await import(outfile);
  console.log({matched,tested});
  assert(matched>3000000 && (tag==='before'||tested>30000));
}
