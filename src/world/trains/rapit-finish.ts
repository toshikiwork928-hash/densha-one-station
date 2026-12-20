import * as THREE from 'three';
import { canvasTexture, cv } from './common';

// A small original reflection map shared only by the 50000 series.
// The existing indoor lighting rig made the curved panes and the whole roof look white.
let reflection:THREE.Texture|undefined;
export function rapitFinish(glass:THREE.MeshStandardMaterial) {
  if(!reflection) {
    const [canvas,c]=cv(1024,512);
    const sky=c.createLinearGradient(0,0,0,512);
    for(const [f,col] of [[0,'#364962'],[.27,'#6a829a'],[.42,'#aec0d1'],[.482,'#d5dfeb'],[.5,'#656c73'],[.6,'#383a40'],[1,'#101725']] as const)sky.addColorStop(f,col);
    c.fillStyle=sky;c.fillRect(0,0,1024,512);
    for(let i=0;i<32;i++) {
      const x=i*32,y=251-((i*7)%17)-(i%7===0?27:0);
      c.fillStyle=['#4d5866','#7b828b','#364351','#6a7075'][i%4];
      c.fillRect(x,y,32,278-y);
      c.fillStyle='#303842';c.fillRect(x,y,32,2);
      for(let r=y+5;r<264;r+=9)for(let j=0;j<3;j++) {
        c.fillStyle=(i+j)%4===0?'#a2a9af':'#232d3c';
        c.fillRect(x+2+j*10,r,7,5);
      }
    }
    for(let i=0;i<8;i++){
      const x=i*128;
      c.fillStyle='#343f49';c.fillRect(x,153,3,134);c.fillRect(x-12,162,26,2);
      for(const y of [161,169,197]) {
        c.strokeStyle='#4d5966';c.lineWidth=1.3;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+64,y+24,x+128,y);c.stroke();
      }
    }
    c.fillStyle='#70777b';c.fillRect(0,283,1024,3);c.fillRect(0,298,1024,2);
    reflection=canvasTexture(canvas,true);
    reflection.mapping=THREE.EquirectangularReflectionMapping;
    reflection.name='rapit-clearcoat';
  }
  glass.color.setHex(0xffffff);glass.vertexColors=true;glass.roughness=.12;
  glass.transparent=true;glass.opacity=.49;glass.depthWrite=false;
  glass.metalness=.095;glass.envMap=reflection;glass.emissive.setHex(0x454d59);
  return reflection;
}
