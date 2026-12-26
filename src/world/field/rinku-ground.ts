import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import type { Section } from '../viaduct-profile';

// Contact mask only, sampled in the existing Hamadera ground shader. All
// inputs are world coordinates, including the inverted airport course.
const masks=new WeakMap<THREE.Scene,ReturnType<typeof makeMask>>();
function makeMask(x:number,z:number) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const g=canvas.getContext('2d')!;
  const texture=new THREE.CanvasTexture(canvas);
  texture.flipY=false;
  const origin=new THREE.Vector2(x-256,z-256);
  g.translate(-origin.x,-origin.y);
  g.fillStyle='#fff';
  return {origin,texture,g};
}
export function rinkuMask(ctx:GameContext){
  const station=ctx.route.stations.find(s=>s.name==='りんくうタウン');
  if(!station||!ctx.route.airportBridge)return;
  const s=(station.platform.from+station.platform.to)/2;
  const p=ctx.track.at(s+(ctx.route.airportBridge.islandAtStart?-425:425),2,0);
  const mask=makeMask(p.x,p.z);
  masks.set(ctx.scene,mask);
  return mask;
}
export function shadeRoad(ctx:GameContext,a:Section,b:Section){
  const mask=masks.get(ctx.scene);
  if(!mask)return;
  const {g,origin}=mask;
  if(Math.abs(a.x-origin.x-256)>320||Math.abs(a.z-origin.y-256)>320)return;
  g.beginPath();
  for(const [p,k] of [[a,1],[a,-1],[b,-1],[b,1]] as const)
    g.lineTo(p.x+k*p.radius*p.nx,p.z+k*p.radius*p.nz);
  g.closePath();g.fill();
}
export function shadeFoot(ctx:GameContext,x:number,z:number){
  const mask=masks.get(ctx.scene);
  if(!mask)return;
  const g=mask.g;
  const grad=g.createRadialGradient(x,z,1.3,x,z,4.2);
  grad.addColorStop(0,'#f00');grad.addColorStop(1,'rgba(255,0,0,0)');
  g.save();g.fillStyle=grad;g.fillRect(x-5,z-5,10,10);g.restore();
}
