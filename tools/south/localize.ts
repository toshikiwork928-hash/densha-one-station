import {readFileSync} from 'node:fs';
import {ROUTES} from '../../src/route';
import {buildTrack} from '../../src/route/track';
import {southSites} from '../../src/world/express-south';
import {sectionFrame} from '../../src/world/section-frame';
import {Vector3} from 'three';
for(const line of readFileSync(process.argv[2],'utf8').split('\n').filter(x=>x.startsWith('{"id"'))){
 const {id,firstBlocks}=JSON.parse(line),route=ROUTES[id],track=buildTrack(route);
 for(const {blocker,point:{x,y,z}} of firstBlocks){
 if(blocker.startsWith('station')){
 for(const site of southSites) {
 const frame=sectionFrame(ROUTES[site.routeId],route);if(!frame)continue;
 const s=frame.mapS(site.s),v=new Vector3(x,0,z).sub(track.at(s,frame.mapL(site.lat),0)).applyAxisAngle(new Vector3(0,1,0),track.trackAt(s).phi+site.angle*Math.PI/180+(frame.rev?Math.PI:0));
 if(Math.abs(v.x)<site.width/2+2&&Math.abs(v.z)<site.depth/2+2) console.log(id,site.kind,site.width,v.x,v.z)
 }
 }else{
 let s=0,d=Infinity;
 for(let i=0;i<track.length;i+=2){const p=track.trackAt(i),r=(x-p.x)**2+(z-p.z)**2;if(r<d){d=r;s=i}}
 const p=track.trackAt(s);console.log(id,blocker,s,Math.round((x-p.x)*p.rx+(z-p.z)*p.rz),y.toFixed(1))
 }
 }
}
