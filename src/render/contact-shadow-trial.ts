// Static contact approximation for the existing near-building shadow cards.
// This adds no scene pass, new geometry, or light. All train/signal materials,
// lighting, and the default standard/illustration modes stay unchanged.
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { onLight } from '../world/batch';
import { routeArchitecture } from './suwa-materials';

const TILE = 64;

function footprint() {
  const rgba = new Uint8Array(TILE*TILE*4);
  for (let y=0; y<TILE; y++) for (let x=0; x<TILE; x++) {
    const u=Math.abs((x+.5)/TILE*2-1), v=Math.abs((y+.5)/TILE*2-1);
    const corner=Math.hypot(Math.max(u-.66,0),Math.max(v-.66,0));
    const level=1-THREE.MathUtils.smoothstep(corner,.025,.30);
    const byte=Math.round(255*level), i=(y*TILE+x)*4;
    rgba[i]=rgba[i+1]=rgba[i+2]=byte; rgba[i+3]=255;
  }
  const texture=new THREE.DataTexture(rgba,TILE,TILE);
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true; texture.needsUpdate=true;
  texture.name='trial-building-contact-mask';
  return texture;
}

export function attachContactShadowTrial(ctx: GameContext) {
  if (!routeArchitecture(ctx)) return;
  const town=ctx.scene.getObjectByName('town');
  if (!town) return;
  const cards: {mesh:THREE.Mesh; base:THREE.MeshBasicMaterial}[]=[];
  for(const chunk of town.children) {
    if(!/^chunk-?\d+$/.test(chunk.name)) continue;
    for(const child of chunk.children) {
      const mesh=child as THREE.Mesh;
      const base=mesh.material as THREE.MeshBasicMaterial;
      if(mesh.isMesh && mesh.name==='shadow' && base?.isMeshBasicMaterial && base.userData.illustrationShadow)
        cards.push({mesh,base});
    }
  }
  if(!cards.length) return;
  const texture=footprint(), mat=cards[0].base.clone();
  mat.name='trial-building-contact';
  mat.userData={};
  mat.alphaMap=texture;
  mat.color.setHex(0x29313e);
  mat.opacity=0;
  const strength=()=> {
    const day=1-ctx.light.night;
    const soft = ctx.renderer.shadowMap.enabled ? .68 : 1;
    const snow=ctx.envState.weather==='snow'?1-.55*ctx.envState.intensity:1;
    mat.opacity=(.10+.105*day)*soft*snow*(1-ctx.light.tunnel);
  };
  onLight(ctx,strength);
  // Quality and weather can change without a large change in the night factor.
  ctx.events.on('envChange',strength);
  const setEnabled=(on:boolean)=> {
    for(const {mesh,base} of cards) mesh.material=on?mat:base;
    if(on)strength();
  };
  if (import.meta.env.DEV) (window as any).__contactShadowTrial={
    setEnabled,
    data: { chunks:cards.length, triangles:cards.reduce((n,{mesh})=>n+(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3,0), textureBytes:texture.image.data.length }
  };
  return {setEnabled};
}
