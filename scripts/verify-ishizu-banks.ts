import { entranceLight, ishizuEntrance } from '../src/world/field/ishizu-entrances';
import assert from 'node:assert/strict';
import { Scene, ShaderLib, MeshLambertMaterial, type WebGLRenderer, type WebGLProgramParametersWithUniforms } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { checkClearance } from '../src/debug/clearance';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { stationFinish } from '../src/world/station-finish';
import { GeoBatch, P, M } from '../src/world/batch';
import { ishizuBanks } from '../src/world/field/ishizu-banks';

let cases=0;
for(const src of Object.values(ROUTES)){
  const mark=src.coastalLandmarks?.find(st=>st.label==='石津川橋梁');
  if(!mark)continue;
  const route={...src,coastalLandmarks:[mark]};
  const dir=(mark.reversed??route.id.endsWith('-up'))?-1:1;
  const center=(route.tracks[0]+route.tracks[1])/2;
  const track=buildTrack(route);
  await loadOsmFor(route);
  for(const lite of [false,true]){
    const ctx={route,track,scene:new Scene(),events:new EventBus(),
      renderer:{shadowMap:{enabled:!lite}}} as unknown as GameContext;
    const batch=new GeoBatch();
    const segments=ishizuBanks(ctx,batch,mark.s,dir,center,lite);
    const g=batch.geometry('coastal')!;
    g.computeBoundingBox();
    const box=g.boundingBox!;
    assert.equal(segments,lite?58:118);
    assert(box.min.y < -4.39 && box.max.y <= .121);
    buildCoastalLandmarks(ctx);
    const r=await checkClearance(ctx);
    console.log(src.id,center,lite,segments,box.min.y,box.max.y,r.tris,r.points,r.hits.length);
    assert.equal(r.tris,(lite?125:229)*12+segments*(lite?12:16));
    assert.deepEqual(r.hits,[]);
    cases++;
  }
  releaseOsmData();
}
assert.equal(cases,24);

for(const high of [true,false])for(const east of [true,false]){
  const totals=[];
  for(const lite of [false,true]){
    let parts=0;
    const b=GeoBatch.station();
    b.add('body',P.box,M(0,0,0),0xffffff,undefined,'kept');
    const center=ishizuEntrance((x,y,z,w,h,d,col)=>{
      assert(w>0&&h>0&&d>0);
      assert(x-w/2>=-19.601 && x+w/2<=-6.899);
      assert(y-h/2>=-.001 && y+h/2<=(high?8:4.7));
      assert(Math.abs(z)+d/2<=13.301);
      b.add('body',P.box,M(x,y,z,0,w,h,d),col,undefined,col===0xf1eed7?'lamp':'entry');
      parts++;
    },high,east,lite);
    const base=stationFinish(new MeshLambertMaterial({vertexColors:true}));
    const [mesh]=b.build({body:base});
    const update=entranceLight(mesh,high?-9:0,center)!;
    const mask=mesh.geometry.getAttribute('doorway');
    assert.equal(mask.count,(parts+1)*P.box.count);
    assert.equal(mesh.geometry.userData.stationEnds.length,parts+1);
    assert.equal(mesh.geometry.userData.partRanges[0].tag,'kept');
    let lamps=0;
    for(let i=0;i<mask.count;i++){
      const tag=mask.getX(i);
      if(i<P.box.count)assert.equal(tag,0);
      else assert(tag===1||tag===2);
      if(tag===2)lamps++;
    }
    assert.equal(lamps,2*P.box.count);
    const shader={...ShaderLib.lambert,uniforms:{}} as WebGLProgramParametersWithUniforms;
    (mesh.material as MeshLambertMaterial).onBeforeCompile(shader,{} as WebGLRenderer);
    assert.match(shader.fragmentShader,/stationJoint/);
    assert.match(shader.fragmentShader,/vDoorway > .5/);
    for(const [n,t,f] of [[0,0,0],[1,0,1],[1,1,0]]){
      update(n,t);
      assert.equal(shader.uniforms.entryNight.value,f);
    }
    totals.push(parts);
  }
  assert(totals[1]<=totals[0]);
  console.log({high,east,totals});
}
