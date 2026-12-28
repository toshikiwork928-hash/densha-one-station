// The geometry runs use all running lines for a normal route. Verify the
// mapping to the chosen path for each selectable service and time of day.
import assert from 'node:assert/strict';
import {mkdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const path=resolve('node_modules/.cache/osaka-alignments-'+process.pid+'.mjs');
mkdirSync(resolve('node_modules/.cache'),{recursive:true});
await build({stdin:{contents:`
  export { ROUTES } from './src/route';
  export { runningLines } from './src/debug/clearance';
  export { applyService } from './src/route/service';
  export { buildTrack } from './src/route/track';
  export { terminalSection } from './src/world/north/namba';
`,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',packages:'external',
  loader:{'.css':'empty'},format:'esm',outfile:path});

const rows=['route,service,period,local_frame,from,to,reverse,n,offset_max,path_max,at'];
try{
  const {ROUTES,runningLines,buildTrack,terminalSection,applyService}=await import(pathToFileURL(path));
  const ids=new Set();
  for(const [id,raw] of Object.entries(ROUTES)){
    if(!terminalSection(raw))continue;
    ids.add(id);
    const reference=structuredClone(raw);
    const local=id.startsWith('airport-')?'airport':'local';
    applyService(reference,local);
    const frame=terminalSection(reference);
    const base=buildTrack(reference);
    const lines=runningLines({route:reference,track:base});
    for(const {id:service} of raw.services)for(const period of ['morning','noon','evening','night']){
      const route=structuredClone(raw);
      route.timeOfDay=period;
      applyService(route,service);
      const map=terminalSection(route),track=buildTrack(route);
      const from=map.mapS(3210),to=map.mapS(8440),sign=map.rev?-1:1;
      let n=0,offset=0,worst=0,at=0;
      // The skin shader and the fastener batch use the linearly mapped
      // interval. Check it separately from the selected running track.
      for(let u=3210;u<=8440;u+=.5){
        const q=map.mapS(u);
        offset=Math.max(offset,Math.abs(q-from-(u-3210)*sign),Math.abs(frame.mapS(u)-q));
        const p=track.pathAt(q,0,0);
        let d=Infinity;
        for(const l of lines)if(l.from<=q&&q<=l.to)
          d=Math.min(d,p.distanceTo(base.at(q,l.lat(q),0)));
        if(d>worst){worst=d;at=u}
        n++;
      }
      const fmt=n=>+n.toFixed(6);
      rows.push([id,service,period,local,fmt(from),fmt(to),Number(map.rev),n,fmt(offset),fmt(worst),at].join(','));
    }
    console.log(id,raw.services.length,'services',lines.length,'lines');
  }
  assert.equal(ids.size,8);
}finally{unlinkSync(path)}
if(process.argv[2])writeFileSync(process.argv[2],rows.join('\n')+'\n');
const gaps=rows.slice(1).filter(row=>row.split(',').slice(-3,-1).some(v=>Number(v)>.005));
console.log(rows.length-1,'cases',gaps.length,'differences > 5 mm');
assert.equal(gaps.length,0,gaps.slice(0,3).join('\n'));
