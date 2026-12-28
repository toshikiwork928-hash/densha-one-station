import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import type { TrainKind } from '../src/route/types';
import type { TrainCar } from '../src/world/train-models';
import { formationVariants } from '../src/route/formation-kinds';
import { applyPlayerVehicles, playerVehicleOptions, selectedFormation, selectedVehicleKind } from '../src/route/player-vehicles';
import { selectableServices, serviceOf } from '../src/route/service';
import { hashSeed, scheduledConsist } from '../src/route/oncoming-stops';
import { front7169ForRoute } from '../src/route/vehicle-direction';
import { ROUTES } from '../src/route';
import { layout9000, DOOR_9000, WINDOW_9000 } from '../src/world/trains/c9000-layout';

// Canvasの実画素はqa-9000-sides.cjsで比較。この検査は実車体・表示面・乗降点・車端を使う。
const sink: any = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0
    : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})
    : k === 'createImageData' ? (w: number, h: number) => ({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})
    : k === 'measureText' ? () => ({width:100}) : sink,
  apply: () => sink, set: () => true,
});
Object.assign(globalThis, {document:{createElement:()=>({width:0,height:0,getContext:()=>sink})},
  window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},matchMedia:()=>({matches:false})});
T.PMREMGenerator.prototype.fromScene = function () {return new T.WebGLRenderTarget(1,1);};
T.PMREMGenerator.prototype.dispose = function () {};
const renderer = {compile(){}} as unknown as T.WebGLRenderer;
const { createTrainSet, setTrainNight } = await import('../src/world/train-models');
const { paintedDoorSill } = await import('../src/world/scenery-pilot-boarding');
const { placeCar } = await import('../src/world/emu');
const { disposeIntercarGangway } = await import('../src/world/trains/intercar-gangways');
const { sideSignLayout, sideCornerRadius } = await import('../src/world/trains/side-displays');
const { counterTimetable } = await import('../src/world/oncoming-timetable');

const near = (x:number, y:number, epsilon=1e-4) => assert(Math.abs(x-y)<epsilon, x+' ≠ '+y);
const kind = 'commuter-9000', length = 19.5;
const photo = (z: number) => 40 + 1120*(.5+z/length);
let minPocket = Infinity, minEnd = Infinity, minGuardClearance = Infinity;
let stock = 0, sills = 0, links = 0, guardPairs = 0, endLights = 0;

// 撮影角度・影などによる残差を平均だけで消さない。両面の各箇所に上限を置く。
const observations = readFileSync('docs/9000/measured-edges.csv','utf8').trim().split(/\r?\n/).slice(1);
const residuals = {cabWindows:[] as number[],midWindows:[] as number[],cabDoors:[] as number[],midDoors:[] as number[]};
const views = new Set<string>();
for (const line of observations) {
  const [car,side,flip,...cells] = line.split(',');
  const head = car.startsWith('95');
  assert.equal(Number(flip),Number((side==='hill')!==(head && Number(car)%2===0)));
  views.add(car+'/'+side);
  const {doors,windows} = layout9000(length,head);
  doors.forEach((z,i)=>{
    const error=Math.abs(photo(z)-Number(cells[i]));
    assert(error<2.1,car+'/'+side+' door '+i);
    (head?residuals.cabDoors:residuals.midDoors).push(error);
  });
  windows.forEach((z,i)=>{
    const start=Number(cells[4+i*2]), end=Number(cells[5+i*2]);
    const error=Math.abs(photo(z)-(start+end)/2);
    assert(error<3.1 && end-start>=43 && end-start<=55,car+'/'+side+' window '+i);
    (head?residuals.cabWindows:residuals.midWindows).push(error);
  });
}
assert.equal(views.size,28);
for(const [key,errors] of Object.entries(residuals)) {
  const mean=errors.reduce((a,b)=>a+b,0)/errors.length;
  console.log(key, {count:errors.length, mean:mean.toFixed(3), max:Math.max(...errors).toFixed(2)});
}

// 方向幕の枠に切られた橙帯、乗務員室の窓、戸口左右の筋は別の測点で照合。
// 写真行だけを参照。併記した比較用PNGを期待値には使わない。
const [columns,...fittings]=readFileSync('docs/9000/fittings.csv','utf8').trim().split(/\r?\n/);
const fields=columns.split(','), checked=new Set<string>();
let crewCount=0;
for (const line of fittings) {
  const values=line.split(',');
  assert.equal(values.length,fields.length);
  if(values[3]!=='photo')continue;
  const view=values[0]+'/'+values[1], head=values[0].startsWith('95');
  assert(views.has(view)&&!checked.has(view));
  checked.add(view);
  const pos=(k:string)=>Number(values[fields.indexOf(k)]);
  const {crew,display}=layout9000(length,head);
  near(photo(display),(pos('display_left')+pos('display_right_excluded'))/2,1.1);
  if(head){
    near(photo(crew),(pos('crew_left')+pos('crew_right'))/2,3.6);
    crewCount++;
  }
  for(let i=1;i<=4;i++)near(pos('D'+i+'_right')-pos('D'+i+'_left'),DOOR_9000.width*1120/length,4);
}
assert.equal(checked.size,28);
assert.equal(crewCount,12);
console.log({displays:checked.size,crew:crewCount,doorWidths:4*checked.size});

// 写真の扉中心・サッシ位置は海側を基準に向きを合わせた独立の照合値。docs/9000を参照。
for (const head of [true,false]) {
  const {doors,windows,crew,display} = layout9000(length,head);
  const measuredDoors = head ? [250,508,766,1024] : [186,445,705,964];
  const centers = head ? [148,352,406,610,664,868,922,1126] : [84,289,343,548,602,807,861,1067,1121];
  assert.equal(doors.length,4);
  assert.equal(windows.length,centers.length);
  windows.forEach((w,i)=>{
    near(photo(w),centers[i],1.5);
    const margin = length/2 - Math.abs(w) - WINDOW_9000.width/2;
    assert(margin>.13);
    minEnd=Math.min(minEnd,margin);
    if(i>0) assert(w-windows[i-1]-WINDOW_9000.width>.06);
  });
  doors.forEach((d,i)=>{
    near(photo(d),measuredDoors[i],1.5);
    for (const side of [-1,1]) {
      const distances=windows.map(w=>(w-d)*side).filter(x=>x>0);
      assert(distances.length>0,'both sides of each door have glass');
      const pocket=Math.min(...distances)-(DOOR_9000.width+WINDOW_9000.width)/2;
      minPocket=Math.min(minPocket,pocket);
      assert(pocket>DOOR_9000.width/2,'leaf longer than pocket');
    }
  });
  near(WINDOW_9000.width*1120/length,49,1.5);
  near(DOOR_9000.width*1120/length,73,1.5);
  if(head) {
    near(photo(crew),88.5,1);
    assert(crew+.27 < windows[0]-WINDOW_9000.width/2);
  }
  const [sign]=sideSignLayout(kind,head,length);
  near(sign.z,display);
  near(photo(sign.z),head?610.5:602.5,1);
  near(sign.w*1120/length,26,1.5);
  near(sign.h*1120/length,9,1);
  near(sideCornerRadius[kind]!, .022);
}

const [same,mix] = formationVariants(kind,[4,4]);
const set1 = ['9501','9001','9002','9502'];
const set9 = ['9509','9009','9010','9510'];
const none = Array(4).fill(undefined);
const forms: [number[],TrainKind[],(string|undefined)[]][] = [
  [[6],[kind],['9511','9011','9812','9013','9014','9512']],
  [[4,4],same,[...set1,...set9]],
  [[4,4],mix,[...set1,...none]],
  [[4,4],[kind,'southern-12000'],[...set9,...none]],
];

// 車両メニューの全経路・全時間帯から照合対象を取り直す。選択肢が増えたら一覧漏れで止める。
const registered = new Set<string>();
const key = (units:number[], types:TrainKind[]) => units.join('+')+'/'+types.join('+');
let restored=0, restoredSouthern=0, return8300=0, deniedLocal=0;
for (const route of Object.values(ROUTES)) for (const time of ['morning','noon','evening','night'] as const) {
  for (const svc of selectableServices(route,time)) {
    const options=playerVehicleOptions(svc,kind,route);
    const test=structuredClone(route), nambaFirst=front7169ForRoute(route.id);
    test.timeOfDay=time;
    const current=serviceOf(test,svc.id)!;
    const ordered=<T>(values:T[])=>nambaFirst?values:[...values].reverse();
    // 保存した選択は難波方からの順。実際に作られる並びは走行方向の先頭から。
    if(options.kinds.includes(kind)) {
      assert(svc.id==='express'||svc.id==='airport'||svc.id==='semiExpress');
      if(svc.id==='semiExpress')assert.deepEqual(options.formations,[[6]]);
      for(const units of options.formations) for(const kinds of formationVariants(kind,units)) {
        registered.add(key(units,kinds));
        const saved=JSON.stringify({[svc.id]:{kind,units,unitKinds:kinds}});
        applyPlayerVehicles(test,JSON.parse(saved));
        assert.deepEqual(current.units,ordered(units));
        assert.deepEqual(current.unitKinds??current.units.map(()=>current.kind),ordered(kinds));
        assert.equal(current.kind,ordered(kinds)[0]);
        assert.equal(selectedVehicleKind(current),kind);
        assert.deepEqual(selectedFormation(current),units);
        restored++;
      }
      const other=playerVehicleOptions(svc,'commuter-new',test);
      if(other.kinds.includes('commuter-new') && other.formations.some(u=>u.join('+')==='4+2')) {
        applyPlayerVehicles(test,{[svc.id]:{kind:'commuter-new',units:[4,2]}});
        assert.equal(current.kind,'commuter-new');
        assert.deepEqual(current.units,ordered([4,2]));
        assert.deepEqual(selectedFormation(current),[4,2]);
        return8300++;
      }
    } else if(svc.id==='local') {
      applyPlayerVehicles(test,{local:{kind,units:[6]}});
      assert.notEqual(selectedVehicleKind(current),kind);
      deniedLocal++;
    }
    if(svc.id==='southern') for (const seats of options.kinds) {
      const set=playerVehicleOptions(svc,seats,route);
      if(set.freeKinds?.includes(kind)) for(const units of set.formations) {
        registered.add(key(units,[kind,seats]));
        const saved=JSON.stringify({southern:{kind:seats,freeKind:kind,units}});
        applyPlayerVehicles(test,JSON.parse(saved));
        assert.deepEqual(current.unitKinds,ordered([kind,seats]));
        assert.equal(current.kind,ordered([kind,seats])[0]);
        assert.equal(current.cars,8);
        restoredSouthern++;
      }
    }
  }
}
assert(restored && restoredSouthern && return8300 && deniedLocal);
console.log('saved choices',{restored,restoredSouthern,return8300,deniedLocal});
assert.deepEqual(registered,new Set(forms.map(([u,k])=>key(u,k))));

// 通常メニューの選択肢と、列番で組成を決める時刻表の対向車を別々に確認する。
// 同じ列番が区間別・時間帯別の表に出る場合も、各行の進行方向と組成を検査する。
const counterForms = new Set<string>();
const assignments = new Map<string,number>();
for (const route of Object.values(ROUTES)) for (const time of ['morning','noon','evening','night'] as const) {
  if(route.singleTrack)continue;
  const towardWakayama=route.lineId==='airport' ? route.stations[0].name==='関西空港'
    : serviceOf(route,'local')?.destination==='なんば';
  const nambaFirst=!front7169ForRoute(route.id);
  for(const train of counterTimetable(route.id,time)??[]) {
    const spec=scheduledConsist(train.code,hashSeed(train.id),towardWakayama);
    const series=spec.unitKinds??[spec.kind];
    if(!series.includes(kind))continue;
    assert(spec.units);
    const oriented=key(nambaFirst ? spec.units : [...spec.units].reverse(),nambaFirst ? series : [...series].reverse());
    assert(registered.has(oriented),route.id+'/'+time+'/'+train.id+' '+oriented);
    assert.equal(spec.units.reduce((a,b)=>a+b,0),spec.cars);
    counterForms.add(oriented);
    const id=(nambaFirst?'N ':'W ')+oriented;
    assignments.set(id,(assignments.get(id)??0)+1);
  }
}
assert.deepEqual(counterForms, new Set(forms.slice(0,3).map(([u,k])=>key(u,k))));
console.log('counter timetable rows',Object.fromEntries(assignments));

function bodyFor(car:TrainCar) {
  return car.object.getObjectByName('train-shell')!.parent!;
}
// 実メッシュの転落防止板の自由端だけを車両座標に取り出す。
function tips(car:TrainCar,end:number) {
  const body=bodyFor(car), points:T.Vector3[]=[];
  body.updateMatrix();
  for (const child of body.children) {
    if (!(child instanceof T.Mesh)) continue;
    const p=child.geometry.attributes.position;
    const mat=body.matrix.clone().multiply(child.matrix);
    const point=new T.Vector3();
    for (let j=0;j<p.count;j++) {
      if(Math.abs(p.getZ(j))<length/2+.1)continue;
      point.fromBufferAttribute(p,j).applyMatrix4(mat);
      if(Math.abs(point.x)>1.29 && end*point.z>length/2+.10 && point.y>1.2 && point.y<2.5)points.push(point.clone());
    }
  }
  assert(points.length>0,'missing inter-car guards');
  return points;
}

for(const [units,series,roster] of forms) for (const nambaFirst of [true,false]) {
  const kinds=nambaFirst ? series : [...series].reverse();
  const expected=nambaFirst ? roster : [...roster].reverse();
  const cars=createTrainSet(kinds[0],expected.length,renderer,{units,unitKinds:kinds,nambaFirst,label:'空港急行',dest:nambaFirst?'なんば':'関西空港'});
  assert.equal(cars.length,expected.length);
  if (kinds[0]===kind) {
    const preview=createTrainSet(kind,1,renderer,{units,unitKinds:kinds,nambaFirst,previewHeadOnly:true});
    assert.equal(preview.length,1);
    assert.equal(preview[0].object.userData.vehicleNumber,expected[0]);
    assert.equal(preview[0].object.getObjectByName('intercar-connection-lod'),undefined);
  }
  for (const [i,number] of expected.entries()) {
    if(!number) continue;
    stock++;
    const car=cars[i], object=car.object;
    assert.equal(object.userData.vehicleNumber,number);
    const isHead=number.startsWith('95');
    const shell=object.getObjectByName('train-shell') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial[]>;
    const body=bodyFor(car);
    // 妻窓は幌の外、転落防止板の内側。先頭車の運転台側には付けない。
    const endGlass=body.children.find(o=>o instanceof T.Mesh && o.geometry.name==='9000-end-glass') as T.Mesh;
    assert(endGlass);
    const {position:p,normal}=endGlass.geometry.attributes;
    const openings=new Set<string>();
    for(let j=0;j<p.count;j++){
      const z=p.getZ(j), x=p.getX(j), y=p.getY(j);
      assert(!isHead||z>0);
      near(Math.abs(z),length/2+.012);
      assert(Math.abs(x)>.59 && Math.abs(x)<1.25 && y>2.00 && y<2.87);
      near(normal.getZ(j),Math.sign(z));
      openings.add(Math.sign(x)+'/'+Math.sign(z));
    }
    assert.equal(openings.size,isHead?2:4);
    endLights+=openings.size;
    const flip=isHead ? nambaFirst !== (Number(number)%2===1) : !nambaFirst;
    near(body.rotation.y,flip?Math.PI:0);
    const numberMarks=body.children.filter(x=>x.name==='9000-number-'+number);
    assert.equal(numberMarks.length,2);
    assert.equal(body.children.filter(x=>x.name==='side-display').length,2);
    assert.equal(body.children.filter(x=>x.name==='side-display-frame').length,2);
    for(const x of numberMarks) {
      assert(Math.sign(x.rotation.y)===Math.sign(x.position.x));
      near(photo(x.position.z),isHead?637:575,1);
    }
    const folded = isHead && (i===0||i===cars.length-1) && Number(number)%2===1;
    assert.equal(!!object.getObjectByName('9000-folded-gangway'),folded);
    assert.equal(!!object.getObjectByName('9000-flush-gangway'),isHead&&!folded);
    for (const side of ['L','R'] as const) {
      const m=(side==='L')===flip?0:1;
      const closed=shell.material[0];
      car.setDoors(true,side,.5);
      assert.notEqual(shell.material[m],closed);
      assert.equal(shell.material[m].userData.doorsOpen,false);
      assert.equal(shell.material[1-m],closed);
      car.setDoors(true,side);
      const active=shell.material[m];
      assert.equal(shell.material[1-m],closed);
      assert.equal(active.userData.doorsOpen,true);
      const doors=active.userData.passengerDoors;
      assert.equal(doors.length,4);
      for(const [i,d] of doors.entries()) {
        const p=paintedDoorSill(shell.geometry,m,d);
        assert(p);
        near(p.y,1.16);
        near(p.z,layout9000(length,isHead).doors[i]);
        near(p.applyAxisAngle(new T.Vector3(0,1,0),body.rotation.y).x,side==='L'?-1.45:1.45);
        assert.equal(d.motion.style,0);
        const [lo,hi,bottom,top]=d.motion.bounds;
        near((hi-lo)*length,DOOR_9000.width);
        near((lo+hi)/2,d.u);
        near(bottom,d.v);
        assert(top>bottom && hi<1 && lo>0);
        sills++;
      }
      car.setDoors(false,side,.3);
      assert.equal(shell.material[m].userData.doorsOpen,false);
      car.setDoors(false);
      assert(shell.material.every(mat=>mat===closed));
    }
  }
  for(const night of [1,0]) {
    setTrainNight(night);
    for(const [i,n] of expected.entries()) if(n) {
      const shell=cars[i].object.getObjectByName('train-shell') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial[]>;
      near(shell.material[0].emissiveIntensity,night*1.1);
    }
  }
  // 短い半径と一定勾配のほか、曲線上で上りと下りが入れ替わる縦曲線も調べる。
  for(const [r,g,bend] of [[1e8,0,0],[90,.055,0],[-90,-.055,0],[230,0,.85],[-230,0,-.85]]){
    const track=(s:number)=>new T.Vector3(r*(1-Math.cos(s/r)),s*g+bend*Math.cos(s/40),r*Math.sin(s/r));
    let s=0;
    for(const car of cars){
      placeCar(car.object,track(s+2.85),track(s+car.length-2.85));
      car.object.updateMatrixWorld(); s+=car.length;
    }
    for(let i=1;i<cars.length;i++){
      const lod=cars[i].object.getObjectByName('intercar-connection-lod');
      assert(lod?.visible);
      assert.equal(lod.children[0].name,units.length===2 && i===4?'intercar-gangway-fabric':'intercar-gangway');
      links++;
      if(!expected[i-1] || !expected[i] || (units.length===2 && i===4))continue;
      for(const end of [-1,1]) {
        const a=cars[end===1?i-1:i], b=cars[end===1?i:i-1];
        const m=b.object.matrixWorld.clone().invert().multiply(a.object.matrixWorld);
        const heights=(end===1)===nambaFirst ? [1.365,1.995] : [1.68,2.31];
        for(const v of tips(a,end)) {
          v.applyMatrix4(m);
          const clearance=-end*v.z-length/2;
          minGuardClearance=Math.min(minGuardClearance,clearance);
          if(Math.abs(v.x)<1.29 && v.y>1.96)assert(clearance>.020,'guard hits end window');
          for(const y of heights)assert(Math.abs(v.y-y)>.099,'interleaved guard collision');
        }
      }
      guardPairs++;
    }
  }
  for(const car of cars)disposeIntercarGangway(car.object);
}
// 走行車と消灯した留置車で側面・車番の材質を温存し、明るさだけ個別に保つ。
const sets = [false,true].map(dark=>createTrainSet(kind,6,renderer,{units:[6],label:'急行',dest:'なんば',dark}));
setTrainNight(1);
for (const [i,cars] of sets.entries()) for (const car of cars) {
  const shell=car.object.getObjectByName('train-shell') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial[]>;
  near(shell.material[0].emissiveIntensity,i===0?1.1:0);
  for(const mesh of bodyFor(car).children) {
    if(mesh instanceof T.Mesh && mesh.geometry.name==='9000-end-glass') {
      near(mesh.material.emissiveIntensity,i===0 ? .5 : 0);
    } else if(mesh instanceof T.Mesh && mesh.material instanceof T.MeshStandardMaterial && mesh.material.map && mesh.material.emissiveMap) {
      near(mesh.material.emissiveIntensity,i===0?1.1:0);
    }
  }
  disposeIntercarGangway(car.object);
}
setTrainNight(0);
assert.equal(stock,44);
assert.equal(sills,352);
assert.equal(endLights,136);
console.log({registered:[...registered],stock,sills,endLights,links,guardPairs,minPocket,minEnd,minGuardClearance});
assert(minGuardClearance>.005,'inter-car guard enters next body');
