import { southName,releaseRanges } from './south-scope';
import { rinkuMask } from './rinku-ground';
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { groundFinish } from '../ground-finish';

// Hamadera Atlas coordinates in glTF (V is reversed). Fold at each tile
// boundary so the gravel / render do not jump between neighbouring UV cells.
export function fieldSkin(ctx:GameContext, material:THREE.Material, atlas:THREE.Texture,
                          kind:'earth'|'ridge'|'water'|'street'|'steel'|'render'|'rail'|'bed'|'ties') {
  const before=material.onBeforeCompile, key=material.customProgramCacheKey();
  const mask=kind==='earth'?rinkuMask(ctx):undefined;
  // Shared materials span the entire line. Clip at the two station limits
  // and fade inwards so no unreviewed segment inherits the new treatment.
  const ranges=ctx.route.stations.every(s=>southName(s.name))?[]:releaseRanges(ctx.route);
  const dusk={value:0};
  const head=new THREE.Vector3(),axis=new THREE.Vector3();
  if(kind==='rail'||kind==='bed'||kind==='ties')
    ctx.events.on('frame',({titleHead})=>{
      dusk.value=ctx.light.night;
      if(!dusk.value)return;
      const q=titleHead??ctx.state.train.s;
      head.copy(ctx.track.pathAt(q,0,0));
      axis.copy(ctx.track.pathAt(q+22,0,0)).sub(head).normalize();
    });
  material.customProgramCacheKey=()=>key+'-south-4-'+kind+(mask?'-junction':'')+'-bounds'+ranges.length;
  material.onBeforeCompile=(s,r)=>{
    before.call(material,s,r);
    Object.assign(s.uniforms,{fieldAtlas:{value:atlas},fieldGrain:{value:groundFinish()},fieldNight:dusk});
    s.vertexShader='varying vec3 fieldPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 fieldLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        fieldLocal=instanceMatrix*fieldLocal;
      #endif
      fieldPos=(modelMatrix*fieldLocal).xyz;
    `);
    s.fragmentShader=`
      uniform sampler2D fieldAtlas,fieldGrain;
      uniform float fieldNight;
      varying vec3 fieldPos;
      float grainAt(vec2 q){return texture2D(fieldGrain,q).g-.93;}
      float panel(vec2 q,vec2 cell){
        vec2 mirror=abs(fract(q*.5)*2.-1.);
        vec2 uv=(cell+.042+.916*mirror)*.25;
        return textureGrad(fieldAtlas,uv,dFdx(q)*.229,dFdy(q)*.229).g;
      }
    `+s.fragmentShader;
    const limits=ranges.map((range,i)=>{
      const a=ctx.track.trackAt(range.from),b=ctx.track.trackAt(range.to);
      const start='releaseStart'+i,end='releaseEnd'+i,radius='releaseRadius'+i;
      s.uniforms[start]={value:new THREE.Vector4(a.x,a.z,a.rz,-a.rx)};
      s.uniforms[end]={value:new THREE.Vector4(b.x,b.z,-b.rz,b.rx)};
      s.uniforms[radius]={value:range.to-range.from+350};
      s.fragmentShader=`uniform float ${radius}; uniform vec4 ${start},${end};\n`+s.fragmentShader;
      return `
        zone=max(zone,smoothstep(0.,20.,min(dot(fieldPos.xz-${start}.xy,${start}.zw),
                 dot(fieldPos.xz-${end}.xy,${end}.zw)))*
                 (1.-smoothstep(${radius}-100.,${radius},distance(fieldPos.xz,${start}.xy))));
      `;
    });
    if(mask){
      Object.assign(s.uniforms,{deckCover:{value:mask.texture},deckOrigin:{value:mask.origin}});
      s.fragmentShader='uniform sampler2D deckCover; uniform vec2 deckOrigin;\n'+s.fragmentShader;
    }
    const terrain=`
      vec2 q=fieldPos.xz+fieldPos.y*vec2(.6,-.8);
      float largePatch=grainAt(q*.0061);
      float leaf=grainAt(q*.042)+.55*grainAt(q*.117);
      float soil=panel(q*.29,vec2(1.,1.));
      diffuseColor.rgb*=clamp(.98+2.7*largePatch+2.5*leaf+.54*(soil-.66),.48,1.43);
      diffuseColor.r+=diffuseColor.g*(largePatch+leaf)*.86;
    `;
    const finishes={
      earth:terrain+(mask?`
        vec2 coverUV=(fieldPos.xz-deckOrigin)/512.;
        vec2 edgeUV=abs(coverUV-.5);
        float fadeUV=1.-smoothstep(.39,.49,max(edgeUV.x,edgeUV.y));
        vec2 deckRG=textureLod(deckCover,coverUV,1.45).rg;
        vec2 feetRG=textureLod(deckCover,coverUV,0.).rg;
        float contact=feetRG.r-feetRG.g;
        float greenPatch=smoothstep(-.035,.044,largePatch+leaf*.7)*(1.-deckRG.r);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.93,.89,.82),vec3(.58,.82,.44),greenPatch),fadeUV);
        diffuseColor.rgb*=1.-fadeUV*(.44*deckRG.r+.36*contact);
      `:''),
      ridge:terrain+`
        diffuseColor.rgb*=vec3(.85,.91,.91)*clamp(.97+4.*grainAt(q*.02)+2.7*leaf,.62,1.35);
      `,
      street:`
        vec2 q=fieldPos.xz;
        diffuseColor.rgb*=clamp(.98+1.4*grainAt(q*.027)+.5*(panel(q*.22,vec2(0.,0.))-.75),.69,1.21);
      `,
      water:`
        vec2 q=fieldPos.xz;
        float ripple=grainAt(q*vec2(.023,.28))+grainAt(q.yx*vec2(.164,.012)+q*.03);
        float swell=grainAt(q*vec2(.009,.032));
        float glint=1.-smoothstep(.05,.5,length(fwidth(q)));
        diffuseColor.rgb*=clamp(1.+ripple*2.8+swell*2.1,.61,1.49);
        diffuseColor.rgb+=vec3(.23,.31,.33)*smoothstep(.04,.108,ripple)*glint;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.43,.48),.32*pow(1.-abs(normalize(vViewPosition).y),6.));
      `,
      steel:`
        vec2 q=vec2(fieldPos.x+fieldPos.z,fieldPos.y+.16*fieldPos.x);
        diffuseColor.rgb*=.79+.27*panel(q*.46,vec2(2.,1.))+1.6*grainAt(q*.08);
      `,
      render:`
        vec2 q=vec2(fieldPos.x+fieldPos.z,fieldPos.y+.11*fieldPos.z);
        diffuseColor.rgb*=.50+.54*panel(q*.19,vec2(3.,3.))+grainAt(q*.08);
      `,
      rail:'',bed:'',ties:''
    };
    const boundary=limits.length?'float zone=0.;'+limits.join(''):'float zone=1.;';
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+boundary+'vec3 existingField=diffuseColor.rgb;'+finishes[kind]+
      'diffuseColor.rgb=mix(existingField,diffuseColor.rgb,zone);');
    if(kind==='rail'||kind==='bed'||kind==='ties'){
      // Low beam follows the train nose. Camera pans cannot illuminate another line.
      Object.assign(s.uniforms,{southHead:{value:head},southAxis:{value:axis}});
      s.fragmentShader='uniform vec3 southHead,southAxis;\n'+s.fragmentShader;
      const strength=kind==='rail'?'(.057+.54*smoothstep(.18,.69,vRailHead))':kind==='bed'?'.19':'.134';
      s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 offsetHead=fieldPos-southHead;
        float forwardHead=dot(offsetHead,southAxis);
        float crossHead=length(offsetHead-southAxis*forwardHead);
        float spread=2.2+.108*max(0.,forwardHead);
        float beam=smoothstep(-3.,2.,forwardHead)*(1.-smoothstep(.36*spread,spread,crossHead));
        beam*=1.-smoothstep(15.,104.,forwardHead);
        float ambient=.025*(1.-smoothstep(15.,90.,length(offsetHead)));
        totalEmissiveRadiance+=zone*fieldNight*vec3(.91,.96,1.)*diffuseColor.rgb*${strength}*(ambient+beam*.94);
      `);
    }
  };
}
