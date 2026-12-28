// Run from either checkout. Compare *all* coordinates behind a non-zero
// verify:road-scene --strict result. Do not trim to its first three holes.
// --ground-1a additionally installs the three surveyed courts before buildTown.
// The buildings themselves are covered by sites.mjs and ground/check.mjs.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const selected=process.argv.includes('--ground-1a');
const source=resolve('scripts/verify-road-scene.ts');
const outfile=resolve('node_modules/.cache/ground-road-locations.mjs');
const extra=`
import {readFileSync} from 'node:fs';
import {loadGroundStations,installGroundStations} from '../src/world/field/ground-stations';
const originalFetch=globalThis.fetch;
Object.assign(globalThis,{self:globalThis,createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url)=>{
    if(String(url).startsWith('blob:'))return originalFetch(url);
    const file=String(url).split('/').at(-1);
    if(!/^station-(senshu|kyoshi)[.]glb[.]gz$/.test(file))throw Error(file);
    return new Response(readFileSync('src/world/field/'+file));
  }});
`;
const target=`
  const centers=route.stations.filter(s=>['忠岡','和泉大宮','孝子'].includes(s.name))
    .map(s=>track.at((s.platform.from+s.platform.to)/2,2,0));
  assert(centers.length>0);
  const nearest=p=>Math.min(...centers.map(c=>Math.hypot(c.x-p.x,c.z-p.z)));
`;
const mount=`
  ctx.renderer={capabilities:{getMaxAnisotropy:()=>1}};
  await loadGroundStations(ctx,false);
  installGroundStations(ctx);
  assert.equal(scene.children.filter(o=>/^StationPilot_/.test(o.name)).length,centers.length);
`;
const contents=readFileSync(source,'utf8')
  .replace('  await loadOsmFor(route);', '  await loadOsmFor(route);'+target+(selected?mount:''))
  .replace('firstHoles: holes.slice(0, 3), firstBlocks: blocks.slice(0, 5)',
    'allHoles: holes, allBlocks: blocks, nearestM:Math.min(...holes.map(nearest),...blocks.map(b=>nearest(b.point)))');
if(!contents.includes('allHoles:')||!contents.includes('const centers='))throw Error('road test has changed');
if(!process.argv.slice(2).some(key=>!key.startsWith('--')))
  process.argv.push('kishiwada','kishiwada-up','misaki-wakayamako','misaki-wakayamako-up');
await build({stdin:{contents:(selected?extra:'')+contents,loader:'ts',resolveDir:resolve('scripts')},
  bundle:true,format:'esm',platform:'node',external:['three'],outfile,loader:{'.css':'empty'}});
await import(pathToFileURL(outfile).href);
