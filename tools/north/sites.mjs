// Build the existing clearance scene with the distributed, gzip-compressed kits.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
const outfile=process.cwd()+'/node_modules/.cache/north-lots-'+process.pid+'.mjs';
await build({entryPoints:['scripts/check-clearance.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},plugins:[{name:'site',setup(b){
 b.onLoad({filter:/namba-terminal\.ts$/},({path})=>({loader:'ts',contents:
   "import {support} from '../../tools/north/district-audit';"+readFileSync(path,'utf8')
   .replace('b.add(key, P.box, M(v.x, v.y, v.z, -phiAt(s), w, h, d), col);',
            'const matrix=M(v.x,v.y,v.z,-phiAt(s),w,h,d);support(matrix,col);b.add(key,P.box,matrix,col);')}));
 b.onLoad({filter:/check-clearance\.ts$/},({path})=>{
 let text=readFileSync(path,'utf8').split('const all = process.argv')[0];
 text=text.replace('env: null!', 'env: {fog:{color:0}}').replace('  buildTerrain(ctx);', '  offline();await loadNorth(ctx,!!process.env.LITE);await loadSeating(ctx,!!process.env.LITE);buildTerrain(ctx);')
   .replace('  placeScenery(ctx,','  finishNorth(ctx);installSeating(ctx);audit(ctx);districtAudit(ctx.scene);return; placeScenery(ctx,');
 return {contents:text+`
 import {districtAudit} from '../tools/north/district-audit';
 import {audit} from '../tools/north/block-audit';
 import {offline} from '../tools/north/offline';
 import {loadSeating,installSeating} from '../src/world/field/seating';
 import {loadNorth,finishNorth} from '../src/world/north/field';
 import {ROUTES as routes} from '../src/route';
 await build(context(routes[process.argv[2]??'namba']));
 `,loader:'ts'};
 });
 if(process.env.DIAG)b.onLoad({filter:/osm-town\.ts$/},({path})=>({contents:readFileSync(path,'utf8')
 .replace('    const existing=priorBuildingModel',`    if(s>890&&s<1010&&lat<0&&lat>-140)console.log('LOT',s,lat,w,d,lv,type,midriseOrigin(row),neighbours(row),g,y-T.terrainY(s,lat));
    const existing=priorBuildingModel`)
 .replace("        if(existing==='house')K.house",`        if(s>890&&s<1010&&lat<0&&lat>-140)console.log('FIT',s,lat);if(existing==='house')K.house`),loader:'ts'}));
}}]});
await import(outfile);
