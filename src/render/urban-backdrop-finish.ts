// 既存の都市遠景だけを軽量なオリジナル材質で描く。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { lineOf } from '../route';
import { mobileDisplay } from '../env/settings';

/** 本線・空港線で、既存の都市遠景が生成されるコースだけ。 */
export function urbanBackdropFinish(ctx: GameContext): boolean {
  const line = lineOf(ctx.route.id)?.id;
  return typeof document !== 'undefined' && (line === 'shiokaze' || line === 'airport');
}

const tileW=128,tileH=128, cols=4, rows=2;
const atlases=new WeakMap<GameContext,THREE.CanvasTexture>();
function atlas(ctx: GameContext): THREE.CanvasTexture {
  const cached=atlases.get(ctx); if(cached)return cached;
  const c=document.createElement('canvas'); c.width=cols*tileW;c.height=rows*tileH;
  const g=c.getContext('2d')!;
  const rnd=(x:number)=>{const p=Math.sin(x*12.47+4.51)*43758.5453;return p-Math.floor(p);};
  const palettes=[
    ['#e0ded5','#b1b7b9','#6d818a','#435d70'],['#cfd1cf','#b5bcba','#72878b','#486475'],
    ['#eadfca','#b4a99a','#929f9c','#5b6c75'],['#c3d0d2','#a7b2b1','#70828e','#4a657a'],
    ['#dbd4c9','#a39d94','#a0a7a3','#616e78'],['#e5dfd1','#c6bcab','#798f99','#40596a'],
    ['#fdfdfd','#fdfdfd','#fdfdfd','#fdfdfd'],['#fdfdfd','#fdfdfd','#fdfdfd','#fdfdfd'],
  ];
  for(let k=0;k<8;k++){
    const x=k%cols*tileW,y=Math.floor(k/cols)*tileH,[base,belt,glazing,deep]=palettes[k];
    g.save();g.translate(x,y);
    g.fillStyle=base;g.fillRect(0,0,128,128);
    if(k<6) {
      const nx=[7,5,5,8,4,6][k], ny=[9,12,7,13,6,9][k];
      const sx=113/nx,sy=112/ny;
      g.fillStyle=belt;g.fillRect(4,5,120,3);g.fillRect(4,120,120,3);
      for(let r=0;r<ny;r++){
        const yy=8+r*sy;
        if(k===1||k===3){g.fillStyle=belt;g.fillRect(7,yy+sy*.72,113,1.4);}
        for(let col=0;col<nx;col++){
          const left=7+col*sx, r0=rnd(200*k+r*17+col*157), windowW=sx*(k===3?.87:k===4?.53:.72), windowH=sy*(k===2?.57:.69);
          g.fillStyle=deep;g.globalAlpha=.68;g.fillRect(left+1.2,yy+.85,windowW+.9,windowH+.8);
          const gloss=g.createLinearGradient(left,yy,left,yy+windowH);
          gloss.addColorStop(0,r0>.65?'#a9b9c0':glazing);gloss.addColorStop(1,r0>.55?glazing:deep);
          g.globalAlpha=.92;g.fillStyle=gloss;g.fillRect(left+1.7,yy+1,windowW,windowH);
          if(k===0||k===3){g.globalAlpha=.63;g.fillStyle=belt;g.fillRect(left+windowW*.54,yy+1,0.9,windowH);}
          g.globalAlpha=1;
        }
      }
    }
    g.restore();
  }
  // タッチ端末で窓の細線を過剰に描かない。UVは割合なので小さくしても同じ。
  const tiny=mobileDisplay()?document.createElement('canvas'):null;
  if(tiny){
    tiny.width=c.width/2;tiny.height=c.height/2;
    tiny.getContext('2d')!.drawImage(c,0,0,tiny.width,tiny.height);
  }
  const t=new THREE.CanvasTexture(tiny??c);
  t.name=tiny?'distant-use-facades-256':'distant-use-facades-512';
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;
  atlases.set(ctx,t);
  return t;
}
export function distantTile(k:number): readonly [number,number,number,number] {
  const x=(k%cols)*tileW,y=Math.floor(k/cols)*tileH,p=4;
  return [(x+p)/(cols*tileW),1-(y+tileH-p)/(rows*tileH),(x+tileW-p)/(cols*tileW),1-(y+p)/(rows*tileH)];
}
export function distantFacadeKind(h:number,w:number,d:number,along:number):number {
  const tag=Math.abs(Math.round(along*.17+11*w+5*d))%3;
  return h>55?(tag===0?1:3):h>34?(tag===0?0:5):(tag===0?4:2);
}

export function distantCityMaterial(ctx: GameContext, enabled:boolean):THREE.MeshLambertMaterial {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,map:enabled?atlas(ctx):null});
  if(!enabled)return mat;
  mat.name='distant-city-facades';
  // 霧と空は元の環境色を読むだけ。小さな窓は遠くなるほど消える。
  mat.customProgramCacheKey=()=> 'distant-city-facades-r1';
  const horizon={value:ctx.env.fog.color};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uDistantHorizon=horizon;
    shader.vertexShader='varying float vDistantUp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vDistantUp = abs(inverseTransformDirection(normalize(transformedNormal),viewMatrix).y);
    `);
    shader.fragmentShader='varying float vDistantUp; uniform vec3 uDistantHorizon;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 skin=texture2D(map,vMapUv).rgb;
        float facadeShade=(1.0-smoothstep(.35,.75,vDistantUp)) * (1.0-smoothstep(495.0,1440.0,length(vViewPosition)));
        diffuseColor.rgb *= mix(vec3(1.0),mix(vec3(.42),skin,.69)*1.26,facadeShade*.76);
      #endif
    `).replace('#include <opaque_fragment>',`
      float cityAir=smoothstep(410.0,1620.0,length(vViewPosition))*.19;
      outgoingLight=mix(outgoingLight,uDistantHorizon*.55,cityAir);
      #include <opaque_fragment>
    `);
  };
  return mat;
}
