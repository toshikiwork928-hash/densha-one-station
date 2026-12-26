// Intersect the actual generated highway and airport approach centrelines in
// world XZ. Only instrument the QA bundle, never ship probes to the browser.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/south-decks.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,format:'esm',platform:'node',bundle:true,external:['three'],logLevel:'error',plugins:[{
 name:'sections',setup(api){
  api.onLoad({filter:/(verify-road-scene|viaducts|airport-terminal)\.ts$/},({path})=>{
   let contents=readFileSync(path,'utf8');
   if(path.endsWith('verify-road-scene.ts'))contents="import {buildAirportTerminal} from '../src/world/airport-terminal';\n"+contents.replace('const route = structuredClone','globalThis.decks=[];const route = structuredClone').replace('// Query the exact crossing mesh',`
    if(route.airportBridge){ctx.state={train:{s:0}};buildAirportTerminal(ctx);}
    globalThis.checkDecks(id,track);
    return 0;
    // Query the exact crossing mesh`);
   else if(path.endsWith('viaducts.ts'))contents=contents.replace('(pilot ? sweepTadaoka','globalThis.decks.push([a,b,"osm"]);(pilot ? sweepTadaoka');
   else contents=contents.replace('attachAirportMaterialTrial(ctx);','{}').replace('buildAirportAircraft(base, ctx);','').replace('sweepDeck(pavement,','const f=ctx.route.airportBridge.islandAtStart?sectionFrame(airport,ctx.route):null;const pt=q=>f?{...q,s:f.mapS(q.s),l:f.mapL(q.l)}:q;globalThis.decks.push([pt(a),pt(b),"approach"]);sweepDeck(pavement,').replace('along(0,9.3',`
     const f=ctx.route.airportBridge.islandAtStart?sectionFrame(airport,ctx.route):null;
     const roadSection=q=>({...road(q,0,9.90),s:f?f.mapS(q):q,l:f?f.mapL(roadAt(q,side)):roadAt(q,side),radius:7.36});
     globalThis.decks.push([roadSection(s),roadSection(t),"link"]);
     along(0,9.3`);
   return {contents,loader:'ts'};
  });
 }}]});
globalThis.checkDecks=(id,track)=>{
 const spans=globalThis.decks,rail=[],cross=[];
 const mix=(a,b,f)=>a+(b-a)*f;
 const fix=x=>+x.toFixed(2);
 for(const [i,[a,b,type]] of spans.entries()){
  for(const l of [0,4]){
   if((a.l-l)*(b.l-l)>0||a.l===b.l)continue;
   const t=(l-a.l)/(b.l-a.l),s=mix(a.s,b.s,t);
   const gap=mix(a.y,b.y,t)-track.trackAt(s).y;
   rail.push({type,s:fix(s),l,gap:fix(gap)});
  }
  const x=b.x-a.x,z=b.z-a.z;
  for(let j=0;j<i;j++){
   const [c,d,other]=spans[j],u=d.x-c.x,v=d.z-c.z,det=x*v-z*u;
   if(Math.abs(det)<.12*Math.hypot(x,z)*Math.hypot(u,v))continue;
   const f=((c.x-a.x)*v-(c.z-a.z)*u)/det,g=((c.x-a.x)*z-(c.z-a.z)*x)/det;
   if(!(f>0&&f<1&&g>0&&g<1))continue;
   cross.push({type,other,s:fix(mix(a.s,b.s,f)),l:fix(mix(a.l,b.l,f)),gap:fix(Math.abs(mix(a.y,b.y,f)-mix(c.y,d.y,g)))});
  }
 }
 console.log(JSON.stringify({id,count:spans.length,rail,cross}));
}
await import(outfile);
