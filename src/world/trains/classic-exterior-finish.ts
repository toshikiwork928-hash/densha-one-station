// Low-frequency, original sky/trackside environment. The painted 7100 and
// restored 7169 catch a broad enamel highlight; 6300's bare folded stainless
// retains a sharper response. No reflective scenery is captured per frame.
import * as T from 'three';
import { canvasTexture, cv } from './common';

let env:T.Texture|undefined;
export function classicExteriorEnv(){
  if(env)return env;
  const [canvas,c]=cv(512,256);
  const ramp=c.createLinearGradient(0,0,0,256);
  for(const [stop,color] of [[0,'#a9bccd'],[.21,'#c0cdd9'],[.36,'#e4e8e7'],[.46,'#f0efea'],
    [.485,'#bdc6c5'],[.50,'#707776'],[.56,'#6c675d'],[.68,'#474744'],[1,'#262625']] as const)ramp.addColorStop(stop,color);
  c.fillStyle=ramp;c.fillRect(0,0,512,256);
  for(let i=0;i<24;i++){
    const x=i*512/24,h=4+(i*13)%19;
    c.fillStyle=['#99978c','#7b8385','#666a69','#a4a299'][i%4];
    c.fillRect(x,129-h,23,h+8);
    c.fillStyle='rgba(50,58,59,.37)';
    for(let j=0;j<3;j++)c.fillRect(x+3+j*6,132-h,2,h*.82);
    if(i%3===0){
      c.fillStyle='#5f6464';c.fillRect(x+4,93,1.7,38);c.fillRect(x,99,14,1.2);
    }
  }
  c.fillStyle='rgba(66,80,85,.35)';
  c.fillRect(0,99,512,1);c.fillRect(0,106,512,.70);
  env=canvasTexture(canvas,true);env.mapping=T.EquirectangularReflectionMapping;
  env.name='classic-stock-exterior-original';
  return env;
}
type Surface='steel'|'restore'|'enamel';
export function isClassicTrain(kind:string):boolean{
  return kind==='commuter-old'||kind==='commuter-7100-restored'||kind==='commuter-6300';
}
export function classicFinish(surface:Surface){
  // Existing reflection masks own the difference between glass, blue/orange
  // paint and bare fluted steel. Preserve that map; only qualify its light.
  return surface==='steel' ? {strength:.82,clearcoat:.21,coatRoughness:.22,trimMetal:.31}
    : surface==='restore' ? {strength:.57,clearcoat:.48,coatRoughness:.26,trimMetal:.15}
    : {strength:.62,clearcoat:.37,coatRoughness:.23,trimMetal:.16};
}

const foot=new Map<number,T.BufferGeometry>();
const shadowMat=new T.MeshBasicMaterial({
  color:0x12120e,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,
});
export function classicTrackShadow(length:number){
  let geometry=foot.get(length);
  if(!geometry){
    const xs=[-1.80,-1.52,-1.25,-.98,-.66,0,.66,.98,1.25,1.52,1.80];
    const h=length/2, zs=[-h,-h+.4,-h+1.50,-h+2.50,-h+3.68,-h+4.7,0,h-4.7,h-3.68,h-2.50,h-1.50,h-.4,h];
    const p:number[]=[],rgba:number[]=[], ix:number[]=[];
    for(let r=0;r<zs.length;r++)for(let k=0;k<xs.length;k++){
      const x=xs[k], z=zs[r];
      const middle=1-T.MathUtils.smoothstep(Math.abs(x),.53,1.80);
      const end=1-T.MathUtils.smoothstep(Math.abs(z),h-1.37,h);
      const axles=Math.exp(-((Math.abs(Math.abs(z)-(h-2.6))-1.05)**2)/.23);
      p.push(x,.014,z);rgba.push(1,1,1,middle*end*(.35+.21*axles));
      if(r&&k){const q=r*xs.length+k;ix.push(q-xs.length-1,q-1,q-xs.length,q-xs.length,q-1,q);}
    }
    geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    geometry.setIndex(ix);foot.set(length,geometry);
  }
  const m=new T.Mesh(geometry,shadowMat);
  m.name='classic-underfloor-contact';m.userData.noShadow=true;m.renderOrder=-1;
  return m;
}
