// Exercise the same town, viaduct, streets, crossings and northern deck as the
// existing clearance scene. Keep the headless loader confined to local GLBs.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const ground=process.argv.includes('--ground-1a');
const outfile=resolve(ground?'node_modules/.cache/ground-sites.mjs':'node_modules/.cache/station-sites.mjs');
await build({entryPoints:['scripts/check-clearance.ts'],outfile,bundle:true,external:['three'],format:'esm',
  platform:'node',define:{'import.meta.env.DEV':'false'},loader:{'.css':'empty'},plugins:[{name:'station-scene',setup(b){
    b.onLoad({filter:/check-clearance\.ts$/},({path})=>{
      const base=readFileSync(path,'utf8').split('const all = process.argv')[0];
      const text=base.replace('env: null!', 'env: {fog:{color:0},hemi:{color:0}}')
        .replace('renderer: null!', 'renderer: {shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}}')
        .replace('  buildTerrain(ctx);', `
          await Promise.all([loadNorth(ctx,low),loadEntries(ctx,low),loadSeating(ctx,low)${ground?',loadSouth(ctx,low)':''}]);
          buildTerrain(ctx);`)
        .replace('  placeScenery(ctx,', '  finishNorth(ctx);installSeating(ctx);'+
          (ground?'windowsInTown(ctx);':'')+'sites(ctx);return; placeScenery(ctx,');
      if(!text.includes('sites(ctx);')||!text.includes('loadEntries(ctx,low)'))throw Error('clearance scene changed');
      return {loader:'ts',contents:text+`
        import {readFileSync} from 'node:fs';
        import {sites} from '../tools/stations/${ground?'ground/':''}sites';
        import {loadSouth} from '../src/world/field/south';
        import {buildPilotWindows} from '../src/world/scenery-pilot-static-windows';
        function windowsInTown(ctx) {
          const w=new THREE.Group();w.name='TownWindows';ctx.scene.add(w);buildPilotWindows(ctx,w);
        }
        import {loadEntries} from '../src/world/field/station-entries';
        import {loadSeating,installSeating} from '../src/world/field/seating';
        import {loadNorth,finishNorth} from '../src/world/north/field';
        import {ROUTES as routes} from '../src/route';
        const low=process.env.LITE==='1',request=globalThis.fetch;
        Object.assign(globalThis,{self:globalThis,location:{search:''},matchMedia:()=>({matches:false}),
          createImageBitmap:async()=>({width:1,height:1}),
          fetch:(url)=>{
            if(String(url).startsWith('blob:'))return request(url);
            const file=String(url).split('/').at(-1);
            if(!/^[a-z0-9-]+[.]glb[.]gz$/.test(file))throw Error(file);
            return new Response(readFileSync('src/world/field/'+file));
          }});
        const ids=process.argv.slice(2).filter(s=>s!=='--ground-1a');
        if(${ground} && !ids.length)ids.push('kishiwada','kishiwada-up','misaki-wakayamako','misaki-wakayamako-up');
        for(const id of ids.length?ids:['namba','namba-up','izumisano','izumisano-up'])
          await build(context(routes[id]));
      `};
    });
  }}]});
await import(pathToFileURL(outfile).href);
