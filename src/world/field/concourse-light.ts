import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { onLight } from '../batch';
import { stationFinish } from '../station-finish';

// One exposure for the concrete, tactile paving, edge stripe and joints.
// Use the Hamadera station finish and the ordinary dusk transition. No
// additive light cards over painted surfaces, no dependence on train position.
export function concourseLight(ctx:GameContext,covered:boolean,slab:boolean){
  const material=stationFinish(new THREE.MeshLambertMaterial(slab?
    {name:'platform-slab',color:covered?0xb8b9b4:0xb6b2a9}:
    {vertexColors:true}),slab?'platform':'shell');
  return washPlatform(ctx,covered,material,slab?'floor':'fixtures');
}

export function washPlatform(ctx:GameContext,covered:boolean,material:THREE.MeshLambertMaterial,part:string){
  material.userData.concourse=true;
  const dusk={value:0};
  onLight(ctx,night=>{dusk.value=night});
  const finish=material.onBeforeCompile;
  material.customProgramCacheKey=()=>`terminal-platform-${covered}-${part}`;
  material.onBeforeCompile=(shader,renderer)=>{
    finish.call(material,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace(/\bbroad\b/g,"concourseBroad");
    shader.uniforms.platformDusk=dusk;
    shader.fragmentShader='uniform float platformDusk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Mixed ambient and strip lighting. Preserve vertex pigment and AO.
      float roofLight=${covered?'mix(.86,.74,platformDusk)':'mix(.33,.49,platformDusk)'};
      float contribution=${covered?'mix(.54,.91,platformDusk)':'platformDusk*.87'};
      float horizontalFace=smoothstep(.3,.93,normalize(vStationNormal).y);
      vec3 fill=diffuseColor.rgb*vec3(1.,.984,.946)*roofLight*(.68+.32*horizontalFace);
      outgoingLight=mix(outgoingLight,fill,contribution);
      #include <opaque_fragment>`);
  };
  return material;
}
