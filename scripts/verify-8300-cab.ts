// 8300系の端面テクスチャ・標識灯・連結面を検証。
import assert from 'node:assert/strict';
import { Vector3, type BufferGeometry } from 'three';
import { undercarShadow8300 } from '../src/world/trains/c8300';
import { SECTION_8300, setback8300, skirtWidth8300 } from '../src/world/trains/c8300-shell';
import { Y0 } from '../src/world/trains/common';
import { buildCommuterCar, paintCommuterFace, HW, MARKER_8300 } from '../src/world/trains/commuter';

const words: string[] = [];
const paint = {fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, rect() {}, roundRect() {},
  fill() {}, fillText(s: string) { words.push(s); }, createLinearGradient: () => ({addColorStop() {}})};
Object.assign(globalThis, {document:{createElement:()=>({getContext:()=>paint})}});
paintCommuterFace('new');
assert.deepEqual(words,['8360'], '車番以外のロゴ・文字は前面に描かない');

const vertices = (g: BufferGeometry) => {
  const p = g.getAttribute('position');
  return Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i));
};
const reflected = (p: Vector3) => new Vector3(-p.x,p.y,p.z);
const eq = (a: Vector3,b: Vector3)=>a.distanceToSquared(b)<1e-10;
for (const length of [19.5,20]) {
  const z = -length / 2;
  const car=buildCommuterCar('new','head',length,false,[]);
  const face=vertices(car.face!), body=vertices(car.shell);
  const normal=(g:BufferGeometry,i:number)=>new Vector3().fromBufferAttribute(g.getAttribute('normal'),i);
  const rim=body.map((p,i)=>({p,i})).filter(({p})=>p.z<z+.57);
  assert(rim.length>=25 && rim.every(({p,i})=>face.some((f,j)=>eq(p,f)&&eq(normal(car.shell,i),normal(car.face!,j)))),
    '隅柱と側面の座標・法線を揃える');
  for(const side of [1,-1]) {
    const seam=face.map((p,i)=>({p,i})).filter(({p})=>Math.abs(p.y-Y0)<1e-6 && p.x*side>.68 && p.z<z+.57);
    assert(seam.length>=40 && seam.every(({p,i})=>seam.some(({p:q,i:j})=>i!==j && eq(p,q) && eq(normal(car.face!,i),normal(car.face!,j)))),
      '左右の頬からスカートへ、上縁と下縁の座標・法線を一致させる');
  }
  assert(face.filter(p=>p.y<Y0-.04).every(p=>Math.abs(p.x)>.61),'中央の連結器開口を保つ');
  const [w0,y0]=SECTION_8300[0], [w1,y1]=SECTION_8300[1], dy=.0001;
  assert(Math.abs((skirtWidth8300(y0)-skirtWidth8300(y0-dy))/dy-(w1-w0)/(y1-y0))<.0001,'裾の外側の接線を揃える');
  assert.equal(skirtWidth8300(Y0),w0);
  console.log('連続面を検証', {length, sideVertices:rim.length, triangles:car.face!.getIndex()!.count/3});
  assert(face.some(p=>Math.abs(p.x)>1.17&&p.z>z+.10), '外側の肩が扉より後退する');
  assert(face.some(p=>Math.abs(p.x)<.3&&p.y<1.17&&p.z>z+.05), '前面の裾が絞られている');
  for(const geo of [car.shell,car.face!,car.paint,car.head!,car.led!,car.led2!,car.marks!.l,car.marks!.r]) {
    for(const attr of Object.values(geo.attributes)) assert(Array.from(attr.array).every(Number.isFinite),'非有限の頂点属性がある');
    geo.computeBoundingSphere();
    assert(Number.isFinite(geo.boundingSphere?.radius));
  }
  for(const p of [...vertices(car.led!),...vertices(car.led2!)]) assert(p.z<z+setback8300(p.x,p.y)-.008, '行先表示を曲面の手前に置く');
  assert(face.every((p,i)=>Math.abs(car.face!.getAttribute('uv').getX(i)-(HW-p.x)/(2*HW))<1e-5), '面の中央とUVを揃える');
  const mkL=vertices(car.marks!.l), mkR=vertices(car.marks!.r);
  assert(mkL.length>12 && mkL.every(p=>mkR.some(q=>eq(reflected(p),q))), '青帯の標識灯は左右対称');
  assert(mkL.every(p=>p.y>=1.58 && p.y<=2 && Math.abs(p.y-MARKER_8300.y)<.056), '標識灯は青帯の内側');
  assert(vertices(car.led!).every(p=>vertices(car.led2!).some(q=>eq(reflected(p),q))));
  assert(vertices(car.head!).every(p=>p.y>3.43 && p.y<3.65 && Math.abs(p.x)<.36), '上部の黒い灯具箱に前照灯が収まる');
  assert(car.glows.length===2 && eq(car.glows[0], reflected(car.glows[1])));
  assert(!car.tail, '標識灯と別に尾灯を二重に描かない');
  assert(vertices(car.paint).every(p=>p.z>=z-.26), '連結面を越えない');
}
const mid=buildCommuterCar('new','mid',19.5,false,[]);
assert(!mid.face && !mid.head && !mid.marks);
const shadow=undercarShadow8300(), other=undercarShadow8300();
assert.equal(shadow.geometry,other.geometry);
assert.equal(shadow.material,other.material);
assert(!shadow.material.depthWrite && shadow.material.transparent);
const colors=shadow.geometry.getAttribute('color');
assert.equal(colors.itemSize,4);
assert.equal(colors.getW(0),0);
assert(colors.getW(Math.floor(colors.count/2))>.6);
console.log('8300系：車番のみ、中央と側面の継ぎ目、銀の貫通扉の両側の灯具、連結面を確認。');
