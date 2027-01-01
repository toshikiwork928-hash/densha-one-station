import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import type { TrainKind } from '../../src/route/types';
import type { TrainCar } from '../../src/world/train-models';
import { formationVariants } from '../../src/route/formation-kinds';
import { applyPlayerVehicles, playerVehicleOptions, selectedFormation, selectedVehicleKind } from '../../src/route/player-vehicles';
import { selectableServices, serviceOf } from '../../src/route/service';
import { hashSeed, scheduledConsist } from '../../src/route/oncoming-stops';
import { front7169ForRoute } from '../../src/route/vehicle-direction';
import { ROUTES } from '../../src/route';

import { createTrainSet, renderer, setTrainNight } from './headless';
const { paintedDoorSill } = await import('../../src/world/scenery-pilot-boarding');
const { placeCar } = await import('../../src/world/emu');
const { disposeIntercarGangway } = await import('../../src/world/trains/intercar-gangways');
const { sideSignLayout, sideCornerRadius } = await import('../../src/world/trains/side-displays');
const { counterTimetable } = await import('../../src/world/oncoming-timetable');
import { HALF_1000, layout1000, numberHeight1000, stock1000 } from '../../src/world/trains/c1000-layout';
import { buildNewLiveryCar } from '../../src/world/trains/c1000';
import { fascia1000Outline } from '../../src/world/trains/modern-continuous-shell';
import { pantographPositions } from '../../src/world/trains/pantograph-layout';

const kind='commuter-1000', length=19.5, scale=1120/length;
const near=(a:number,b:number,tolerance=.0001) => assert(Math.abs(a-b)<=tolerance,`${a} ≠ ${b} (±${tolerance})`);
const photo=(z:number)=>600+z*scale;
const [header,...observed]=readFileSync('docs/fleet/1000/observed.csv','utf8').trim().split(/\r?\n/);
const names=header.split(','), measured=new Set<string>();
const errors:Record<string,number[]>={windows:[],doors:[],numbers:[],height:[],crew:[]};
const testPoint=(field:string,value:number,limit:number)=>{
  near(value,0,limit);errors[field].push(Math.abs(value));
};
for (const row of observed) {
  const values=row.split(',');
  assert.equal(values.length,names.length);
  const px=(key:string)=>Number(values[names.indexOf(key)]);
  const x=(v:number)=>600+(v-600)*1120/1126;
  const [no,view,flip,role]=values;
  const cab=['1002','1502','1032','1702','1031','1701'].includes(no);
  assert.equal(cab,role==='cab');
  assert.equal(Boolean(+flip),(view==='hill')!==['1502','1701','1702'].includes(no));
  assert(!measured.has(no+view));measured.add(no+view);
  const l=layout1000(length,cab);
  const windows=[...l.ends,...l.pairs.flatMap(c=>[-1,1].map(d=>c+d*(l.paneWidth+l.mullion)/2))].sort((a,b)=>a-b);
  for (const [i,z] of windows.entries()) {
    const a=px('w'+(i+1)+'L'), b=px('w'+(i+1)+'R');
    assert(b-a>=49&&b-a<=56,no+'/'+view+' pane span');
    testPoint('windows',photo(z)-x((a+b)/2),3);
    assert(Math.abs(z)+l.paneWidth/2<length/2-.2);
  }
  for(const [i,z] of l.doors.entries()){
    testPoint('doors',photo(z)-x(px('d'+(i+1))+.5),2);
    const nearest=Math.min(...windows.map(w=>Math.abs(w-z)-l.paneWidth*.5));
    assert(nearest>l.doorWidth,'leaf does not fit into pocket');
    if(cab)assert(Math.abs(l.crew-z)-l.crewWidth/2>l.doorWidth);
  }
  if(cab)testPoint('crew',photo(l.crew)-x((px('crewL')+px('crewR'))*.5),3);
  testPoint('numbers',photo(l.number)-x((px('numL')+px('numR'))*.5),2);
  testPoint('height',(numberHeight1000-1.05)*scale-(px('skirt')-(px('numT')+px('numB'))/2),1);
  near(px('numB')-px('numT'),.125*scale,1);
  const signs=sideSignLayout(kind,cab,length);
  assert.equal(signs.length,2);
  near(sideCornerRadius[kind]!,.030);
  for(const sign of signs) {
    near(sign.w*scale,22,.8);near(sign.h*scale,12,.5);
    near((sign.y-1.05)*scale,px('skirt')-(px('blue2')+px('orange1'))/2,2);
  }
}
assert.equal(measured.size,20);
assert.equal(errors.windows.length,148);
assert.equal(errors.doors.length,80);
for(const [key,values] of Object.entries(errors))console.log(key,{count:values.length,
  mean:+(values.reduce((s,x)=>s+x,0)/values.length).toFixed(3),max:+Math.max(...values).toFixed(3)});

const own6=['1002','1802','1302','1602','1102','1502'], own2=['1032','1702'];
const other6=['1001','1801','1301','1601','1101','1501'],other2=['1031','1701'];
const ownIds=new Set([...own6,...own2]);
const forms = [
  {units:[6], kinds:[kind],own:own6,other:other6},
  {units:[6,2], kinds:[kind,kind],own:[...own6,...own2],other:[...other6,...other2]},
  {units:[6,2], kinds:[kind,'commuter-new'],own:[...own6,'',''],other:[...other6,'','']},
] as { units:number[]; kinds:TrainKind[]; own:string[]; other:string[] }[];
const order=<T>(list:readonly T[],north:boolean)=>north?[...list]:[...list].reverse();
function key(units:number[],types:TrainKind[]){return units.join('+')+'/'+types.join('+');}
const expectedForms=new Set(forms.map(f=>key(f.units,f.kinds)));
const players=new Set<string>(), traffic=new Set<string>();
const counts:Record<string,number>={};
let restored=0;
for (const route of Object.values(ROUTES)) for (const time of ['morning','noon','evening','night'] as const) {
  const n=front7169ForRoute(route.id);
  for (const service of selectableServices(route,time)) {
    const options=playerVehicleOptions(service,kind,route);
    if(!options.kinds.includes(kind))continue;
    for(const units of options.formations)for(const kinds of formationVariants(kind,units)){
      players.add(key(units,kinds));
      const copy=structuredClone(route);copy.timeOfDay=time;
      applyPlayerVehicles(copy,{[service.id]:{kind,units,unitKinds:kinds}});
      const actual=serviceOf(copy,service.id)!;
      assert.deepEqual(actual.units,order(units,n));
      assert.deepEqual(actual.unitKinds??actual.units.map(()=>actual.kind),order(kinds,n));
      assert.deepEqual(selectedFormation(actual),units);
      assert.equal(selectedVehicleKind(actual),kind);
      restored++;
    }
  }
  if(route.singleTrack)continue;
  for(const row of counterTimetable(route.id,time)??[]){
    const spec=scheduledConsist(row.code,hashSeed(row.id),n);
    if(!(spec.unitKinds??[spec.kind]).includes(kind))continue;
    const id=key(order(spec.units!,!n),order(spec.unitKinds??[spec.kind],!n));
    assert(expectedForms.has(id),route.id+' '+row.id);
    traffic.add(id);
    const tag=(n?'W ':'N ')+id;counts[tag]=(counts[tag]??0)+1;
    for(const [u,len] of spec.units!.entries()) {
      if((spec.unitKinds?.[u]??spec.kind)!==kind)continue;
      for(let i=0;i<len;i++)assert(!ownIds.has(stock1000(len,i,!n,false)!.number));
    }
  }
}
assert.deepEqual(players,expectedForms);
assert.deepEqual(traffic,expectedForms);assert.equal(Object.keys(counts).length,6);
console.log('menu restorations',restored,'timetable rows',counts);

type Shell=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial[]>;
const shellOf=(car:TrainCar)=>car.object.getObjectByName('train-shell') as Shell;
// 1502の左右の黒地。窓上端が最も低い外寄りでも3.43 m以上ある。
// 以前は表示が下端を跨いでも、車体の外接範囲の検査を通っていた。
const cabFace=new T.Mesh(buildNewLiveryCar('1000','head',length,[]).face!);
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1));
function glassZ(x:number,y:number) {
  ray.ray.origin.set(x,y,-length/2-1);
  const hit=ray.intersectObject(cabFace,false)[0];
  assert(hit,'1000系の前面に欠けがある');
  return hit.point.z;
}
// 旧形状は幕の下で約15 mm前方へ折り返した。左右の内・中央・外を縦断。
for(const x of [-1.05,-.84,-.64,.64,.84,1.05]){
  let z=glassZ(x,3.08);
  for(let y=310;y<=340;y+=2){
    const next=glassZ(x,y/100);
    assert(next>=z,'風防と方向幕の間に段差がある');
    z=next;
  }
}
// 4fe6d83では高さ3.32 mの外隅が約97 mm手前へ戻る。左右の実メッシュを水平に走査。
for(const side of [-1,1])for(const y of [3.18,3.24,3.32,3.40,3.45]){
  let z=glassZ(side*1.10,y);
  for(let i=111;i<=135;i++){
    const next=glassZ(side*i/100,y);
    assert(next>=z,`1000系の風防外側が前に折り返した x=${side*i/100}, y=${y}`);
    z=next;
  }
}
// 正面で外隅の縁が小さなループにならず、側縁から上辺へ一方向に進む。
for(const margin of [.099,.110,.117]){
  const corner=fascia1000Outline(margin,.478,2.025).filter(([,y])=>y>=3.25);
  for(let i=1;i<corner.length;i++){
    const [x,y]=corner[i], [px,py]=corner[i-1];
    assert(x<=px+.00001 && y>=py,'1000系の風防上隅の縁が逆走した');
  }
}
const checkedSigns=new Set<T.BufferGeometry>();
function checkFrontSign(panel:T.Mesh) {
  const g=panel.geometry;
  panel.updateMatrix();
  assert(panel.matrix.equals(new T.Matrix4()),'表示面を風防から動かさない');
  if(checkedSigns.has(g))return;
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  assert(min.y>=3.20 && max.y<3.405 && max.y-min.y>.19,'1000系の前面表示が黒地を外れた');
  assert(max.x-min.x>.43 && Math.abs((min.x+max.x)/2)<.87);
  assert(panel.userData.headSign.mode==='type' ? min.x>.60 && max.x<1.08 : min.x> -1.08 && max.x<-.60);
  assert(g.userData.headSignCoverage>.99);
  // 表示の各三角形の重心が実際の曲面に載っていることを確かめる。
  const p=g.getAttribute('position'),centre=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<p.count;i+=3){
    centre.fromBufferAttribute(p,i).add(v.fromBufferAttribute(p,i+1)).add(v.fromBufferAttribute(p,i+2));
    centre.divideScalar(3);
    near(glassZ(centre.x,centre.y),centre.z,.00001);
  }
  checkedSigns.add(g);
}
const seenPlates = new Map<string,T.Vector3[]>();
// モデルから防止板の先端を読む。関数に渡した設計値を再計算するだけの検証は避ける。
function edgeTips(car:TrainCar,end:number) {
  const body = shellOf(car).parent!;
  const id=car.object.userData.vehicleNumber+'/'+body.rotation.y+'/'+end;
  if (seenPlates.has(id)) return seenPlates.get(id)!;
  const pts:T.Vector3[]=[];
  body.updateMatrix();
  for (const child of body.children) {
    if (!(child instanceof T.Mesh)) continue;
    const p=child.geometry.attributes.position;
    const mat=body.matrix.clone().multiply(child.matrix);
    const v=new T.Vector3();
    for (let j=0;j<p.count;j++) {
      if(Math.abs(p.getZ(j))<length/2+.18) continue;
      v.fromBufferAttribute(p,j).applyMatrix4(mat);
      if (Math.abs(v.x)>1.20 && end*v.z>length/2+.18 && v.y>1.22 && v.y<2.6) pts.push(v.clone());
    }
  }
  const levels=new Set(pts.map(p=>Math.sign(p.x)+'/'+Math.round(p.y/.31)));
  assert(levels.size>=4,id+' missing inter-car guards');
  seenPlates.set(id,pts);return pts;
}
let vehicles=0, sills=0, pairs=0,links=0,previews=0,heads=0;
let minGuard=Infinity,minOffset=Infinity;
const decals=new Set<T.Material>();
const forward=new Set<T.Material>();
for (const [i,form] of forms.entries()) for(const north of [true,false]) for(const own of [true,false]) {
  const units=order(form.units,north),kinds=order(form.kinds,north);
  const expected=order(own?form.own:form.other,north);
  const opts={units,unitKinds:kinds,nambaFirst:north,own1000:own,label:'空港急行',dest:north?'なんば':'関西空港'};
  const cars=createTrainSet(kinds[0],expected.length,renderer,opts);
  assert.equal(cars.length,expected.length);
  assert.equal(new Set(expected.filter(Boolean)).size,expected.filter(Boolean).length);
  assert.deepEqual(cars.map(c=>c.object.userData.vehicleNumber||''),expected);
  if(own && kinds[0]===kind) {
    const preview=createTrainSet(kind,1,renderer,{...opts,previewHeadOnly:true});
    assert.equal(preview.length,1);
    assert.equal(preview[0].object.userData.vehicleNumber,expected[0]);
    assert.equal(preview[0].object.getObjectByName('intercar-connection-lod'),undefined);
    previews++;
  }
  for(const [k,no] of expected.entries()) {
    const car=cars[k],shell=shellOf(car),body=shell.parent!;
    if (!no) {
      assert(!body.children.some(x=>x.name.startsWith('1000-')));
      continue; // 8300系と混結。相手の番号に1000系の規則を適用しない。
    }
    vehicles++;
    assert.equal(car.length,20);
    const short=['1031','1032','1701','1702'].includes(no);
    const fromSouth=/^1[57]/.test(no), cab=fromSouth||/^10/.test(no);
    const flip=north===fromSouth;
    near(body.rotation.y,flip?Math.PI:0);
    const unit=short?(own?'1032F':'1031F'):(own?'1002F':'1001F');
    assert.equal(car.object.userData.fleetUnit,unit);
    const l=layout1000(length,cab), marks=body.children.filter(x=>x.name==='1000-number-side-'+no);
    assert.equal(marks.length,2);
    assert.deepEqual(marks.map(m=>Math.sign(m.position.x)).sort(),[-1,1]);
    for(const mark of marks) {
      near(Math.abs(mark.position.x),1.375);
      near(mark.position.y,1.285);
      near(mark.position.z,l.number);
      near(mark.rotation.y,Math.sign(mark.position.x)*Math.PI/2);
      near(mark.scale.x*216/256*scale,29.6);
      near(mark.scale.y*42/64,.125);
      const mat=(mark as T.Mesh).material as T.MeshStandardMaterial;
      assert(mat.map && mat.transparent && !mat.depthWrite);decals.add(mat);
    }
    const ns=body.children.filter(x=>x.name.startsWith('1000-number-front-')) as T.Mesh[];
    assert.equal(ns.length,Number(cab));
    if(cab) {
      heads++;
      const front=ns[0];
      assert.equal(front.name,'1000-number-front-'+no);
      forward.add(front.material as T.Material);
      near(front.position.z,-length/2);
      front.geometry.computeBoundingBox();
      const {min,max}=front.geometry.boundingBox!;
      near((max.x+min.x)*.5,-.979);
      near((max.y+min.y)*.5,1.813);
      near((max.x-min.x)*216/256,.342);
      near((max.y-min.y)*42/64,.087);
      assert(max.z-min.z>.016,'flat label on a curved face');
      const signs=body.children.filter(x=>x.name.startsWith('cab-headsign-')) as T.Mesh[];
      assert.deepEqual(signs.map(p=>p.userData.headSign.mode),['type','dest']);
      for(const panel of signs){
        checkFrontSign(panel);
        assert.equal(panel.userData.headSign.lit,k===0||k===cars.length-1);
      }
    }
    for(const tag of ['side-display','side-display-frame'])assert.equal(body.children.filter(x=>x.name===tag).length,4);
    const j=k>=units[0]?1:0;
    const pan=pantographPositions(kind,units[j],k-(j?units[0]:0),north,length);
    assert.equal(pan.length,/^10|^13/.test(no)?2:0);
    if(pan.length){near(pan[0],cab?-6.56:-6.63);near(pan[1],6.65);}
    // 完成メッシュの最も高い頂点で集電舟の位置を確認。屋根だけを下げると失敗する。
    if(pan.length) {
      const paint=body.children.find(c=>c!==shell && c instanceof T.Mesh && c.geometry.attributes.color) as T.Mesh;
      paint.geometry.computeBoundingBox();
      near(paint.geometry.boundingBox!.max.y,5.226,.003);
      const pos=paint.geometry.getAttribute('position');
      // 各集電舟の最高点。片方が丸ごと消えても全体の高さは同じになるため前後を別に数える。
      const contacts=[[],[]] as number[][];
      for(let q=0;q<pos.count;q++)if(pos.getY(q)>5.22){
        const z=pos.getZ(q);contacts[z<0?0:1].push(z);
      }
      for(const [q,zs] of contacts.entries()){
        assert(zs.length>0,'集電舟なし '+no+' '+q);
        near((Math.max(...zs)+Math.min(...zs))*.5,pan[q],.002);
      }
    }
    for(const side of ['L','R'] as const) {
      const m=(side==='L')===flip?0:1,closed=shell.material[0];
      assert(closed.map && closed.emissiveMap && closed.roughnessMap && closed.metalnessMap);
      car.setDoors(true,side,.5);
      assert.notEqual(shell.material[m],closed);
      assert.equal(shell.material[m].userData.doorsOpen,false);
      assert.equal(shell.material[1-m],closed);
      car.setDoors(true,side);
      const open=shell.material[m];
      assert.equal(open.userData.doorsOpen,true);
      assert.equal(shell.material[1-m],closed);
      assert.equal(open.userData.passengerDoors.length,4);
      for(const [d,door] of open.userData.passengerDoors.entries()){
        const p=paintedDoorSill(shell.geometry,m,door);assert(p);
        near(p.y,1.19);
        near(p.z,l.doors[d]);
        near(p.applyAxisAngle(new T.Vector3(0,1,0),body.rotation.y).x,side==='L'?-HALF_1000:HALF_1000);
        assert.equal(door.motion.style,0);
        const [lo,hi,bottom,top]=door.motion.bounds;
        near((hi-lo)*length,l.doorWidth);near((lo+hi)/2,door.u);near(bottom,door.v);
        assert(top>bottom && hi<1 && lo>0);
        sills++;
      }
      car.setDoors(false,side,.3);
      assert.equal(shell.material[m].userData.doorsOpen,false);
      car.setDoors(false);
      assert(shell.material.every(mat=>mat===closed));
    }
  }
  for(const night of [1,.65,0]){
    setTrainNight(night);
    for(const [k,no] of expected.entries())if(no){
      const coating=shellOf(cars[k]).material[0];
      near(coating.emissiveIntensity,night*1.1);
      const label=cars[k].object.getObjectByName('1000-number-front-'+no) as T.Mesh | undefined;
      if(label){
        const pigment=label.material as T.MeshStandardMaterial;
        assert(pigment.envMap && pigment.envMap===coating.envMap);
        near(pigment.envMapIntensity,coating.envMapIntensity);
        assert.equal(pigment.emissiveMap,null);
        assert.equal(pigment.emissive.getHex(),0,'前面の白文字は塗装');
      }
    }
  }
  for(const [r,g,bend] of [[1e8,0,0],[90,.055,0],[-90,-.055,0],[230,0,.85],[-230,0,-.85]]) {
    const track=(s:number)=>new T.Vector3(r*(1-Math.cos(s/r)),g*s+bend*Math.cos(s/40),r*Math.sin(s/r));
    let s=0;
    for(const c of cars) {
      placeCar(c.object,track(s+2.85),track(s+c.length-2.85));
      c.object.updateMatrixWorld();s+=c.length;
    }
    for(let k=1;k<cars.length;k++){
      const joint=i!==0 && k===units[0];
      const lod=cars[k].object.getObjectByName('intercar-connection-lod');
      assert(lod?.visible);
      const mesh=lod.children[0] as T.Mesh;
      assert.equal(mesh.name,joint?'intercar-gangway-fabric':'intercar-gangway');
      for (const attr of ['position','normal']) assert(mesh.geometry.getAttribute(attr).array.every(Number.isFinite));
      links++;
      if (joint||!expected[k]||!expected[k-1]) continue;
      for (const end of [-1,1]){
        const a=cars[end===1?k-1:k],b=cars[end===1?k:k-1];
        const matrix=b.object.matrixWorld.clone().invert().multiply(a.object.matrixWorld);
        const next=edgeTips(b,-end);
        for(const point of edgeTips(a,end)) {
          const v=point.clone().applyMatrix4(matrix);
          const gap=-end*v.z-length/2;
          minGuard=Math.min(minGuard,gap);
          // 板が隣車の壁や他方の板と交差しない。車端壁は±1.372mの内側。
          assert(gap>.012,'guard strikes end wall '+a.object.userData.vehicleNumber+' '+r+' '+gap);
          const dy=Math.min(...next.map(p=>Math.abs(p.y-v.y)));
          minOffset=Math.min(minOffset,dy);
          assert(dy>.075,'guard heights overlap');
        }
        pairs++;
      }
    }
  }
  for (const c of cars) disposeIntercarGangway(c.object);
}
assert.equal(decals.size,16);assert.equal(forward.size,8);
assert.equal(vehicles,80);assert.equal(sills,640);assert.equal(heads,32);
for(const option of [{units:[6],dark:true,nambaFirst:true},{units:[6]},{units:[4],own1000:true}]) {
  const cars=createTrainSet(kind,option.units[0],renderer,option);
  assert(cars.every(c=>!c.object.userData.vehicleNumber));
  cars.forEach(c=>disposeIntercarGangway(c.object));
}
console.log('production 1000',{vehicles,heads,previews,sills,links,pairs,
  minWallMm:Math.floor(minGuard*1000),minPlateMm:Math.floor(minOffset*1000)});

// 共通断面を持つ7100・復元・6300も、陣営と両端を取り違えていないことを検査する。
for (const n of [true,false]) {
  const variants:[TrainKind,string[]][]=[
    ['commuter-old',['7157','7887','7888','7158']],
    ['commuter-7100-restored',['7169','7893','7894','7170']],
    ['commuter-6300',['','','','']],
  ];
  for (const [k,expected] of variants) {
    const cars=createTrainSet(k,4,renderer,{units:[4],own7100:true,nambaFirst:n});
    assert.deepEqual(cars.map(c=>c.object.userData.vehicleNumber||''),order(expected,n));
    for(const c of cars) {
      const shell=shellOf(c);
      assert(!shell.parent!.children.some(x=>x.name.startsWith('1000-')));
      for(const side of ['L','R'] as const){
        c.setDoors(true,side);
        const mats=shell.material.filter(m=>m.userData.doorsOpen);
        assert.equal(mats.length,1);assert.equal(mats[0].userData.passengerDoors.length,4);
        c.setDoors(false);
      }
      disposeIntercarGangway(c.object);
    }
  }
}
console.log('7100 / 7169F / 6300 separate appearance, both directions and both sides OK');
