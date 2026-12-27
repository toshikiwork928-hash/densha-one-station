import type {GameContext} from '../../core/context';
import * as THREE from 'three';
export const northStation=(name:string)=>['堺','七道','住ノ江','住吉大社','粉浜','岸里玉出','天下茶屋','新今宮','今宮戎','萩ノ茶屋'].includes(name);

export function northSlab(ctx:GameContext,mesh:THREE.Mesh<THREE.BoxGeometry>,length:number,hall=false){
  const m=new THREE.MeshLambertMaterial({name:'platform-slab',color:hall?0xbcb7ad:0xb3aea5});
  const dusk={value:0};
  ctx.events.on('frame',()=>{dusk.value=ctx.light.night});
  m.userData.northPaving=true;
  const offset=mesh.position.z;
  m.customProgramCacheKey=()=> 'north-slab-v1';
  m.onBeforeCompile=shader=>{
    shader.uniforms.lampDusk=dusk;
    shader.uniforms.canopy={value:[length/2,offset,hall?1:0]};
    shader.vertexShader='varying vec3 slabP;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n slabP=position;');
    shader.fragmentShader='uniform float lampDusk;uniform vec3 canopy;varying vec3 slabP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=slabP.xz+vec2(0.,canopy.y);
      float cover=mix(1.-smoothstep(canopy.x-1.,canopy.x+1.,abs(p.y)),1.,canopy.z);
      float shade=cover*(1.-smoothstep(1.2,3.65,abs(p.x+.45)));
      vec2 a=p*vec2(2.6,4.8);a.x+=.5*mod(floor(a.y),2.);
      vec2 d=abs(fract(a)-.5);
      float tileRandom=fract(sin(dot(floor(a),vec2(19.73,83.17)))*21841.);
      float detail=1.-smoothstep(.15,.67,fwidth(p.y)*4.8);
      float joints=smoothstep(.445,.49,max(d.x,d.y));
      float posts=length(vec2(p.x,mod(p.y+canopy.x+1.,10.)-5.));
      diffuseColor.rgb*=mix(vec3(1.1,1.09,1.05),vec3(.48,.53,.59),shade)
       *(1.+detail*((tileRandom-.5)*.32-.44*joints))*(1.-cover*.56*(1.-smoothstep(.12,.52,posts)));
      float rowZ=mod(p.y+canopy.x,16.)-8.;
      float pooled=length(vec2((abs(p.x)-.55)*1.82,rowZ*.87));
      diffuseColor.rgb*=1.-cover*.39*(1.-smoothstep(.1,.96,pooled));
      if(slabP.y<.735)diffuseColor.rgb*=.45+.23*smoothstep(-.64,.7,slabP.y);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float pool=1.-smoothstep(1.,6.,length(vec2(p.x*1.24,mod(p.y+canopy.x,10.)-5.)));
      totalEmissiveRadiance+=diffuseColor.rgb*lampDusk*cover*(.135+.25*pool)*vec3(.94,.99,1.);
    `);
  };
  mesh.material=m;
}

// Project the two spans into the river plane. Low-frequency reflections remain
// visible when the rendered width drops to 240 pixels.
export function yamatoWater(p:{x:number;z:number;rx:number;rz:number},reverse:boolean){
 const m=new THREE.MeshPhongMaterial({color:0x638185,shininess:42,specular:0x91a39b});
 m.customProgramCacheKey=()=> 'yamato-water-v1';
 m.onBeforeCompile=shader=>{
   const d=reverse?-1:1;
   shader.uniforms.riverFrame={value:[p.x,p.z,p.rx*d,p.rz*d]};
   shader.vertexShader='uniform vec4 riverFrame;varying vec2 channel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec2 pt=position.xz-riverFrame.xy;
    channel=vec2(dot(pt,riverFrame.zw),dot(pt,vec2(riverFrame.w,-riverFrame.z)));
   `);
   shader.fragmentShader='varying vec2 channel;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 q=channel;
    float wind=sin(q.x*.72+sin(q.y*3.4))+sin(q.x*.34+q.y*.86);
    float swell=sin(q.y*6.+wind*1.6)+sin(q.y*17.6+wind*3.6);
    float ripple=(1.-smoothstep(.03,.76,fwidth(q.y)))*swell;
    float shade=min(abs(q.x+wind*.41),abs(q.x-9.4+wind*.39));
    float sky=smoothstep(1.,9.,shade+.3*ripple);
    diffuseColor.rgb*=mix(vec3(.32,.43,.41),vec3(1.22,1.15,1.22),sky);
    diffuseColor.rgb*=1.+ripple*.065+wind*.051;
    diffuseColor.rgb+=vec3(.062)*smoothstep(1.58,2.,ripple)*smoothstep(-.3,.92,sin(q.x*2.72+q.y*1.68));
   `);
 };
 return m;
}

// Namba roof rows, columns and bench anchors in the terminal's own frame.
export function terminalPaving(base:THREE.MeshLambertMaterial,mid:number,start:number,roof:number){
 const m=base.clone();
 m.customProgramCacheKey=()=> 'namba-paving-v3';
 m.onBeforeCompile=shader=>{
   shader.uniforms.stationS={value:[mid,start,roof]};
   shader.vertexShader='varying vec2 hall;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n hall=position.xz;');
   shader.fragmentShader='uniform vec3 stationS;varying vec2 hall;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float s=stationS.x-hall.y;
     float z=abs(mod(s-9790.,20.)-10.);
     float dist=abs(mod(hall.x+6.,12.)-6.);
     if(hall.x < -18.) dist=abs(hall.x+22.7);
     if(hall.x > 66.) dist=abs(hall.x-70.7);
     float under=smoothstep(-2.,3.,s-stationS.z);
     float roofLight=smoothstep(1.7,3.9,dist)*(1.-smoothstep(5.7,8.6,z));
     float post=length(vec2(dist,z));
     float line=abs(mod(s-stationS.y-9.,30.)-15.);
     float seats=length(vec2(max(0.,dist-.62),max(0.,line-.64)));
     float benchAO=smoothstep(17.,22.,s-stationS.y)*(1.-smoothstep(207.,210.,s-stationS.y));
     float inlay=1.-smoothstep(.009,.013,abs(mod(dist+.16,.32)-.16));
     float grooves=1.-smoothstep(.008,.048,fwidth(dist));
     diffuseColor.rgb*=vec3(1.245,1.029,.836)*(1.-.21*grooves*inlay);
     diffuseColor.rgb*=mix(vec3(.94),vec3(.505,.54,.561)+.34*roofLight,under)
       *(1.-.64*(1.-smoothstep(.21,1.35,post)))
       *(1.-.58*benchAO*(1.-smoothstep(.1,.77,seats)));
   `);
 };
 return m;
}
