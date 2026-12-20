// 車両の反射用にだけ使う小さなパノラマ。空・架線・線路わきの明暗を生成する。
// 車体ごとにシーンを再描画せず、視線と車体の向きでハイライトが移る。
import * as THREE from 'three';
import { cv, canvasTexture } from './common';

let reflection: THREE.Texture | undefined;

export function exteriorReflection8300() {
  if (reflection) return reflection;
  const [canvas,g] = cv(1024,512);
  const sky=g.createLinearGradient(0,0,0,512);
  for(const [stop,col] of [[0,'#bfd2e1'],[.27,'#d4dfeb'],[.42,'#f7f7f3'],[.48,'#bac2c4'],
    [.5,'#5c6060'],[.56,'#837c70'],[.66,'#554f48'],[.84,'#343231'],[1,'#191a19']] as const)
    sky.addColorStop(stop,col);
  g.fillStyle=sky; g.fillRect(0,0,1024,512);
  // 低い住宅と、離れた集合住宅。窓は明るい面と黒い面を交互に置く。
  const colors=['#585c5e','#94938b','#b8b5a8','#6a6864','#8c8881'];
  for(let i=0;i<32;i++) {
    const x=i*32, roof=248-(i*13%19)-(i%7<2?34:4);
    g.fillStyle=colors[(i*11)%5]; g.fillRect(x,roof,32,282-roof);
    g.fillStyle='#464945'; g.fillRect(x,roof-2,32,3);
    for(let floor=roof+6;floor<263;floor+=13) {
      for(let j=0;j<3;j++) {
        g.fillStyle=(floor+j+i)%5===0?'#c8cbc4':'#303a40';
        g.fillRect(x+3+10*j,floor,7,8);
      }
      g.fillStyle='#cbc7c0'; g.fillRect(x,floor+9,32,1);
    }
  }
  g.strokeStyle='#48525a'; g.lineWidth=1.1;
  for(let i=0;i<8;i++) {
    const x=i*128;
    g.fillStyle='#444b4b'; g.fillRect(x,152,3.2,142); g.fillRect(x-16,170,34,2.4);
    for(const y of [161,169,184,204]) {
      g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+64,y+15,x+128,y); g.stroke();
    }
  }
  g.fillStyle='#aca59a';
  for(const y of [290,295,329,369]) g.fillRect(0,y,1024,2);
  reflection=canvasTexture(canvas,true);
  reflection.name='8300-overcast-reflections';
  reflection.mapping=THREE.EquirectangularReflectionMapping;
  return reflection;
}
