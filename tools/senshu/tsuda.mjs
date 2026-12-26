// Tsuda water visibility. Run with izumisano izumisano-up.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/senshu-tsuda-'+process.pid+'.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},
 plugins:[{name:'north-roads',setup(b){
  b.onLoad({filter:/verify-road-scene\.ts$/},({path})=>{
   const text=readFileSync(path,'utf8')
    .replace('await loadOsmFor(route);','await loadOsmFor(route);offline();await loadNorth(ctx,!!process.env.LITE);')
    .replace('const clearance = new RoadClearance()', 'let clearance = new RoadClearance()')
    .replace('    const T = getTerrain(ctx);',`
    buildTerrain(ctx);buildStructures(ctx);finishNorth(ctx);
    scene.updateMatrixWorld(true);
    clearance=new RoadClearance();
    const terrain=getTerrain(ctx);
    const surfaces=[];scene.traverse(o=>{if(o.isMesh)surfaces.push(o)});
    const frame=sectionFrame(izumisano,ctx.route);
    for(const l of [15,23,32]){
      const s=frame.mapS(1704),lat=frame.mapL(l);
      const a=track.at(s,lat,20),ray=new Raycaster(a,new Vector3(0,-1,0));
      const h=ray.intersectObjects(surfaces,false)[0];
      console.log(id,'s=1704',l,h.object.name,h.object.material.name,h.point.y.toFixed(3));
      assert.equal(h.object.material.name,'Senshu-Estuary');
      assert(Math.abs(h.point.y-terrain.dryY(s)-RIVER_WATER)<.01);
    }
    return 0;`);
   return {contents:text+`
    import {sectionFrame} from '../src/world/section-frame';
    import {izumisano} from '../src/route/routes/izumisano';
    import {RIVER_WATER} from '../src/world/river';
    import {Raycaster} from 'three';
    import {buildTerrain} from '../src/world/terrain';
    import {onPavement} from '../src/world/road-verge';
    import {offline} from '../tools/senshu/offline';
    import {buildStructures} from '../src/world/structures';
    import {loadNorth,finishNorth} from '../src/world/north/field';
   `,loader:'ts'};
  });
 }}]});
await import(outfile);
