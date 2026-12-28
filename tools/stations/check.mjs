// Build only local project TypeScript. Node's GLTFLoader takes its accessors
// from the shipped GLB. Shader compilation and images are verified in Chromium.
import {buildSync} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const outfile=resolve('node_modules/.cache/check-station-pilot.mjs');
buildSync({entryPoints:['tools/stations/verify.ts'],bundle:true,platform:'node',
  format:'esm',external:['three'],loader:{'.css':'empty'},outfile});
await import(pathToFileURL(outfile).href);
