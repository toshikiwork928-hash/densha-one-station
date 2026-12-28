// Run the Namba probes with the same two-stream algorithm on BOTH trees.
// Inside the replacement, compare original lots and all appearance draws
// including retired panes. Elsewhere also compare the full pane geometry.
import {readFileSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const output=resolve('node_modules/.cache/osaka-appearance-'+process.pid+'.mjs');
mkdirSync(resolve('node_modules/.cache'),{recursive:true});
let file=readFileSync('tools/namba/appearance.mjs','utf8');
for(const [a,b] of [
  ['const ref=mode===\'reference\';','const ref=false;'],
  ['const cut=axis.mapS(8240);near=s=>axis.rev?s<=cut:s>=cut',
   'const a=axis.mapS(3210),b=axis.mapS(8240);near=s=>(s-a)*(s-b)<0'],
  ['local,skip&&Array.isArray(pane)?pane[7]:pane','local,(local||skip)&&Array.isArray(pane)?pane[7]:pane'],
  ["local=load(id,'local',fallback,'pc')[key]","local=ref"],
  ["assert.deepEqual(layer.inner,local.inner,id+' '+key+' changed at Namba');",
   "assert.deepEqual(layer,local,id+' '+key+' changed sequence');"],
]){
  assert.equal(file.split(a).length,2,'Namba fixture changed: '+a);
  file=file.replace(a,b);
}
assert(['reference','check'].includes(process.argv[2]));
writeFileSync(output,file);
try{await import(pathToFileURL(output))}finally{unlinkSync(output)}
