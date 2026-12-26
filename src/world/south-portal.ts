import * as THREE from 'three';
import { GeoBatch, M, P } from './batch';

// Face z=.8, with fourteen straight segments matching the actual bore profile.
export function kyoshiRing(group: THREE.Group, c:number, r:number, spring:number, long:boolean) {
  const b=new GeoBatch(), angle=Math.PI/14, stone=long?0x968779:0x999d96;
  const radius=r*Math.cos(angle/2)+.26;
  for(let i=0;i<14;i++){
    const a=(i+.5)*angle;
    b.add('body',P.box,M(c+radius*Math.cos(a),spring+radius*Math.sin(a),.885,0,
      .52,2*(radius-.26)*Math.tan(angle/2)-.018,.19,0,a),i%3===0?stone:0xb5b2a5);
  }
  for(const side of [-1,1]){
    const x=c+side*(r+.26);
    for(let j=0;j<6;j++) b.add('body',P.box,M(x,(j+.5)*spring/6,.885,0,.52,spring/6-.012,.19),j%2?stone:0xb0ac9f);
    b.add('body',P.box,M(x,spring,.95,0,.74,.16,.32),0x75756e);
    b.add('body',P.box,M(c+side*7.55,4.65,.86,0,.44,9.36,.24),stone);
    b.add('body',P.box,M(c+side*7.55,.54,.97,0,.78,1.16,.43),0x6f726a);
  }
  b.add('body',P.box,M(c,spring+r+1.77,.9,0,17,.26,.27),0x767871);
  b.build({body:new THREE.MeshLambertMaterial({vertexColors:true})},group);
}
