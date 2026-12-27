// Independent homogeneous clip-space test for every omitted triangle.
// Uses actual geometries in the game context. No copying the production
// bounding-box algorithm or assuming a particular order of the rails.
import assert from 'node:assert/strict';
import {Frustum,Matrix4,Vector4} from 'three';

export function rangeTest(c,canonical){
  const meshes=[];
  c.scene.traverse(o=>{
    if(o.isMesh&&!o.isInstancedMesh&&Object.hasOwn(o,'onBeforeRender')&&o.geometry.index&&
       o.geometry.attributes.color&&(o.material.name==='running-rails'||o.material.isMeshLambertMaterial))meshes.push(o);
  });
  const main=c.camera,original=main.clone(),other=main.clone();
  const frustum=new Frustum(),vp=new Matrix4(),clip=new Matrix4(),p=new Vector4();
  let input=0,removed=0,views=0,unused=0;
  function test(cam,enabled){
    views++;
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    for(const o of meshes){
      if(!frustum.intersectsObject(o))continue;
      const g=o.geometry,mat=o.material,pos=g.attributes.position;
      const count=g.index.count,before={...g.drawRange};
      o.onBeforeRender({},c.scene,cam,g,mat,null);
      const {start,count:len}=g.drawRange;
      o.onAfterRender({},c.scene,cam,g,mat,null);
      assert.deepEqual(g.drawRange,before);
      if(!enabled){assert.equal(len,Infinity);continue}
      input+=count/3;
      if(len===Infinity)continue;
      assert(start%3===0&&len%3===0&&start+len<=count);
      if(!len)unused++;
      removed+=(count-len)/3;
      clip.multiplyMatrices(vp,o.matrixWorld);
      const masks=new Uint8Array(pos.count);
      function mask(i){
        const v=g.index.getX(i);
        if(masks[v])return masks[v]-1;
        const {x,y,z,w}=p.set(pos.getX(v),pos.getY(v),pos.getZ(v),1).applyMatrix4(clip);
        const value=(x < -w ? 1:0)|(x > w ? 2:0)|(y < -w ? 4:0)|(y > w ? 8:0)|
                    (z < -w ? 16:0)|(z > w ? 32:0);
        masks[v]=value+1;
        return value;
      }
      for(let i=0;i<count;i+=3){
        if(i>=start&&i<start+len)continue;
        if(!(mask(i)&mask(i+1)&mask(i+2)))throw Error('partly visible rail triangle '+[views,o.id,i]);
      }
    }
  }
  try{
    for(const s of [8420,8510,8680,9040,9280,9490,9630,9775,9910,9990]){
      for(const [side,h,ds,aspect] of [[0,2.7,56,1100/650],[4,5.2,-56,393/798],
                                    [-18,96,70,844/390],[13,140,-60,320/690]]){
        main.near=.1;main.far=5000;main.aspect=aspect;main.fov=h>50?50:58;
        main.position.copy(canonical.track.at(s,side,h));
        main.lookAt(canonical.track.at(s+ds,6,1.65));
        main.updateProjectionMatrix();main.updateMatrixWorld(true);
        test(main,true);
      }
    }
    test(other.copy(main),false);
    main.position.copy(canonical.track.at(7100,7,6));
    main.lookAt(canonical.track.at(7340,3,2));main.updateMatrixWorld(true);
    test(main,false);
  }finally{main.copy(original)}
  assert(meshes.length>10&&removed>100000&&unused>0);
  return {meshes:meshes.length,views,input,removed,unused};
}
