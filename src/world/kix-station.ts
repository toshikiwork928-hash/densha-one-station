import { getTerrain } from './terrain';
import { KIX_BOX } from './kix-covered';
import { kixFinish } from './field/kix-finish';
import { southFixtures } from './field/south';
import { stationFinish } from './station-finish';
// 関西空港駅の掘割、道路の下を通るボックス、人工地盤下のホームを下り基準の座標で描く。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { GeoBatch, M, P, onLight } from './batch';
import { canvasTex } from './canvas-tex';
import { extrudeFn } from './track-mesh';

export function buildKixStation(ctx: GameContext): void {
  const station = ctx.route.stations.find(s => s.name === '関西空港');
  if (!station || !ctx.route.airportBridge) return;
  const center = (station.platform.from + station.platform.to) / 2;
  const signs = ['1', '2', '3', '4'];
  const batch = new GeoBatch(new Set(signs));
  const group = new THREE.Group();
  group.name = 'airport-kix-cut-and-cover-station';
  // 各部材の縦断勾配を線路に合わせる。重なる端面は曲線と勾配の変化による隙間を防ぐ。
  function slab(key: string, a: number, b: number, left: number, right: number, bottom: number, top: number, color: number) {
    const count = Math.ceil((b - a) / 24);
    for (let i = 0; i < count; i++) {
      const s = center + a + (i + .5) * (b - a) / count;
      const p = ctx.track.at(s, (left + right) / 2, (top + bottom) / 2);
      const pitch = Math.atan(ctx.track.gradeAt(s) / 1000);
      const length = (b - a) / count;
      batch.add(key, P.box, M(p.x, p.y, p.z, -ctx.track.trackAt(s).phi, right - left, top - bottom, length / Math.cos(pitch) + .035, pitch), color);
    }
  }
  const concrete = 0xa0a7a4, fascia = 0x899496;
  const civil=southFixtures(ctx,group);
  const {from,to}=KIX_BOX;
  // The rail compartment of section ③, between the U walls and the JR throat.
  function part(id:'Bore'|'Mouth'|'MeshWall'|'ParkingPier',ds:number,x:number,y:number,flip=false){
    const s=center+ds,p=ctx.track.at(s,x,y);
    return civil.place(id,p.x,p.y,p.z,-ctx.track.trackAt(s).phi+(flip?Math.PI:0),1,
      (flip?-1:1)*Math.atan(ctx.track.gradeAt(s)/1000));
  }
  slab('bed', -950,130,-17,26,-.55,-.16,0x706f68);
  for(let ds=from;ds<to;ds+=10){
    if(!part('Bore',ds+5,2,0)){
      slab('body',ds,ds+10,-4,8,6.6,7.5,concrete);
      for(const x of [-4,7.2])slab('body',ds,ds+10,x,x+.8,-.4,6.6,concrete);
    }
    for(const x of [-2.87,6.87])
      slab('light',ds+4.4,ds+5.6,x-.09,x+.09,5.16,5.21,0xfff3cf);
  }
  part('Mouth',from,2,0);
  part('Mouth',to,2,0,true);
  // The 21.25 m parking access deck crosses above the twin tracks. The
  // approach fills support the deck beyond the outside faces of the box.
  // Compress the mapped diagonal to fit before the JR turnout. End the
  // approaches on the island surface, outside the railway retaining walls.
  const ground=getTerrain(ctx);
  const start=from-162, finish=to+198;
  const smooth=THREE.MathUtils.smoothstep;
  const asphalt=new THREE.MeshLambertMaterial({color:0x616566,side:THREE.DoubleSide});
  const curb=new THREE.MeshLambertMaterial({color:0xa8aaa5,side:THREE.DoubleSide});
  const paint=new THREE.MeshLambertMaterial({color:0xe1e0d8,side:THREE.DoubleSide});
  for(const [l,r] of [[-13,-4],[8,17]])slab('body',from,to,l,r,-.5,7.5,concrete);
  function profile(s:number){
    const d=s-center;
    const x=-16+44*smooth(d,from-12,to+18);
    const fill=smooth(d,start,from)*(1-smooth(d,to,finish));
    const h=ground.terrainY(s,x)-ctx.track.trackAt(s).y;
    return {x,h:d>=from-3&&d<=to+3?8.07:h,y:THREE.MathUtils.lerp(h+.105,7.58,fill),w:5.8+4.825*fill};
  }
  const strip=(mat:THREE.Material,fn:(p:ReturnType<typeof profile>)=>[number,number][])=>{
    const mesh=extrudeFn(ctx.track,s=>fn(profile(s)),center+start,center+finish,3,mat);
    mesh.name='KixParkingAccess';group.add(mesh);
  };
  strip(asphalt,({x,y,w})=>[[x-w,y],[x+w,y]]);
  for(const side of [-1,1]){
    strip(curb,({x,y,w,h})=>{
      const edge=x+side*w;
      return [[edge,h-.6],[edge,y+.67],[edge-side*.33,y+.67],[edge-side*.33,y]];
    });
    strip(paint,({x,y,w})=>[[x+side*(w-.87),y+.018],[x+side*(w-.72),y+.018]]);
    strip(paint,({x,y})=>[[x+side*.08,y+.018],[x+side*.2,y+.018]]);
  }
  // Walls flare with the existing JR turnouts. One 10 m mesh panel per
  // pour, on the coping, never on the running lines or in the box.
  for(let a=-950;a<-180;a+=10){
    if(a>=from&&a<to)continue;
    const d=a+5;
    const h=d<from?6.4*THREE.MathUtils.smoothstep(d,-960,from):
      6.4-3.85*THREE.MathUtils.smoothstep(d,to,-585);
    for(const side of [-1,1]){
      const x=side<0?-3.2-13.8*THREE.MathUtils.smoothstep(d,to,-370):
        7.2+18.8*THREE.MathUtils.smoothstep(d,to-40,-290);
      const lo=x+(side<0?-.8:0),hi=lo+.8;
      slab('body',a,a+10,lo,hi,-.46,h,concrete);
      slab('body',a,a+10,side<0?lo-5:hi,side<0?lo:hi+5,-.56,h-.12,fascia);
      slab('body',a,a+10,x+(side<0?0:-.66),x+(side<0?.66:0),-.17,.24,0x89877e);
      slab('body',a,a+.085,lo-.025,hi+.025,.24,h,0x676f70);
      if(d>to||h>1)part('MeshWall',d,x+side*.38,h);
    }
  }
  // Parking deck immediately ahead of the platforms, open sides and two
  // outside pier lines. Centre pier line begins only after the JR split.
  for(let ds=-172;ds<-105;ds+=12){
    for(const x of [-14,7,24])part('ParkingPier',ds,x,0);
    slab('body',ds-.54,ds+.54,-17,26,6.24,6.8,0x93968e);
    for(const x of [-14,7,24])slab('body',ds-6,ds+6,x-.47,x+.47,6.36,6.8,0xacaea9);
  }
  civil.build();
  const left = -17.8, right = 26.8, end = 130;
  for (const [lo, hi] of [[left, -17], [26, right]]) {
    slab('body', -180, end, lo, hi, -.55, 2.35, concrete);
    slab('body', -180, end, lo, hi, 5.82, 7.8, concrete);
    for (let ds = -180; ds < end; ds += 8) {
      slab('body', ds, ds + .9, lo, hi, 2.35, 5.82, fascia);
      slab('glass', ds + .9, Math.min(ds + 8, end), lo + .3, hi - .3, 2.35, 5.82, 0xffffff);
    }
  }
  // 2階に通じる2か所の階段上だけに開口を設ける。
  slab('body', -180, -16, left, right, 6.80, 7.80, concrete);
  slab('body', -4, end, left, right, 6.80, 7.80, concrete);
  for (const [lo, hi] of [[left, -1.85], [.65, 13.35], [15.85, right]]) {
    slab('body', -16, -4, lo, hi, 6.80, 7.80, concrete);
  }
  const ribs=southFixtures(ctx,group);
  // 2・3番線の間に角柱を並べる。各線中心から柱面までは2.42 m。
  for (let ds = -105; ds < 108; ds += 12) {
    slab('body', ds-.10, ds+1.60, 6.32, 7.68, 6.22, 6.8, 0x848a89);
    slab('body', ds-.18, ds+1.68, 5.65, 8.35, 6.58, 6.82, 0xa1a6a2);
    const s=center+ds+.75,p=ctx.track.at(s,7,-.25);
    if(!ribs.place('Quay',p.x,p.y,p.z,-ctx.track.trackAt(s).phi))
      slab('column', ds, ds + 1.5, 6.42, 7.58, -.25, 6.84, 0xc4c5bd);
    slab('body', ds - .08, ds + 1.58, 6.34, 7.66, -.25, .32, 0x888982);
  }
  const soffit = kixFinish(ctx,center,new THREE.MeshLambertMaterial({color:0xb8b8b6, emissive:0x6c6968, side:THREE.DoubleSide}));
  for (const lat of [-.6, 14.6]) {
    for (const [a,b] of [[-109,-16],[-4,109]]) {
      const section: [number, number][] = Array.from({length:13}, (_, i) => {
        const u = i / 6 - 1;
        return [lat + u * 2.9, 5.15 + .72 * (1 - u*u)];
      });
      for(let ds=a+1.5;ds<b;ds+=3){
        const s=center+ds,p=ctx.track.at(s,lat,5.15);
        ribs.place('Rib',p.x,p.y,p.z,-ctx.track.trackAt(s).phi);
      }
      group.add(extrudeFn(ctx.track, () => section, center+a, center+b, 12, soffit));
      for (const x of [lat-2.82,lat+2.82]) slab('light', a, b, x-.07, x+.07, 5.10, 5.18, 0xfff4de);
      for (let ds=a+3;ds<b-1;ds+=8) slab('light',ds,ds+.25,lat-.16,lat+.16,5.80,5.88,0xfff8e7);
    }
  }
  ribs.build();
  for (const ds of [-72, 4, 65]) {
    for (const [i,lat] of [-2.4,1.2,12.8,16.4].entries()) {
      const s=center+ds, p=ctx.track.at(s,lat,4.32), yaw=-ctx.track.trackAt(s).phi;
      slab('body',ds-.04,ds+.04,lat-.035,lat+.035,4.77,5.64,fascia);
      slab('body',ds-.11,ds+.11,lat-.44,lat+.44,3.84,4.80,0x404548);
      for (const side of [-1,1]) {
        const face=ctx.track.at(s + side*.13,lat,4.32);
        batch.add(signs[i], P.plane, M(face.x,p.y,face.z,yaw+(side>0?Math.PI:0),.8,.88,1));
      }
    }
  }
  slab('body', end, end + .8, left, right, -.5, 7.8, concrete);
  const glass = new THREE.MeshBasicMaterial({color:0xf1f2e8, transparent:true, opacity:.72, depthWrite:false});
  onLight(ctx, night => { glass.color.set(0xf1f2e8).lerp(new THREE.Color(0x44505b), night); });
  const signMats = Object.fromEntries(signs.map((n,i)=>[n,new THREE.MeshBasicMaterial({
    map:canvasTex(192,208,(g,w,h)=>{
      g.fillStyle=i<2?'#41846d':'#3975a1'; g.fillRect(0,0,w,h);
      g.fillStyle='#fff'; g.textAlign='center'; g.font='bold 134px sans-serif'; g.fillText(n,w/2,143);
      g.fillRect(0,160,w,48);
      g.fillStyle='#273038'; g.font='bold 21px sans-serif'; g.fillText(i<2?'南海電鉄':'JR 関西空港線',w/2,192);
    }),
  })]));
  batch.build({
    ...signMats, glass,
    bed:stationFinish(new THREE.MeshLambertMaterial({vertexColors:true}), 'shell'),
    body: kixFinish(ctx,center,new THREE.MeshLambertMaterial({vertexColors:true, emissive:0x596160})),
    column: stationFinish(new THREE.MeshLambertMaterial({vertexColors:true, emissive:0x757775}), 'shell'),
    light: new THREE.MeshBasicMaterial({vertexColors:true}),
  }, group);
  ctx.scene.add(group);
}
