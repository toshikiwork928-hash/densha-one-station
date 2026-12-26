// Compare inputs to the clearance sampler between main revisions.
// This records a geometry fingerprint ONLY. It does not count violations.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root=resolve(process.argv[2]);
const outfile=resolve('node_modules/.cache/north-inputs.mjs');
function replace(source, search, value) {
  if(source.split(search).length!==2) throw Error('Missing or ambiguous probe site: '+search);
  return source.replace(search,()=>value);
}
const result=await build({
  absWorkingDir:root,entryPoints:['scripts/check-clearance.ts'], bundle:true,write:false,
  platform:'node',format:'esm',external:['three'],loader:{'.css':'empty'},
  plugins:[{name:'fingerprint',setup(builder){
    builder.onLoad({filter:/src\/debug\/clearance\.ts$/},({path})=>{
      let s=readFileSync(path,'utf8');
      s=replace(s,'const groups = new Map<string, Hit>();',`
        const groups = new Map<string, Hit>();
        const shapeHash = createHash('sha256');
        const buf = new Float64Array(9);
        let boxes = 0;
      `);
      s=replace(s,'split(a.clone(), b.clone(), c.clone(), key, color);',`
        a.toArray(buf,0); b.toArray(buf,3); c.toArray(buf,6);
        shapeHash.update(JSON.stringify([key,color])).update(buf);
      `);
      s=replace(s,"test(q.x, q.y, q.z, null, path + `#batched${i}`, 'bbox');",`
        q.toArray(buf,0); boxes++;
        shapeHash.update(JSON.stringify([path,i])).update(buf.subarray(0,3));
      `);
      s=replace(s,'const hits = [...groups.values()]',`
        console.log(JSON.stringify({route:route.id,tris,boxPoints:boxes,sha256:shapeHash.digest('hex')}));
        process.exit(0);
        const hits = [...groups.values()]`);
      return {contents:"import {createHash} from 'node:crypto';\n"+s,loader:'ts'};
    });
  }}]
});
let s=result.outputFiles[0].text;
s=s.replace('globalThis.document = { createElement: () => canvas()', 'globalThis.document = { createElementNS: () => sink, createElement: () => canvas()');
s=s.replace('env: null,','env: {fog:{color:0}},');
writeFileSync(outfile,s);
