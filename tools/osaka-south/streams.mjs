// The published Namba baseline already has partitioned lottery streams.
// Instrument these in both checkouts. Its original reference mode targets
// the pre-Namba tree (ordinary single-stream generator and pole numbering).
import {readFileSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const output=resolve('node_modules/.cache/osaka-streams-'+process.pid+'.mjs');
mkdirSync(resolve('node_modules/.cache'),{recursive:true});
let file=readFileSync('tools/namba/lottery.mjs','utf8');
for(const [a,b] of [
  ["if(mode==='check')change('=>(near(s)?local:outer)[i]();',","change('=>(near(s)?local:outer)[i]();',"],
  ["const pattern=kind==='reference'?index:n;","const pattern=n;"],
]){
  assert.equal(file.split(a).length,2,'Namba fixture changed');
  file=file.replace(a,b);
}
assert(['reference','check'].includes(process.argv[2]));
writeFileSync(output,file);
try{await import(pathToFileURL(output))}finally{unlinkSync(output)}
