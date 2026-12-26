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
   if(path.endsWith('verify-road-scene.ts'))contents="import {buildAirportTerminal} from '../src/world/airport-terminal';\n"+contents.replace('const route = structuredClone','globalThis.columns=[];globalThis.decks=[];const route = structuredClone').replace('// Query the exact crossing mesh',`
    if(route.airportBridge){ctx.state={train:{s:0}};buildAirportTerminal(ctx);}
    globalThis.checkDecks(id,track);
    return 0;
    // Query the exact crossing mesh`);
   else if(path.endsWith('viaducts.ts'))contents=contents.replace('occupancy.add(column);','globalThis.columns.push({...column,rw:1.2,rl:1.2,s,l,cap:rx,ground:T.terrainY(s,l),type:"osm"});occupancy.add(column);').replace('(pilot ? sweepTadaoka','globalThis.decks.push([a,b,"osm"]);(pilot ? sweepTadaoka');
   else contents=contents.replace('supports.span(foot, top,', 'globalThis.columns.push({x:a.x,z:a.z,s:a.s,l:a.l,nx:1,nz:0,rw:1.2,rl:1.4,bottom:foot.y,top:top.y,ground:terrain.terrainY(a.s,a.l),type:"approach"}); supports.span(foot, top,').replace('parts.span(foot,top,','globalThis.columns.push({x:top.x,z:top.z,s:start,l,nx:1,nz:0,rw:1.8,rl:2.3,bottom:foot.y,top:top.y,ground:-.59,type:central?"rail":"link",gap:(central?-2.225:7.7)+track.trackAt(start).y-top.y}); parts.span(foot,top,').replace('attachAirportMaterialTrial(ctx);','{}').replace('buildAirportAircraft(base, ctx);','').replace('sweepDeck(pavement,','const f=ctx.route.airportBridge.islandAtStart?sectionFrame(airport,ctx.route):null;const pt=q=>f?{...q,s:f.mapS(q.s),l:f.mapL(q.l)}:q;globalThis.decks.push([pt(a),pt(b),"approach"]);sweepDeck(pavement,').replace('parts.span(base,p,','globalThis.columns.push({x:p.x,z:p.z,s:start,l:2+side*3,nx:1,nz:0,rw:1.2,rl:1.6,bottom:base.y,top:p.y,ground:-.59,type:"rail-end"});parts.span(base,p,').replace('along(0,9.3',`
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
 // Test the projected column footprint against all unrelated decks. Sample
 // both edges and centre. Signed heights are compared in the same world frame.
 const contacts=[],columns=globalThis.columns;
 for(const p of columns){
  for(const [a,b,type] of spans){
   const dx=b.x-a.x,dz=b.z-a.z,r=Math.max(a.radius,b.radius)+p.rw+p.rl;
   if(Math.abs(a.x-p.x)>Math.abs(dx)+r||Math.abs(a.z-p.z)>Math.abs(dz)+r)continue;
   const len=Math.hypot(dx,dz);
   if(len<.01)continue;
   let intrusion=0;
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const x=p.x-a.x+(p.nx*i*p.rw-p.nz*j*p.rl)/2,z=p.z-a.z+(p.nz*i*p.rw+p.nx*j*p.rl)/2;
    const u=(x*dx+z*dz)/(len*len);
    if(u<0||u>1||Math.abs(x*dz-z*dx)>mix(a.radius,b.radius,u)*len)continue;
    const y=mix(a.y,b.y,u),base=y-(type==='link'?1.2:1.8);
    if(type===p.type&&Math.abs(y-p.top-(type==='link'?2.2:1.8))<.4)continue;
    intrusion=Math.max(intrusion,Math.min(y+.06,p.top)-Math.max(base,p.bottom));
   }
   if(intrusion>.06)contacts.push({type,column:p.type,s:fix(p.s),l:fix(p.l),deck:fix(a.s),intrusion:fix(intrusion)});
  }
 }
 console.log(JSON.stringify({id,spans:process.env.ISLAND_SECTIONS&&id.startsWith('airport')?
   spans.filter(([q])=>Math.abs((id.endsWith('-up')?9510-q.s:q.s)-8399)<170):undefined,count:spans.length,rail,cross,columns,contacts}));
}
await import(outfile);
