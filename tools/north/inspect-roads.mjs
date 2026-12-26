// Keep the road sampler unchanged. Attach nearest route coordinates to every hit.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const outfile=resolve('node_modules/.cache/inspect-north-'+process.pid+'.mjs');
await build({entryPoints:['scripts/verify-road-scene.ts'],outfile,bundle:true,external:['three'],format:'esm',platform:'node',loader:{'.css':'empty'},
 plugins:[{name:'diagnose',setup(b){
  b.onLoad({filter:/verify-road-scene\.ts$/},({path})=>({loader:'ts',contents:
    readFileSync(path,'utf8').replace('return holes.length + blocks.length;',`
      const line=Array.from({length:Math.ceil(track.length/2)},(_,i)=>track.trackAt(i*2));
      const rows=[...holes.map(point=>({point,blocker:'hole'})),...blocks].map(({point:p,blocker})=>{
        let s=0,d=Infinity;
        line.forEach((q,i)=>{const r=(p.x-q.x)**2+(p.z-q.z)**2;if(r<d){d=r;s=i*2}});
        const q=track.trackAt(s),l=(p.x-q.x)*q.rx+(p.z-q.z)*q.rz;
        return [id,s,+l.toFixed(2),+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3),p.label,blocker];
      });
      writeFileSync(process.env.OUT+'/'+id+'.json',JSON.stringify(rows));
      return holes.length+blocks.length;`)}));
 }}]});
await import(outfile);
