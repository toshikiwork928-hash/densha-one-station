import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { southAtlas } from './south';
import { fieldSkin } from './south-finish';
import { stationFinish } from '../station-finish';

// Existing concrete only. Leave the track, signs, daylight slots and
// luminous fittings on their own materials. Coordinates follow the down frame.
export function kixFinish(ctx:GameContext,centre:number,m:THREE.MeshLambertMaterial) {
  stationFinish(m,'shell');
  const atlas=southAtlas(ctx);
  if(!atlas)return m;
  fieldSkin(ctx,m,atlas,'render');
  const base=m.onBeforeCompile;
  const p=ctx.track.trackAt(centre);
  m.customProgramCacheKey=()=> 'south-kix-panel-1';
  m.onBeforeCompile=(shader,renderer)=>{
    base.call(m,shader,renderer);
    shader.uniforms.kixCentre={value:new THREE.Vector3(p.x,p.y,p.z)};
    shader.uniforms.kixRight={value:new THREE.Vector2(p.rx,p.rz)};
    shader.fragmentShader=`
      uniform vec3 kixCentre;
      uniform vec2 kixRight;
      float kixSeam(float q,float interval,float radius){
        float d=abs(fract(q/interval+.5)-.5)*interval;
        float pixel=max(.002,fwidth(q));
        return (1.-smoothstep(radius,radius+pixel,d))*(1.-smoothstep(radius*2.,radius*10.,pixel));
      }
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 deltaK=fieldPos-kixCentre;
      float alongK=dot(deltaK.xz,vec2(kixRight.y,-kixRight.x));
      float latK=dot(deltaK.xz,kixRight);
      float wallK=min(abs(latK+17.),abs(latK-26.));
      float spanK=min(abs(latK+.6),abs(latK-14.6));
      float belowK=1.-smoothstep(0.,1.,deltaK.y);
      float roofK=smoothstep(4.9,5.1,deltaK.y);
      float edgeK=1.-smoothstep(0.,1.3,wallK);
      float innerK=smoothstep(-184.,-180.,alongK);
      // 8 m openings, 12 m concrete piers and 3 m suspended ribs.
      float jointK=kixSeam(alongK+180.,2.,.018);
      float lampK=1.-smoothstep(.08,2.85,abs(spanK-2.82));
      float pierK=kixSeam(alongK+104.25,12.,.46)*(1.-smoothstep(.75,3.1,abs(latK-7.)));
      float ribK=kixSeam(alongK+107.5,3.,.11)*(1.-smoothstep(2.8,3.,spanK));
      float paneK=kixSeam(alongK+179.55,8.,.46);
      float claddingK=kixSeam(deltaK.y-.35,1.,.027);
      float coverK=1.-smoothstep(.01,.65,abs(deltaK.y-6.8));
      float scaleK=.87-.19*jointK-.32*edgeK-.38*pierK-.20*ribK*roofK;
      scaleK-=edgeK*(.25*claddingK+.09*paneK);
      scaleK-=belowK*(.16+.18*edgeK);
      scaleK-=.13*coverK;
      scaleK+=roofK*lampK*.38;
      vec3 tintK=mix(vec3(1.),vec3(.71,.84,.94),coverK*.84+belowK*.72);
      vec3 shadeK=mix(vec3(1.),tintK*clamp(scaleK,.21,1.17),innerK);
      diffuseColor.rgb*=shadeK;
      totalEmissiveRadiance=totalEmissiveRadiance*shadeK+vec3(.12,.108,.086)*lampK*roofK*innerK;
    `);
  };
  return m;
}
