// Run the existing vegetation fixture up to the actual distribution of lots.
// Only capture inputs and instantiated meshes. Do not alter selection or RNG.
import { fileURLToPath } from 'node:url';
import { lots } from './plan.mjs';
import { footprints } from './footprints.mjs';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const [source,target,quality='pc',...ids]=process.argv.slice(2);
assert(source&&target&&['pc','low'].includes(quality));
const project=resolve(source),dir=resolve(target),path=resolve('node_modules/.cache/osaka-census-'+process.pid+'.mjs');
mkdirSync(dir,{recursive:true});
mkdirSync(resolve('node_modules/.cache'),{recursive:true});
const patches=[];
const surfaces=process.env.OSAKA_FOOTPRINTS==='1';
if(surfaces)globalThis.patchGround=(name,p)=>{
  if(p.length)patches.push([name,Float32Array.from(p)]);
};
const hook=(file)=>{
  let code=readFileSync(file,'utf8');
  const after=(a,b)=>{
    assert.equal(code.split(a).length,2,'fixture changed '+a);
    code=code.replace(a,()=>a+'\n'+b+'\n');
  };
  if(file.endsWith('osm-town.ts')){
    if(surfaces)after('upFacing(out, true);','globalThis.patchGround(type,out);');
    code="import { southRange as rangeForAudit } from "+JSON.stringify(fileURLToPath(new URL('../../src/world/north/osaka-south-range.ts',import.meta.url)))+";\n"+code;
    after('const mappedStart = trees.length;',`
      globalThis.snapshot({ctx,shichido,buildings,filler,osmB,source:data.buildings,lanes,
        midriseOrigin,rangeForAudit,northNeighbours,frontage,physicalStreetIndex,parcelLanes,polys,placeable,span,gap,waterFootprint,NOFILL,
        underNear,nearLine,blocked,inReserved,roadBlocksFootprint,forecourt,viaducts,
        ground,T,inArea,nearRiver,inSea});
    `);
  }else if(file.endsWith('road-profile.ts')){
    if(surfaces)after("if (paint.length) batch.addTris('road', paint, EDGE);",`
      globalThis.patchGround('pavement',surface);
      globalThis.patchGround('drains',drains);
      globalThis.patchGround('paint',paint);
    `);
  }else if(file.endsWith('scenery-pilot-static-poles.ts')){
    after('poles.push(pole);','globalThis.lamps.push([pole.s,pole.lat,pole.p.y,pole.prev?.s,pole.prev?.lat]);');
  }else{
    after('finishKoya(c,[]);finishNorth(c);',`
      globalThis.capture(c,town);
      releaseOsmData();
      globalThis.gc?.();
      return;
    `);
  }
  return {contents:code,loader:'ts'};
};
globalThis.lamps=[];
let entry;
globalThis.snapshot=p=>{entry=p};
globalThis.capture=(c,town)=>{
  const {shichido:f,buildings,filler,osmB,source,midriseOrigin,gap,ground,T}=entry;
  const near=s=>(s-f.mapS(2970))*(s-f.mapS(8660))<=0;
  const pair=(s,l)=>{
    let a=2800,b=8800;
    for(let i=0;i<29;i++){
      const m=(a+b)/2;
      if((f.mapS(m)<s)!==f.rev)a=m;else b=m;
    }
    return [+a.toFixed(3),+f.mapL(l).toFixed(3)];
  };
  const list=rows=>rows.filter(([s,l])=>near(s)&&Math.abs(l)<195).map(row=>{
    const [s,l,w,d,angle,level,type]=row;
    const k=midriseOrigin(row);
    return [...(k?k.slice(1):pair(s,l)),w,d,angle,level,type,+gap(s,l).toFixed(2),k?1:0,+(ground(s)+T.reliefY(s,l)).toFixed(3)];
  });
  const models={},objects=[];
  const {scene,route}=c;
  scene.updateMatrixWorld();
  scene.traverse(o=>{
    if(!o.isInstancedMesh||!o.name.match(/^(North_Shell|osaka-)/))return;
    const name=o.name;
    models[name]=(models[name]??0)+o.count;
    if(!name.includes('_OS_')&&!name.startsWith('osaka-'))return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    for(let i=0;i<o.count;i++){
      const m=o.matrixWorld.clone();
      o.getMatrixAt(i,m);
      objects.push({name,bounds:o.geometry.boundingBox,matrix:m.premultiply(o.matrixWorld).toArray()});
    }
  });
  const replaces=entry.rangeForAudit(f,(s,l)=>entry.inArea(s,l,entry.NOFILL));
  const data={
    id:route.id,rev:f.rev,source:list(source),osm:list(osmB),existing:list(buildings),filler:list(filler),
    replaced:buildings.filter(replaces).map(([s,l,w,d,a,floors,type])=>[...pair(s,l),w,d,a,floors,type]),
    poles:lamps.filter(([s])=>near(s)).map(([s,l,y,x,u])=>[...pair(s,l),y,...(x?pair(x,u):[])]),
    trees:town.trees.filter(t=>near(t.s)&&Math.abs(t.lat)<150).map(t=>[...pair(t.s,t.lat),t.small??false]),
    models,objects,
  };
  if(surfaces){
    data.footprints=footprints(objects,patches);
    patches.length=0;
    console.log('footprints',route.id,JSON.stringify(data.footprints));
  }
  if(process.env.OSAKA_ROADS){
    // Clip segments, not isolated vertices. A straight street may have
    // both ends outside the drawing while crossing the entire viewport.
    const a=f.mapS(2930),b=f.mapS(8780);
    data.lanes=[];
    for(const {pc,w} of entry.lanes){
      let piece=[];
      const finish=()=>{
        if(piece.length>=2)data.lanes.push({w,points:piece});
        piece=[];
      };
      for(let i=2;i<pc.length;i+=2){
        const s=pc[i-2],l=pc[i-1],ds=pc[i]-s,dl=pc[i+1]-l;
        let lo=0,hi=1;
        const clip=(v,d,from,to)=>{
          if(!d){if(v<from||v>to)hi=-1;return}
          const u=(from-v)/d,t=(to-v)/d;
          lo=Math.max(lo,Math.min(u,t));
          hi=Math.min(hi,Math.max(u,t));
        };
        clip(s,ds,Math.min(a,b),Math.max(a,b));
        clip(l,dl,-136,136);
        if(hi<=lo){finish();continue}
        if(!piece.length)piece.push(pair(s+ds*lo,l+dl*lo));
        piece.push(pair(s+ds*hi,l+dl*hi));
        if(hi<1)finish();
      }
      finish();
    }
    data.roadFormat=2;
  }
  if(process.env.OSAKA_CATALOG||process.env.OSAKA_REVIEW)lots(entry,data,dir,lamps,town.trees);
  const matrix=[];
  for(const [lo,hi] of [[3210,4210],[4210,4810],[4810,6010],[6010,6910],[6910,8510]]){
    matrix.push([lo,...['source','osm','filler','existing'].map(k=>data[k].filter(([s,l])=>s>=lo&&s<hi&&Math.abs(l-5)<90).length)]);
  }
  writeFileSync(resolve(dir,route.id+'-'+quality+'.json'),JSON.stringify(data));
  console.log(quality,route.id,JSON.stringify(matrix),data.poles.length,data.objects.length);
  lamps.length=0;
  entry=null;
};
process.chdir(project);
await build({
  absWorkingDir:project,entryPoints:['tools/vegetation/audit.ts'],bundle:true,format:'esm',
  platform:'node',outfile:path,external:['three'],loader:{'.css':'empty'},
  plugins:[{name:'osaka-south-census',setup(b){
    b.onLoad({filter:/\/(world\/(osm-town|road-profile|scenery-pilot-static-poles)|vegetation\/audit)\.ts$/},({path})=>hook(path));
  }}],
});
process.argv=[process.argv[0],path,quality,...(ids.length?ids:['namba','namba-up'])];
try{await import(path)}finally{unlinkSync(path)}
