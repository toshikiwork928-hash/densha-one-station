import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { minatoGate, minatoWall, minatoWest } from '../src/world/field/minato';
let count=0;
for (const r of Object.values(ROUTES)){
  const s=r.stations.find(q=>q.name==='湊');
  const side=minatoWest(r);
  assert.equal(!!side,!!s);
  const span=minatoWall(r);
  assert.equal(!!span,!!s);
  if(!span||!s)continue;
  count++;
  const selected=(r.structures??[]).filter(st=>st.kind==='viaduct'&&span(st.from,st.to));
  console.log(r.id,side,selected.map(e=>[e.from,e.to]));
  assert(selected.some(v=>v.from<s.stopS&&v.to>s.stopS));
  for(const i of r.stations)if(!['石津川','湊','堺'].includes(i.name))
    assert(!selected.some(v=>v.from<i.stopS&&v.to>i.stopS));
}
assert.equal(count,12);
for(const lite of [true,false]){
  function points(west:number){
    const result:string[]=[];
    minatoGate((x,y,z,w,h,d,c)=>{
      assert(w>0&&h>0&&d>0);
      assert(x-w/2>=-8.02&&x+w/2<=12.02);
      assert(y-h/2>=-9.001&&y+h/2<=-2.999);
      assert(Math.abs(z)+d/2<=17.501);
      result.push(JSON.stringify([west*(x-2),y,z*west,w,h,d,c].map(a=>Math.round(a*1000))));
    },-6.5,10.5,-9,west,lite);
    return result.sort();
  }
  const east=points(1);
  assert.deepEqual(points(-1),east);
  console.log({lite,boxes:east.length});
}

// Sample the actual station batch including the name boards, after placement.
// Only 2D drawing is stubbed. The track, ground and geometry are real.
import { BoxGeometry, Mesh, Scene } from 'three';
import { islandOffset } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildElevatedConcourse } from '../src/world/coastal-stations';
import { checkClearance } from '../src/debug/clearance';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}});
for (const route of Object.values(ROUTES)){
  if(!minatoWest(route)) continue;
  const station=route.stations.find(st=>st.name==='湊')!;
  for(const enabled of [false,true]){
    const ctx={route,track:buildTrack(route),scene:new Scene(),events:new EventBus(),
      light:{night:0,tunnel:0},renderer:{shadowMap:{enabled}}} as unknown as GameContext;
    const left=Math.min(...route.tracks);
    buildElevatedConcourse(ctx,station,[(left+Math.max(...route.tracks))/2],left-station.island!.spread);
    const r=await checkClearance(ctx);
    console.log(route.id,enabled,r.tris,r.points,r.hits.length);
    // A valid below-deck concourse can have zero point samples: triangles
    // completely outside the swept bounds are rejected by the broad phase.
    assert(r.tris>900);
    assert.deepEqual(r.hits,[]);
    const s=(station.platform.from+station.platform.to)/2;
    const deck=ctx.track.trackAt(s);
    for(const ds of [-18,0,18]){
      const p=ctx.track.trackAt(s+ds);
      assert(Math.abs(p.y-deck.y)<.001&&Math.abs(p.phi-deck.phi)<.001);
    }
    // Positive control: the same test must flag a box ON the actual
    // island approach. Never put this test box into a game scene.
    const obstruction=new Mesh(new BoxGeometry(1,2,1));
    obstruction.position.copy(ctx.track.at(s,left+islandOffset(route,left,s),2.5));
    ctx.scene.add(obstruction);
    const control=await checkClearance(ctx);
    assert(control.points>0&&control.hits.length>0);
  }
}
