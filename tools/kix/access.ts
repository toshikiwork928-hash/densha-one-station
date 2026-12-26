// Resolve a road against the actual strip meshes. Use metres on the down frame.
import {strict as assert} from 'node:assert';
import * as THREE from 'three';
import type {GameContext} from '../../src/core/context';
import {buildKixStation} from '../../src/world/kix-station';
import {nearestS} from '../../src/world/structures';
import {KIX_BOX} from '../../src/world/kix-covered';
import {getTerrain} from '../../src/world/terrain';

export function checkKixAccess(ctx:GameContext){
  buildKixStation(ctx);
  const road:THREE.Mesh[]=[];
  ctx.scene.traverse(m=>{if(m instanceof THREE.Mesh&&m.name==='KixParkingAccess')road.push(m)});
  assert.equal(road.length,7);
  const sta=ctx.route.stations.find(s=>s.name==='関西空港')!;
  const sc=(sta.platform.from+sta.platform.to)/2, mid=sc+(KIX_BOX.from+KIX_BOX.to)/2;
  const terrain=getTerrain(ctx);
  let points=0,minimum=Infinity,limit=Infinity,endGap=0;
  for(const mesh of road){
    const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index!;
    const get=(i:number)=>new THREE.Vector3().fromBufferAttribute(pos,idx.getX(i));
    for(let i=0;i<idx.count;i+=3){
      const a=get(i),b=get(i+1),c=get(i+2);
      const n=Math.ceil(Math.max(a.distanceTo(b),a.distanceTo(c),b.distanceTo(c))*2);
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const p=a.clone().multiplyScalar(1-(j+k)/n).addScaledVector(b,j/n).addScaledVector(c,k/n);
        const {s,lat}=nearestS(ctx,p,mid),t=ctx.track.trackAt(s),h=p.y-t.y;
        points++;
        if(mesh===road[0]&&Math.abs(lat-2)<6){
          minimum=Math.min(minimum,h-7.5);
          assert(h>7.5,'parking road through roof');
        }
        if(Math.abs(lat-2)<5.2)limit=Math.min(limit,h);
        if(Math.abs(s-sc-KIX_BOX.from)<=1||Math.abs(s-sc-KIX_BOX.to)<=1)
          assert(Math.abs(lat-2)>6.6,'road through portal');
        if(mesh===road[0]&&(s<sc+KIX_BOX.from-161||s>sc+KIX_BOX.to+197))
          endGap=Math.max(endGap,Math.abs(p.y-terrain.terrainY(s,lat)));
      }
    }
  }
  assert(limit>KIX_BOX.ceiling&&endGap<.2&&Number.isFinite(minimum));
  console.log(JSON.stringify({points,minimum,limit,endGap}));
}
