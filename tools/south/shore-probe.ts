import { ROUTES } from '../../src/route';
import {buildTrack} from '../../src/route/track';
import {getTerrain} from '../../src/world/terrain';
import {loadOsmFor,osmCoastFor} from '../../src/world/osm-town';
import {seaMaskOf} from '../../src/world/coast-field';
const route=ROUTES['izumisano-misaki'],track=buildTrack(route);
await loadOsmFor(route);
const mask=seaMaskOf(osmCoastFor(route))!,t=getTerrain({route,track} as any);
for(let s=9300;s<18030;s+=300){
 let l=0;while(l<1900&&!mask.inSea(s,l))l+=5;
 console.log(s,l,...[t.dryY(s),t.reliefY(s,l),t.reliefY(s,650),t.reliefY(s,1000),t.curvature(s)*1000].map(v=>v.toFixed(1)))
}
