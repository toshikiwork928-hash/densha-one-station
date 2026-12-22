// 元の車体メッシュ・材質を作り替えず、車番だけを薄い共有テクスチャに分離する。
import * as THREE from 'three';
import { FONT } from '../../core/config';
import { canvasTexture,cv,Y0 } from './common';
import { BODY_HALF_7100 } from './c7100-cab';

const sidePlate=new THREE.PlaneGeometry(1,1), materials=new Map<string,THREE.MeshBasicMaterial>();
function numberInk(no:string,style:'front'|'side'|'restored-side'){
  const front=style==='front';
  const k=style+':'+no;
  const known=materials.get(k); if(known)return known;
  const [img,g]=front?cv(256,256):cv(128,32);
  g.textAlign='center';g.textBaseline='middle';
  if(front){
    g.fillStyle='#f4f5f4';g.font=`600 ${Math.round(.17/(3.84-Y0)*img.height)}px ${FONT}`;
    g.fillText(no,img.width*.5,(3.84-1.83)/(3.84-Y0)*img.height);
  }else{
    g.fillStyle=style==='restored-side'?'#f4f3e9':'#293b70';
    g.font='600 24px Arial, sans-serif';g.fillText(no,64,16);
  }
  const mat=new THREE.MeshBasicMaterial({map:canvasTexture(img,true),transparent:true,depthWrite:false,
    polygonOffset:front,polygonOffsetFactor:-1,polygonOffsetUnits:-2,alphaTest:.04});
  materials.set(k,mat);
  return mat;
}
export function addFleet7100Number(body:THREE.Group,number:string,bodyFace?:THREE.BufferGeometry,restored?:{length:number;head:boolean}){
  // 7169/7170 and 7893/7894 have two cream-white marks on each side.
  // Head fractions are measured from the cab end; mid-car fractions follow the door bays.
  // Reference: RailFile.jp's side views, photographed 11 February 2025.
  const fractions=restored ? (restored.head?[-.198,.265]:[-.253,.210]) : [0];
  for(const d of [-1,1])for(const f of fractions){
    const side=new THREE.Mesh(sidePlate,numberInk(number,restored?'restored-side':'side'));
    side.name='7100-number-side-'+number;side.position.set(d*(BODY_HALF_7100+.005),restored?1.61:1.48,f*(restored?.length??0));
    side.rotation.y=d*Math.PI/2;side.scale.set(restored ? 1.38 : .57,restored ? .385 : .128,1);
    body.add(side);
  }
  if(!bodyFace)return;
  // 既存の面とUVをそのまま共有するので、傾き・曲率や前面表示器は変えない。
  const overlay=new THREE.Mesh(bodyFace,numberInk(number,'front'));
  overlay.name='7100-number-front-'+number;
  body.add(overlay);
}
