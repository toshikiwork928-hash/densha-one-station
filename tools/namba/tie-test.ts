// Independent geometry check. Project every omitted triangle into each
// sampled view, including points on the street and above the crossing.
import assert from 'node:assert/strict';
import {DoubleSide,Matrix4,OrthographicCamera,PerspectiveCamera,Vector3} from 'three';

export function testTies(scene,canonical){
  const camera=new PerspectiveCamera();
  const map=new OrthographicCamera();
  const eyes=[];
  for(const start of [8530,9390,9560,9720,9940]){
    for(const [d,l,z] of [[0,0,2.64],[-15,3.1,3.14],[31,12,8],[22,120,61],
      [-15,-89,174],[18,13,-11.46],[11,-26,-8.3],[121,19,1.6],[1,0,.35],[-1,12,.16]]){
      eyes.push(canonical.track.at(start+d,l,z));
    }
  }
  const m=new Matrix4(), a=new Vector3(),b=a.clone(),c=a.clone(),ray=a.clone();
  let groups=0,instances=0,total=0,rejected=0;
  const geometries=new Set<number>();
  scene.traverse((o:any)=>{
    if(!['nmb-long-ties','nmb-JR-ties'].includes(o.name))return;
    groups++;instances+=o.count;
    const g=o.geometry,orig=g.index,mat=o.material,position=g.attributes.position;
    geometries.add(orig.count);
    o.onBeforeRender({},scene,map,g,mat,null);
    assert.equal(g.index,orig);
    o.onBeforeRender({},scene,camera,g,{side:DoubleSide},null);
    assert.equal(g.index,orig);
    for(const eye of eyes){
      camera.position.copy(eye);
      camera.updateMatrixWorld();
      o.onBeforeRender({},scene,camera,g,mat,null);
      const visible=new Set();
      for(let i=0;i<g.index.count;i+=3)visible.add([0,1,2].map(j=>g.index.getX(i+j)).join(','));
      total+=o.count*orig.count/3;
      for(let i=0;i<orig.count;i+=3){
        const ids=[0,1,2].map(j=>orig.getX(i+j));
        if(visible.has(ids.join(',')))continue;
        for(let j=0;j<o.count;j++){
          o.getMatrixAt(j,m);m.premultiply(o.matrixWorld);
          a.fromBufferAttribute(position,ids[0]).applyMatrix4(m);
          b.fromBufferAttribute(position,ids[1]).applyMatrix4(m);
          c.fromBufferAttribute(position,ids[2]).applyMatrix4(m);
          const facing=b.sub(a).cross(c.sub(a)).normalize().dot(ray.subVectors(eye,a));
          if(!(facing<0))throw new Error('front triangle removed '+JSON.stringify({eye,i,j,facing}));
          rejected++;
        }
      }
      o.onAfterRender({},scene,camera,g,mat,null);
      assert.equal(g.index,orig);
    }
  });
  assert(groups>5&&instances>5000&&rejected>0);
  return {groups,instances,indices:[...geometries],views:eyes.length,total,rejected};
}
