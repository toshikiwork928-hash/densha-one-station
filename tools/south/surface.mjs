// Replay all previously flagged road probes, plus physical section-interpolated
// lanes. Keep the original checker verdict separate from these diagnostics.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/south-surfaces.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,format:'esm',platform:'node',bundle:true,external:['three'],logLevel:'error',plugins:[{
 name:'physical-lanes',setup(api){
  api.onLoad({filter:/(verify-road-scene|osm-town|road-profile)\.ts$/},({path})=>{
   let contents=readFileSync(path,'utf8');
   if(path.endsWith('verify-road-scene.ts'))contents=contents
    .replace('const route = structuredClone','globalThis.walkways=new RoadSurface();globalThis.approaches=[];globalThis.ribbons=new Map();globalThis.spans=[];const route = structuredClone')
    .replace('const [key, verts, color] = args;', 'const [key, verts, color] = args;if(color===0x818078)globalThis.walkways.add(verts);')
    .replace('reserved.push({ path:', 'if(points[0].radius)globalThis.spans.push(points);reserved.push({ path:')
    .replace('// Query the exact crossing mesh',`
      globalThis.report(id,road,clearance,track);
      return 0;
      // Query the exact crossing mesh`);
   else if(path.endsWith('road-profile.ts'))contents=contents.replace('  const turn =','  const pairs=[];globalThis.ribbons.set(path,pairs);const turn =').replace('    if (prev) {','    pairs.push([row[0],row.at(-1)]);if (prev) {');
   else contents=contents.replace('reserveRoad(ctx, road, envelope);','globalThis.approaches.push({road,w,sl,rises});reserveRoad(ctx, road, envelope);');
   return {contents,loader:'ts'};
  });
 }
}]});
const rows=readFileSync(process.env.ROAD_LOG,'utf8').split('\n').filter(x=>x.startsWith('{"id"')).map(x=>JSON.parse(x));
globalThis.report=(id,road,clearance,track)=>{
 const old=rows.find(x=>x.id===id),spans=globalThis.spans;
 const probes=[],bad=[];
 for(const [a,b] of spans){
  const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.85);
  for(let k=0;k<count;k++)for(const side of [-.5,0,.5]){
   const t=(k+.5)/count;
   const q={x:0,y:0,z:0};
   for(const p of [a,b]){
    const f=p===a?1-t:t;
    q.x+=f*(p.x+p.nx*p.radius*side);q.y+=f*(p.y+.06);q.z+=f*(p.z+p.nz*p.radius*side);
   }
   probes.push(q);
   if(road.at(q,.45)===undefined)bad.push(q);
  }
 }
 const nearest=(p)=>{
  let best=Infinity,part;
  for(const {road,w,sl,rises} of globalThis.approaches)for(let i=1;i<road.length;i++){
   const a=road[i-1],b=road[i];
   if(Math.abs(p.x-a.x)>25||Math.abs(p.z-a.z)>25)continue;
   const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
   const d=Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
   if(d<best&&rises[i]+rises[i-1]>.035){
    best=d;part={w,d,sl:sl.slice(i-1,i+1),a,b,dy:a.y+(b.y-a.y)*t-p.y};
   }
  }
  return part;
 };
 let streetProbes=0,walkway=0;const streetBad=[];
 // Same coordinates along the original road, but a quarter of its actual
 // paved width each side of the centre, allowing for tapers and crossfall.
 for(const {road:line} of globalThis.approaches){
   const rows=globalThis.ribbons.get(line);
   if(!rows||rows.length!==line.length)continue;
   const near=old.firstHoles.some(p=>line.some(q=>Math.abs(q.x-p.x)<22&&Math.abs(q.z-p.z)<22));
   if(!near)continue;
   for(let i=1;i<rows.length;i++){
    const a=line[i-1],b=line[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.85);
    for(let j=0;j<n;j++)for(const side of [.25,.5,.75]){
     const t=(j+.5)/n;
     const [x,y,z]=[0,1,2].map(k=>{
      const at=r=>r[0][k]*(1-side)+r[1][k]*side;
      return at(rows[i-1])*(1-t)+at(rows[i])*t;
     });
     streetProbes++;
     if(road.at({x,y,z},.45)===undefined){
       if(globalThis.walkways.at({x,y,z},.45)!==undefined)walkway++;
       else streetBad.push({x,y,z,surfaceY:road.at({x,y,z},100)??globalThis.walkways.at({x,y,z},100)??null,section:[rows[i-1],rows[i]]});
     }
    }
   }
 }
 const blocks=old.firstBlocks.map(({point:p})=>({p,geometry:clearance.find(p),near:nearest(p)}));
 const holes=old.firstHoles.map(p=>({p,y:road.at(p,.45)??null}));
 console.log(JSON.stringify({id,probes:probes.length,bad,blocks,holes,streetProbes,walkway,streetBad}));
};
await import(outfile);
