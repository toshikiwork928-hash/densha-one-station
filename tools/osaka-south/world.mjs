// Run the project's full Namba test assembly in the requested checkout, with
// the same local textures stubs and actual shipped Blender geometry. Replace
// only the region-specific inspection after scene installation.
import {readFileSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const here=dirname(fileURLToPath(import.meta.url));
const source=resolve(process.argv.splice(2,1)[0]);
const base=resolve(source,'tools/namba');
const src=readFileSync(resolve(base,'fixture.ts'),'utf8');
const before=(text,needle)=>{
  const pieces=text.split(needle);
  assert.equal(pieces.length,2,needle);
  return pieces[0];
};
let fixture=before(src,'if(process.env.SIGN_CYCLE){');
fixture+='\nimport { audit } from '+JSON.stringify(here+'/audit')+';\n';
fixture+='\nimport { passages } from '+JSON.stringify(here+'/passages')+';\n';
fixture+='\nimport { crossSections } from '+JSON.stringify(here+'/sections')+';\n';
fixture+='import { getTerrain } from "../src/world/terrain";\n';
// The geometry pass already has both full camera environments in memory.
// Capture the unchanged control regions before any diagnostic can move them.
if(process.env.OUTER_ONLY||process.env.PASSAGES){
  fixture+='import { outer } from '+JSON.stringify(here+'/outer')+';\n';
  fixture+=`
    const outside=outer(c,canonical);
    writeFileSync(out+"/"+id+"-"+svc+(low?"-low":"-pc")+"-outer.json",JSON.stringify(outside));
  `;
}
if(process.env.BED_ONLY){
  fixture+='import { originalBallast } from '+JSON.stringify(here+'/bed-vertices')+';\n';
  fixture+=`
    const section=crossSections(c,canonical,true);
    section.profile=originalBallast(c,frame);
    writeFileSync(out+"/"+id+"-"+svc+(low?"-low":"-pc")+"-bed.json",JSON.stringify(section));
    console.log('profiles',id,svc,low?'low':'pc',section.samples,section.failures.length,
      'original vertices',section.profile.count,section.profile.sha256);
  `;
}
if(process.env.LOD_ONLY){
  fixture+='import { visibility } from '+JSON.stringify(here+'/visibility')+';\n';
  fixture+=`
    const level=visibility(c,canonical);
    writeFileSync(out+"/"+id+"-"+svc+(low?"-low":"-pc")+"-lod.json",JSON.stringify(level));
    console.log('visibility',id,svc,low?'low':'pc',level.comparisons,level.summary.length);
  `;
}
fixture+=`
  if(process.env.FULL_GAUGE){
    // The CLI fixture sets env=null and omits some concatenated routes.
    // Use the very same clearance engine on the full Namba scene above.
    let milestone=-1;
    const report=await checkClearance(c,{progress(i,total){
      const percent=Math.floor(i*100/total);
      if(percent>milestone){
        console.log('clearance',new Date().toISOString(),id,i,total,percent);
        milestone=percent;
      }
    }});
    const a=frame.mapS(3210),b=frame.mapS(8440);
    const selected=report.hits.filter(h=>h.s1>=Math.min(a,b)&&h.s0<=Math.max(a,b));
    const path=out+"/"+id+"-"+svc+(low?"-low":"-pc")+"-rail.json";
    writeFileSync(path,JSON.stringify({...report,selected}));
    console.log('gauge',id,svc,report.tris,'triangles',report.points,'points',report.hits.length,'all',selected.length,'local');
  }
  if(!process.env.GAUGE_ONLY&&!process.env.LOD_ONLY&&!process.env.BED_ONLY&&!process.env.OUTER_ONLY){
`;
fixture+='const report=await audit(c,canonical,frame,runningLines(c),paths,getTerrain(c));\n';
fixture+='if(process.env.SWEEP)report.sweep=sweep(c,canonical,frame);\n';
fixture+=`
  if(process.env.PASSAGES){
    report.beds=crossSections(c,canonical);
    console.log('sections',report.beds.samples,report.beds.failures.length);
    const reportRoads=volumes(c,canonical,paths);
    report.passages={segments:reportRoads.segments,tests:reportRoads.tests,
      links:passages(c,canonical,paths),streets:reportRoads.streets,
      issues:reportRoads.issues,edges:reportRoads.edges};
    console.log('underpasses',id,'segments',reportRoads.segments,'tests',reportRoads.tests,
      'internal',reportRoads.issues.length,'edges',reportRoads.edges.length);
  }
`;
fixture+='writeFileSync(out+"/"+id+"-"+svc+(low?"-low":"-pc")+".json",JSON.stringify(report));\n';
fixture+='console.log(id,svc,low?"low":"pc",JSON.stringify({...report,passages:undefined,beds:undefined,fixtures:report.fixtures.length,profile:undefined,contacts:report.contacts.length,foundations:report.foundations.length,lots:report.lots.length,sweep:report.sweep?{cases:report.sweep.cases,hits:report.sweep.hits.length}:null}));\n';
fixture+='}\n';
const cache=resolve('node_modules/.cache');
mkdirSync(cache,{recursive:true});
const file=resolve(cache,'osaka-world-'+process.pid+'.mjs');
const replace=(text,a,b)=>{
  assert.equal(text.split(a).length,2,a);
  return text.replace(a,()=>b);
};
let run=readFileSync(resolve(base,'world.mjs'),'utf8');
run=replace(run,'const here=dirname(fileURLToPath(import.meta.url));','const here='+JSON.stringify(base)+';');
run=replace(run,"readFileSync(here+'/fixture.ts','utf8')",JSON.stringify(fixture));
run=replace(run,'setup(b){',`setup(b){
  // Reuse the original continuous six-plane clipping test on carriageways
  // in the three transformed windows. Include the full 4.5 m corridor.
  b.onLoad({filter:/namba\\/volumes\\.ts$/},({path})=>{
    const src=readFileSync(path,'utf8');
    const marker='export function volumes(c,canonical,paths,walking=false){';
    if(src.split(marker).length!==2)throw Error(marker);
    const [a,b]=src.split(marker);
    return {contents:a+marker+b.replace('const {loc,region}=coordinates(canonical);',
      'const loc=globalThis.osakaLocation,region=p=>{const [s,l]=loc(p);return l>=-24&&l<=43&&[5293,6550,7650].some(x=>Math.abs(s-x)<24)};')
      .replace('const top=line.covered?4.5:3.5;','const top=4.5;')
      .replace('if(!part&&!mesh.userData.qaLayer)return;', "if(!part&&!mesh.userData.qaLayer&&!/^(North_|osaka-park-)/.test(id))return;"),loader:'ts'};
  });
  b.onLoad({filter:/namba\\/sweep\\.ts$/},({path})=>{
    const code=readFileSync(path,'utf8');
    const pairs=[
      ["['なんば','新今宮']","['新今宮','住ノ江']"],
      ['canonical.track.trackAt(9170)','canonical.track.trackAt(5800)'],
      ['1120+ball.radius','3280+ball.radius'],
      ['s+ball.radius<8170||s-ball.radius>10301','s+ball.radius<2910||s-ball.radius>8780'],
      ['if(hi.y<12||','if(hi.y<1.4||'],
      ['const {loc}=coordinates(canonical);',"const loc=globalThis.osakaLocation;"]
    ];
    return {contents:pairs.reduce((s,[a,b])=>{if(s.split(a).length!==2)throw Error(a);return s.replace(a,b)},code),loader:'ts'};
  });
`);
run=replace(run,'await import(outfile);',"try{await import(outfile)}finally{(await import('node:fs')).unlinkSync(outfile)}");
writeFileSync(file,run);
process.chdir(source);
try{await import(pathToFileURL(file))}finally{unlinkSync(file)}
