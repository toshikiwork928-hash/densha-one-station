import assert from 'node:assert/strict';
import { Scene, Mesh, Vector3 } from 'three';
import { ROUTES } from '../../src/route';
import { buildTrack } from '../../src/route/track';
import { islandOffset } from '../../src/route/service';
import { EventBus } from '../../src/core/events';
import type { GameContext } from '../../src/core/context';
import { buildCoastalLandmarks } from '../../src/world/coastal-landmarks';

let count=0;
for (const route of Object.values(ROUTES)) {
  const bridge=route.coastalLandmarks?.find(st=>st.label==='大和川橋梁');
  if (!bridge) continue;
  const track=buildTrack(route), scene=new Scene();
  buildCoastalLandmarks({route:{...route,coastalLandmarks:[bridge]},track,scene,events:new EventBus()} as GameContext);
  const axes=route.tracks.map(l=>l+islandOffset(route,l,bridge.s));
  assert.equal(axes.length,2);
  assert(Math.abs(Math.abs(axes[1]-axes[0])-9.4)<.01);
  const {x,z,y,rx,rz}=track.trackAt(bridge.s);
  let minSide=Infinity, minTop=Infinity, triangles=0;
  // Projection is valid over the whole span because this part of the route is straight.
  for(const d of [-40,40]) {
    const p=track.trackAt(bridge.s+d);
    assert(Math.abs((p.x-x)*rx+(p.z-z)*rz)<.01);
    assert(Math.abs(p.y-y)<.1);
  }
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    if (!(mesh instanceof Mesh)) return;
    const {position}=mesh.geometry.attributes;
    const p=new Vector3();
    for(let i=0;i<position.count;i+=3) {
      triangles++;
      let lo=Infinity,hi=-Infinity,bottom=Infinity;
      for(let j=0;j<3;j++) {
        p.fromBufferAttribute(position,i+j).applyMatrix4(mesh.matrixWorld);
        const l=(p.x-x)*rx+(p.z-z)*rz;
        lo=Math.min(lo,l);hi=Math.max(hi,l);bottom=Math.min(bottom,p.y-y);
      }
      for(const axis of axes) {
        const gap=Math.max(0,lo-axis,axis-hi);
        if (gap<2) minTop=Math.min(minTop,bottom);
        if (bottom<6.2) minSide=Math.min(minSide,gap);
      }
    }
  });
  console.log(route.id,triangles,minSide.toFixed(3),minTop.toFixed(3));
  assert(triangles>0 && minSide>2 && minTop>6.2 && isFinite(minTop));
  count++;
}
assert.equal(count,8);
