// Probe only the new ground and residential / commercial shells with the project's road sampler.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/north-roads-'+process.pid+'.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},
 plugins:[{name:'north-roads',setup(b){
  b.onLoad({filter:/verify-road-scene\.ts$/},({path})=>{
   const text=readFileSync(path,'utf8')
    .replace('await loadOsmFor(route);','await loadOsmFor(route);offline();await loadNorth(ctx,!!process.env.LITE);')
    .replace('const clearance = new RoadClearance()', 'let clearance = new RoadClearance()')
    .replace('    const T = getTerrain(ctx);',`
    buildStructures(ctx);finishNorth(ctx);
    scene.updateMatrixWorld(true);
    clearance=new RoadClearance();
    let count=0;
    scene.traverse(o=>{
      if(!o.isInstancedMesh||!/^North_Shell_(Plinth|Yard|Hip|Tile|Flat|Court|Tower|Estate|Office|High|Arcade)$/.test(o.name))return;
      o.geometry.computeBoundingBox();
      const {min,max}=o.geometry.boundingBox;
      const m=new Matrix4();
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);
        clearance.addSolid(m.premultiply(o.matrixWorld),[...min.toArray(),...max.toArray()],o.name);
        count++;
      }
    });
    assert(count>0); console.log('shells',id,count);
    const T=getTerrain(ctx);`)
    .replace('return holes.length + blocks.length;', 'assert.equal(blocks.length,0);return blocks.length;');
   return {contents:text+`
    import {offline} from '../tools/north/offline';
    import {buildStructures} from '../src/world/structures';
    import {loadNorth,finishNorth} from '../src/world/north/field';
   `,loader:'ts'};
  });
 }}]});
await import(outfile);
