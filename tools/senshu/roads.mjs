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
    const terrain=getTerrain(ctx);
    let count=0,gardens=0,verges=0;
    for(const mesh of scene.children.filter(m=>m.name==='Shell_SenshuBank')){
      const pos=mesh.geometry.attributes.position, mid=mesh.userData.chainage;
      let toe=0,cap=0,buried=0,road=0,minL=Infinity;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
        let s=mid;
        for(let j=0;j<6;j++){
          const t=track.trackAt(s);
          s+=(x-t.x)*t.rz-(z-t.z)*t.rx;
        }
        const t=track.trackAt(s),l=(x-t.x)*t.rx+(z-t.z)*t.rz;
        minL=Math.min(minL,Math.abs(l-2));
        const h=y-terrain.dryY(s);
        if(h< -4.5)toe++;
        if(Math.abs(h-.076)<.002)cap++;
        if(Math.abs(h+.63)<.002&&y<=terrain.terrainY(s,l)+.04)buried++;
        if(h>-.01&&onPavement(ctx,{x,z},.05))road++;
      }
      console.log('bank',id,{mid,toe,cap,buried,road,minL});
      assert(toe&&cap&&buried&&minL>=7.95&&!road);
    }
    scene.traverse(o=>{
      if(!o.isInstancedMesh||!/^North_Shell_(Garden|Border|Flat|Court|Tower|Estate|Office|High|Arcade)$/.test(o.name))return;
      if(o.name==='North_Shell_Garden')gardens+=o.count;
      if(o.name==='North_Shell_Border')verges+=o.count;
      o.geometry.computeBoundingBox();
      const {min,max}=o.geometry.boundingBox;
      const m=new Matrix4();
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);
        clearance.addSolid(m.premultiply(o.matrixWorld),[...min.toArray(),...max.toArray()],o.name);
        count++;
      }
    });
    assert(count>0); console.log('shells',id,{count,gardens,verges});
    const T=getTerrain(ctx);`)
    .replace('return holes.length + blocks.length;', 'assert.equal(blocks.length,0);return blocks.length;');
   return {contents:text+`
    import {onPavement} from '../src/world/road-verge';
    import {offline} from '../tools/senshu/offline';
    import {buildStructures} from '../src/world/structures';
    import {loadNorth,finishNorth} from '../src/world/north/field';
   `,loader:'ts'};
  });
 }}]});
await import(outfile);
