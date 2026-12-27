import * as THREE from 'three';

// A small patch around a chair. Windblown chips lie outside the steel
// head and are sunk into the same bed as the sleeper. A single instance
// stream follows the camera. The surface texture remains when culled.
export function ballastChips(light:boolean) {
  const pos:number[]=[],rgb:number[]=[];
  const color=new THREE.Color();
  let seed=14253;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const patch=[[-.391,.204],[-.22,.225],[-.165,-.208],[-.301,-.252],
               [.164,.22],[.352,-.199],[.447,.199],[.442,-.257],[.267,-.26],[.31,.197]];
  for(const [x,z] of patch.slice(0,light?5:10)){
    const a=.021+.019*random(),d=.02+.019*random(),h=.012+.016*random();
    const top=[x+a*(random()-.5),h,z+d*(random()-.5)];
    const cut=[top[0]+a*.51,h*.69,top[2]+d*.27];
    const ring=Array.from({length:5},(_,j)=>{
      const t=(j+random()*.43)*1.256637;
      return [x+Math.cos(t)*a*(.7+random()*.53),-.014,z+Math.sin(t)*d*(.8+random()*.45)];
    });
    color.setHex([0x78655a,0x605754,0x5d5b5a,0x8d8680,0x615958,0x827876][Math.floor(random()*6)]);
    for(let i=0;i<5;i++){
      pos.push(...ring[i],...(i===4||i===0?cut:top),...ring[(i+1)%5]);
      const v=.82+.35*random();
      for(const f of [.66,v,.66])rgb.push(color.r*f,color.g*f,color.b*f);
    }
    pos.push(...ring[1],...cut,...top,...ring[4],...top,...cut);
    for(const f of [.77,.95,1,.66,.795,.85])rgb.push(color.r*f,color.g*f,color.b*f);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  const mesh=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({vertexColors:true}),light?300:660);
  mesh.name='nmb-faceted-grit';mesh.userData.noShadow=true;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;mesh.visible=false;
  return mesh;
}
