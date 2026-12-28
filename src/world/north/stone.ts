import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { turnoutGrid } from './ties';
import { yardLight } from './yard-light';

// One repeating 3.2 m square. Neighbouring beds share the same aggregate.
// Jittered centres with varying weights give a mixture of long fractured
// stones, chips and fines. Darken the contact line, not the whole face.
let cached: THREE.DataTexture | undefined;
export function crushedStone() {
  if (cached) return cached;
  const size=384, n=49, pixels=new Uint8Array(size*size*4);
  let seed=148691;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const chips=Array.from({length:n*n},()=>{
    const a=rand()*6.283;
    return {x:.055+.89*rand(),y:.052+.896*rand(),s:.69+rand()*.62,
      dx:Math.cos(a),dy:Math.sin(a),albedo:74+125*rand(),tint:rand()-.5};
  });
  const byte=(x:number)=>Math.max(0,Math.min(255,Math.round(x)));
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const u=x/size*n, v=y/size*n;
    let first=Infinity,second=Infinity,dx=0,dy=0,stone=chips[0];
    for (let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)
      for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
        const c=chips[((j+n)%n)*n+(i+n)%n];
        const p=u-i-c.x, q=v-j-c.y;
        const a=p*c.dx+q*c.dy, b=q*c.dx-p*c.dy;
        const d=(.66*a*a+1.13*b*b+.12*Math.abs(a*b))*c.s;
        if (d<first) {second=first;first=d;dx=a;dy=b;stone=c;}
        else if(d<second)second=d;
      }
    const edge=Math.min(1,(Math.sqrt(second)-Math.sqrt(first))*4.93);
    const ridge=(dx+.41*dy>0?1:-1)*(17+16*stone.dy);
    const light=(stone.albedo+ridge+dy*23+36*(rand()-.5))*(.43+edge*.57);
    const oxide=stone.tint*24;
    const i=4*(x+y*size);
    pixels[i]=byte(light+oxide);pixels[i+1]=byte(light);
    pixels[i+2]=byte(light-oxide*.76+6);pixels[i+3]=255;
  }
  cached=new THREE.DataTexture(pixels,size,size);
  cached.name='namba-crushed-stone';
  cached.wrapS=cached.wrapT=THREE.RepeatWrapping;
  cached.generateMipmaps=true;
  cached.minFilter=THREE.LinearMipmapLinearFilter;
  cached.magFilter=THREE.LinearFilter;
  cached.anisotropy=8;
  cached.needsUpdate=true;
  return cached;
}

// The original track strips can be kilometres long, including through
// services. Blend in by chainage in the existing metre-based UVs, keeping
// the original river lighting, night headlamp and the rest of the line.
export function bedFinish(ctx:GameContext, mat: THREE.Material, origin: number, scale: number, south: number, direction: number) {
  const before=mat.onBeforeCompile, key=mat.customProgramCacheKey();
  const rock=crushedStone();
  const light=yardLight(ctx);
  mat.customProgramCacheKey=()=>key+'|namba-stone|osaka-south';
  mat.onBeforeCompile=(s,renderer)=>{
    before.call(mat,s,renderer);
    s.uniforms.aggregate={value:rock};
    s.uniforms.yardLight=light;
    s.uniforms.southFrame={value:new THREE.Vector2(south,direction)};
    s.uniforms.yardFrame={value:new THREE.Vector2(origin,scale)};
    s.fragmentShader='uniform sampler2D aggregate; uniform vec2 yardFrame, southFrame; uniform float yardLight;\n'+s.fragmentShader.replace(
      '#include <map_fragment>',`
        #ifdef USE_MAP
          float alongYard=9300.+(vMapUv.y*3.2-yardFrame.x)*yardFrame.y;
          float nearYard=smoothstep(8400.,8440.,alongYard)*(1.-smoothstep(10032.,10055.,alongYard));
          float osakaS=3210.+(vMapUv.y*3.2-southFrame.x)*southFrame.y;
          float osaka=smoothstep(3210.,3256.,osakaS)*(1.-smoothstep(8390.,8440.,osakaS));
          vec4 grainSample=texture2D(aggregate,vMapUv);
          diffuseColor*=mix(texture2D(map,vMapUv),grainSample,max(nearYard,osaka));
          // Contact shadows under timber and rust running off the rail.
          // Only apply to an actual track strip, not the space between.
          float alongTie=(alongYard-${turnoutGrid.from}.0)/${turnoutGrid.pitch.toFixed(7)};
          float fan=smoothstep(0.,8.,alongTie)*(1.-smoothstep(${turnoutGrid.steps-7}.0,${turnoutGrid.steps}.0,alongTie));
          float offRail=abs(vMapUv.x*3.2-2.3);
          float tie=1.-smoothstep(.129,.312,abs(fract(alongTie)-.5)*.65);
          float edge=1.-smoothstep(.91,1.21,offRail);
          float oxide=1.-smoothstep(.025,.338,abs(offRail-.535));
          float iron=1.-smoothstep(.018,.188,abs(offRail-.535));
          diffuseColor.rgb*=1.-osaka*(vec3(.082,.183,.238)*oxide+vec3(.13,.18,.21)*iron+.087*edge);
          float sharp=1.-smoothstep(.33,1.24,fwidth(alongTie));
          diffuseColor.rgb*=1.-fan*(vec3(.353*tie*edge*sharp)+vec3(.117,.304,.367)*oxide);

        #endif
      `).replace('#include <opaque_fragment>',`
        #ifdef USE_MAP
          outgoingLight += diffuseColor.rgb*vec3(1.,.93,.85)*yardLight*osaka;
          float indoorBed=smoothstep(9752.,9776.,alongYard)*(1.-smoothstep(10025.,10050.,alongYard));
          float openBed=smoothstep(9300.,9352.,alongYard)*(1.-smoothstep(9752.,9776.,alongYard));
          outgoingLight += diffuseColor.rgb*vec3(1.,.896,.812)*yardLight*openBed;
          outgoingLight += diffuseColor.rgb*vec3(.117,.104,.09)*indoorBed;
        #endif
        #include <opaque_fragment>
      `);
  };
}
