import * as THREE from 'three';
import { basePart, M, P, type GeoBatch } from '../batch';

// 真横写真の冷房外形を270px=1.30mで測定。
// 上辺はほぼ直線、上端1.27m・裾1.34m・高さ約0.33m。
// 丸い屋根でも立方体でもなく、端板だけをわずかに傾けた低い台形。
const outline = new THREE.Shape();
outline.moveTo(-.67,.016);outline.lineTo(-.637,.325);
outline.lineTo(.637,.325);outline.lineTo(.67,.016);outline.closePath();
const cover = basePart(new THREE.ExtrudeGeometry(outline,{depth:1.30,bevelEnabled:true,bevelSegments:1,bevelSize:.006,bevelThickness:.006,curveSegments:1})
  .rotateY(Math.PI/2).translate(-.65,0,0));

export function add7100Cooler(b:GeoBatch,z:number,roof:number) {
  b.add('paint',P.box,M(0,roof-.023,z,0,1.39,.104,1.40),0xaeb2b2);
  b.add('paint',cover,M(0,roof,z),0xc7cac9);
  for(const s of [-1,1]) {
    // 外周枠、中央の点検蓋、左右二つの吸排気口。写真では長手の端まで開口しない。
    b.add('paint',P.box,M(s*.658,roof+.17,z,0,.009,.249,.35),0xb5b9ba);
    b.add('paint',P.box,M(s*.665,roof+.17,z,0,.009,.231,.326),0xc2c6c7);
    for(const centre of [-.373,.373]){
      b.add('paint',P.box,M(s*.658,roof+.168,z+centre,0,.012,.26,.395),0x767c7e);
      b.add('paint',P.box,M(s*.666,roof+.17,z+centre,0,.008,.241,.374),0x272a2e);
      // 微細な縦方向の金網を板ポリゴンで表現。実際の画角では暗い面に見える。
      for(let j=-6;j<=6;j++) {
        const x=s*.672,y=roof+.17,zz=z+centre+j*.026;
        const a=[x,y-.113,zz-.002],c=[x,y+.113,zz+.002],u=[x,y+.113,zz-.002],v=[x,y-.113,zz+.002];
        const pts=s>0?[a,u,c,a,c,v]:[a,c,u,a,v,c];
        b.addTris('paint',pts.flat(),0x44494e);
      }
      b.add('paint',P.box,M(s*.676,roof+.17,z+centre,0,.016,.25,.022),0xc1c5c4);
    }
  }
}
