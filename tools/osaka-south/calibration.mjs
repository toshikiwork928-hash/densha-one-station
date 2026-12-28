// Reconstruct the physical positions of the rails in the same through
// service as run.py, without the camera or the image in the solution.
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const target=process.argv[2];
if(!target)throw Error('node tools/osaka-south/calibration.mjs output.json');
const path=resolve('node_modules/.cache/axes-'+process.pid+'.mjs');
mkdirSync(resolve('node_modules/.cache'),{recursive:true});
const source=`
import { nambaIzumisano as route } from './src/route/routes/mainline-long';
import { nambaFrame } from './src/world/namba-frame';
import { buildTrack } from './src/route/track';
import { trackLines } from './src/route/service';
const frame=nambaFrame({route,track:buildTrack(route),state:{ train:{s:0} }});
const lines=trackLines(frame.route);
const names=['west','east',...frame.route.extraTracks.map(x=>x.id)];
export const poses=[];
export const platforms=frame.route.stations.map(({name,stopS,platform,customPlatforms})=>
  ({name,stopS,platform,customPlatforms}));
for(let s=2400;s<=9400;s++){
  const {x,y,z,rx,rz}=frame.track.trackAt(s);
  const axes={};
  lines.forEach((line,i)=>{
    if(s>=line.from&&s<=line.to)axes[names[i]]=line.lat(s);
  });
  poses.push([s,x,y,z,rx,rz,axes]);
}
`;
await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,packages:'external',format:'esm',platform:'node',outfile:path});
try{
  const {poses,platforms}=await import(pathToFileURL(path));
  writeFileSync(target,JSON.stringify({poses,platforms}));
}finally{
  unlinkSync(path);
}
