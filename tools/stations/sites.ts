import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../../src/core/context';
import plans from '../../src/world/field/station-pilot.json';

// Interior prisms exclude the old street below, rail deck above and the
// outside face of the neighbouring mall's stair. Local heights face up.
const rooms = {
  七道: [
    ['approach',-20.9,-19.73,.16,6.82,.175,2.31],
    ['ticket hall',-19.43,-10.81,-2.78,9.44,.19,6.39],
    ['south wall',-19.43,-7.95,9.61,14.88,.19,6.36],
    ['lower stairs',-10.71,2.15,-3.02,3.02,.31,7.46],
    ['stairs',-.68,.68,3.04,9.31,5.72,7.46],
    ['escalator',-.68,.68,-9.05,-3.04,5.72,7.46],
  ],
  蛸地蔵: [
    ['east access',8.74,12.36,73.22,99.57,.21,4.14],
    ['west access',-12.36,-8.74,73.22,99.57,.21,4.14],
    ['annex',-15.49,-12.77,87.31,94.39,.21,3.25],
    ['west gate',-17.63,-8.76,99.81,104.42,.21,3.27],
    ['west office',-17.63,-12.34,94.63,99.81,.21,4.23],
    ['east gate',8.77,14.53,95.56,104.44,.21,3.04],
    ['west porch',-18.72,-8.79,104.67,108.93,.21,2.27],
    ['east porch',8.79,14.98,104.68,108.93,.21,2.27],
  ],
} as const;

export function sites(ctx:GameContext){
  checkRooms(ctx,rooms,plans);
}

type Volumes=Record<string,readonly (readonly [string,number,number,number,number,number,number])[]>;
export function checkRooms(ctx:GameContext,rooms:Volumes,plans:Record<string,{ground:number}>){
  ctx.scene.updateMatrixWorld(true);
  const stations=(Object.keys(rooms) as (keyof typeof rooms)[]).filter(name=>ctx.route.stations.some(s=>s.name===name));
  assert(stations.length,'Use a route with a pilot station');
  for(const name of stations){
    const model=ctx.scene.getObjectByName('StationPilot_'+name);
    assert(model,name+' missing');
    const inv=model.matrixWorld.clone().invert(),h=plans[name].ground;
    const bounds=new THREE.Box3();
    const volumes=rooms[name].map(([label,x0,x1,z0,z1,y0,y1])=>{
      const box=new THREE.Box3(new THREE.Vector3(x0,y0+h,z0),new THREE.Vector3(x1,y1+h,z1));
      bounds.union(box);
      return {box,label};
    });
    let checked=0;
    const hits=new Set<string>(),m=new THREE.Matrix4(),box=new THREE.Box3(),tri=new THREE.Triangle();
    ctx.scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh) || o.parent===model || o.userData.boardingReference) return;
      const g=o.geometry, pos=g.attributes.position;
      if(!pos)return;
      if(!g.boundingBox)g.computeBoundingBox();
      const world=inv.clone().multiply(o.matrixWorld);
      for(let i=0;i<(o instanceof THREE.InstancedMesh?o.count:1);i++){
        if(o instanceof THREE.InstancedMesh){o.getMatrixAt(i,m);m.premultiply(world);}
        else m.copy(world);
        if(!box.copy(g.boundingBox!).applyMatrix4(m).intersectsBox(bounds))continue;
        checked++;
        const index=g.index, count=index?.count??pos.count;
        const set=(v:THREE.Vector3,j:number)=>v.fromBufferAttribute(pos,index?index.getX(j):j).applyMatrix4(m);
        for(let j=0;j<count;j+=3){
          set(tri.a,j);set(tri.b,j+1);set(tri.c,j+2);
          box.setFromPoints([tri.a,tri.b,tri.c]);
          if(!bounds.intersectsBox(box))continue;
          for(const v of volumes){
            if(!v.box.intersectsBox(box)||!v.box.intersectsTriangle(tri))continue;
            const centre=box.getCenter(new THREE.Vector3());
            const x=centre.x.toFixed(2),z=centre.z.toFixed(2),y=(centre.y-h).toFixed(2);
            hits.add([v.label,o.parent?.name,o.name,o.material.name,x,z,y].join(' '));
          }
        }
      }
    });
    console.log(JSON.stringify({id:ctx.route.id,name,volumes:volumes.length,checked,hits:hits.size,sample:[...hits].slice(0,8)}));
    assert(checked>0);
    assert(!hits.size,name+' station entrance intersects the surrounding scene');
  }
}
