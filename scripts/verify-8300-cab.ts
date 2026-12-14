// 8300系の端面テクスチャ・標識灯・連結面を検証。
import assert from 'node:assert/strict';
import { Vector3, type BufferGeometry } from 'three';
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
  assert(body.filter(x=>Math.abs(x.z-z)<1e-5).every(x=>face.some(f=>eq(x,f))), '側面と端面を揃える');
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
console.log('8300系：車番のみ、中央と側面の継ぎ目、銀の貫通扉の両側の灯具、連結面を確認。');
