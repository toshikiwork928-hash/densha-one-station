import * as THREE from 'three';
// 2021 reference state. The plaza, platform, back-of-house line, and the
// station's seeded occupants are owned by buildStation. Work inside the
// existing 26 x 10 footprint and the previous shallow roof projection.
type Box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>void;
export function ishizuEntrance(box:Box,high:boolean,east:boolean,lite:boolean){
  const height=high?7.5:4.5, portal=high?3.22:3.13;
  const half=high?(east?2.23:3.65):(east?3.46:2.18);
  const center=high?(east?2.58:0):(east?0:-4.62);
  const start=center-half,end=center+half;
  const wall=high?0xdeddd6:0xe7e3db;
  const part=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>
    box(-17.2+x,y,z,w,h,d,color);
  // A real return, ceiling and floor allow the opening to read from the side.
  part(6.1,height/2,0,7.8,height,26,wall);
  for(const [a,b] of [[-13,start],[end,13]]){
    part(1.1,portal/2,(a+b)/2,2.2,portal,b-a,wall);
    part(-.035,.23,(a+b)/2,.07,.46,b-a,0x898880);
  }
  part(1.1,(height+portal)/2,0,2.2,height-portal,26,wall);
  part(2.18,portal/2,center,.06,portal,2*half,0x303238);
  part(1.1,portal-.05,center,2.2,.1,2*half,0x807f77);
  part(.86,.059,center,2.65,.116,2*half,0x908e83);
  for(const s of [-1,1]){
    part(1.1,portal/2,center+s*(half-.04),2.2,portal,.08,0xaaa89f);
    part(1.12,portal-.108,center+s*half*.58,1.28,.036,.11,0xf1eed7);
    part(2.11,1.45,center+s*half*.54,.1,2.56,half*.72,0x495154);
    part(2.02,1.45,center+s*half*.54,.09,2.62,.078,0x8d9493);
  }
  part(.88,.125,center+.71,2.6,.018,.3,0xe4b848);
  if(high){
    // The upper cladding is stepped and ribbed, with one recessed sash.
    part(5,7.6,0,10.25,.2,26.25,0x786760);
    if (east) {
      part(-.105,5.38,4.47,.21,4.32,10.8,0xd7d9d6);
      for(let z=-.72;z<9.8;z+=lite?1.23:.45)part(-.116,5.39,z,.224,4.26,.034,0xa5a7a5);
      part(-.14,3.22,center,.28,.15,half*2+.46,0x696761);
      for(const z of [-5.1,-3.7]){
        part(-.12,3.78,z,.225,.84,.79,0xadada3);
        for (let i=0;i<3;i++)part(-.12,1.79,z+i*.144,.084,3.33,.055,0x979898);
      }
      return center;
    }
    part(-.069,5.92,7.1,.135,3.06,11.8,0xc1bdb1);
    part(-.11,4.37,7.1,.23,.09,11.8,0x786c5e);
    part(-.06,5.4,-5.9,.12,4.29,14.2,0xeeeae2);
    part(-.092,7.59,7.1,.192,.14,11.9,0x814d3c);
    part(-.104,3.33,0,.225,.16,26,0xb6b8b4);
    for(let z=-12.75;z<13;z+=lite?1.3:.46)
      part(-.14,5.56,z,.024,3.79,.026,z<1.2?0xc0bdb7:0x9f998d);
  }else{
    part(5,4.57,0,10.6,.14,26.45,0x7a8083);
    part(-.26,4.41,0,.089,.22,26.37,0xd5d4ce);
    if(east){
      part(-.82,3.55,0,2.04,.21,8.63,0x859297);
      part(-1.85,3.53,0,.13,.22,8.65,0x566871);
      for(const z of [-4,4])part(-1.54,1.79,z,.19,3.4,.19,0xabaeaa);
      return center;
    }
    part(-.10,3.18,center,.51,.105,half*2+.37,0xa5a49a);
    for(const z of [-8.22,6.13])part(-.11,2.22,z,.127,4.44,.13,0xb6b6ac);
  }
  for(const z of high?[5.4]:[.4,4.4,9.56]){
    const y=high?6.23:2.06,d=high?2.37:3.14,h=high?1.07:1.62;
    part(-.191,y,z,.098,h+.21,d+.19,0x898883);
    part(-.246,y,z,.029,h,d,high?0x465364:0x809099);
    part(-.244,y-h/2-.055,z,.24,.095,d+.3,0xd4d2cd);
    for(let i=-1;i<=1;i++)part(-.289,y,z+i*d/4,.058,h,.057,0xc0bfbb);
    if(!lite&&!high)for(let i=-9;i<=9;i++)part(-.34,y,z+i*.15,.034,h,.024,0xafaead);
  }
  return center;
}

// One draw for the platform and its station building. The two soffit lamps
// illuminate the inset, not the track or the boarding slab. Vertex masks let
// us preserve the shared station finish, including its existing weathering.
export function entranceLight(mesh:THREE.Mesh,ground:number,center:number){
  const g:THREE.BufferGeometry=mesh.geometry;
  const ranges:{tag:string;first:number;count:number}[]=g.userData.partRanges;
  if(!ranges?.length)return;
  const mask=new Uint8Array(g.attributes.position.count);
  for(const part of ranges){
    if(part.tag==='entry'||part.tag==='lamp')mask.fill(part.tag==='lamp'?2:1,part.first,part.first+part.count);
  }
  g.setAttribute('doorway',new THREE.BufferAttribute(mask,1));
  const other=ranges.filter(r=>r.tag!=='entry'&&r.tag!=='lamp');
  if(other.length)g.userData.partRanges=other;
  else delete g.userData.partRanges;
  const base=mesh.material as THREE.MeshLambertMaterial;
  const mat=base.clone();
  const level={value:0}, point={value:new THREE.Vector3(16.2,ground+2.89,center)};
  mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'-doorway';
  mat.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    shader.uniforms.entryNight=level;
    shader.uniforms.entryPoint=point;
    shader.vertexShader='attribute float doorway; varying float vDoorway;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vDoorway = doorway;');
    shader.fragmentShader='uniform float entryNight; uniform vec3 entryPoint; varying float vDoorway;\n'+
      shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        if (vDoorway > .5) {
          vec3 dist=vec3(abs(vStationPos.x), vStationPos.yz) - entryPoint;
          dist.z *= .72;
          vec3 warm=vec3(1.,.887,.68) * (vDoorway>1.5 ? 1.2 : .72 / (1.+dot(dist,dist)*.69));
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(.041,.048,.071) + warm) * entryNight;
        }
      `);
  };
  mesh.material=mat;
  return (night:number,tunnel:number)=>{
    level.value=THREE.MathUtils.smoothstep(night,.38,1)*(1-THREE.MathUtils.clamp(tunnel,0,1));
  };
}
