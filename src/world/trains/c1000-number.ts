// 紺の直書き。数字1の上下に飾りを付けない。0はほぼ円、2・3・5は横長。
// 1002・1502・1031の現車写真を見比べ、平面の各数字を個別に作図。
import * as THREE from 'three';
import { canvasTexture, cv } from './common';
import { HALF_1000, frontNumber1000, layout1000, numberHeight1000 } from './c1000-layout';
import { commuterMetalSetback } from './modern-continuous-shell';

function digit(ctx: CanvasRenderingContext2D, n: string) {
  ctx.beginPath();
  const oval = (y: number, rx: number, ry: number) => {
    ctx.moveTo(24+rx,y);
    ctx.ellipse(24,y,rx,ry,0,0,Math.PI*2);
  };
  switch (n) {
    case '0': oval(24,17.7,18); break;
    case '1': ctx.moveTo(24,3); ctx.lineTo(24,45); break;
    case '2':
      ctx.moveTo(7,17); ctx.bezierCurveTo(7,2,41,1,41,15);
      ctx.bezierCurveTo(41,27,8,26,7,42); ctx.lineTo(44,42); break;
    case '3':
      ctx.moveTo(7,15); ctx.bezierCurveTo(8,1,40,3,40,14);
      ctx.bezierCurveTo(40,21,34,23,20,23); ctx.bezierCurveTo(35,23,42,25,42,32);
      ctx.bezierCurveTo(42,45,9,46,6,32); break;
    case '5':
      ctx.moveTo(42,6); ctx.lineTo(10,6); ctx.lineTo(8,25);
      ctx.bezierCurveTo(17,16,42,17,42,30); ctx.bezierCurveTo(42,45,9,46,6,33); break;
    case '6':
      ctx.moveTo(39,12); ctx.bezierCurveTo(28,0,6,5,6,25);
      ctx.bezierCurveTo(6,34,10,42,24,42); ctx.bezierCurveTo(46,42,47,20,25,20);
      ctx.bezierCurveTo(15,20,10,23,6,28); break;
    case '7':
      ctx.moveTo(5,6); ctx.lineTo(42,6); ctx.bezierCurveTo(32,18,24,29,21,45); break;
    case '8': oval(14.5,15.4,8.5); oval(32.5,18,9.5); break;
    default: throw new Error('Unsupported 1000 series digit '+n);
  }
  ctx.stroke();
}

type Paints = Map<string,THREE.MeshStandardMaterial>;
const sides: Paints = new Map();
const fronts = new WeakMap<THREE.MeshStandardMaterial, Paints>();

// 雨の夜にも白い塗装が青帯より暗くならないよう、前面と同じ環境反射で照らす。
// 行先表示のような発光は持たせない。側面の紺文字は別の塗装として扱う。
export function sync1000NumberReflections(face?: THREE.MeshStandardMaterial) {
  if (face) fronts.get(face)?.forEach(paint => { paint.envMapIntensity = face.envMapIntensity; });
}

function ink(number: string, face?: THREE.MeshStandardMaterial) {
  const front = !!face;
  let materials = sides;
  if (face) {
    materials = fronts.get(face) ?? new Map();
    fronts.set(face, materials);
  }
  let material = materials.get(number);
  if (!material) {
    const [canvas,ctx]=cv(256,64);
    ctx.lineWidth=front ? 6 : 7.3;
    ctx.lineJoin='round';
    ctx.strokeStyle=front?'#fbfcfc':'#172e63';
    // 字詰め後のインクの外接矩形を合わせる。片側が「1」のときの余白を
    // 固定幅のまま残すと、山側と海側で中心が反対へ約1pxずつずれる。
    // 1101は2010年の両側写真で20〜21px相当。1102や両端だけが1の1031とは字間が違う。
    const [inset, first, rest] = number === '1101' ? [28,42,55]
      : number.startsWith('11') ? [17,44,56] : [number.endsWith('1') ? 20 : 10,56,56];
    ctx.translate(inset,8);
    for (const [i,n] of [...number].entries()) {
      digit(ctx,n);
      ctx.translate(i ? rest : first,0);
    }
    material=new THREE.MeshStandardMaterial({map:canvasTexture(canvas,true),transparent:true,
      depthWrite:false,alphaTest:.016,roughness:.5,metalness:.05,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    if (face) {
      material.envMap = face.envMap;
      material.envMapIntensity = face.envMapIntensity;
    }
    materials.set(number,material);
  }
  return material;
}

const side = new THREE.PlaneGeometry();
let front: THREE.BufferGeometry | undefined;
function blueBand() {
  if(front)return front;
  // 番号の幅の範囲だけを細分。前面の曲率を使い、端の浮きと顔全体の二重描画を避ける。
  const f=frontNumber1000;
  const g=new THREE.PlaneGeometry(f.width*256/216,f.height*64/42,12,2).rotateY(Math.PI).translate(f.x,f.y,0);
  const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++) p.setZ(i,commuterMetalSetback('1000',p.getX(i),p.getY(i))-.005);
  g.computeVertexNormals();
  return front=g;
}

export function add1000Number(body:THREE.Group, length:number, number:string, face?:THREE.MeshStandardMaterial) {
  const mark=layout1000(length,!!face);
  for (const s of [-1,1]) {
    const mesh=new THREE.Mesh(side,ink(number));
    mesh.name='1000-number-side-'+number;
    mesh.scale.set(mark.numberWidth*256/216,.125*64/42,1);
    mesh.position.set(s*(HALF_1000+.003),numberHeight1000,mark.number);
    mesh.rotation.y=s*Math.PI/2;
    body.add(mesh);
  }
  if(face) {
    const mesh=new THREE.Mesh(blueBand(),ink(number,face));
    mesh.name='1000-number-front-'+number;
    mesh.position.z=-length/2;
    body.add(mesh);
  }
}
