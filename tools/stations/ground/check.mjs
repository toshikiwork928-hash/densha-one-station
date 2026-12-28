// Build only the user's project. Use the distributed GLBs for both qualities.
import {buildSync} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const outfile=resolve('node_modules/.cache/check-station-ground-1a.mjs');
buildSync({entryPoints:['tools/stations/ground/verify.ts'],bundle:true,platform:'node',
  format:'esm',external:['three'],loader:{'.css':'empty'},outfile});
await import(pathToFileURL(outfile).href);
