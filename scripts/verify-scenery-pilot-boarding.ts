// 既存客が開いている客用扉まで歩く。UV、ホーム側、柱・端、時間とリセットを検査する。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { applyService } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildStations } from '../src/world/stations';
import { buildWakayamashi } from '../src/world/wakayamashi';
import { buildNambaTerminal } from '../src/world/namba-terminal';
import { nambaFrame } from '../src/world/namba-frame';
import { buildCatenary } from '../src/world/catenary';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { placeCar } from '../src/world/emu';
import { paintedDoorSill, pilotBoarding, registerWaitingPassenger } from '../src/world/scenery-pilot-boarding';
import type { pilotActors } from '../src/world/scenery-pilot-actors';
import { buildCommuterCar, paintCommuterSide, YTOP } from '../src/world/trains/commuter';
import { paint7100Side } from '../src/world/trains/c7100-side';
import { buildNewLiveryCar, paintNewLiverySide } from '../src/world/trains/c1000';
import { build2300Car, paint2300Side } from '../src/world/trains/c2300';
import { build9000Car, paint9000Side } from '../src/world/trains/c9000';
import { build8000Car, paint8000Side } from '../src/world/trains/c8000';
import { buildLimitedCar, paintLimitedSide } from '../src/world/trains/limited';
import { build30000Car, paint30000Side } from '../src/world/trains/c30000';
import { buildSouthernCar, paintSouthernSide } from '../src/world/trains/southern';
import { build12000Car, paint12000Side } from '../src/world/trains/c12000';
import { carLenOf } from '../src/route/service';
import type { TrainKind } from '../src/route/types';

const sink: any = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window:{innerWidth:393,innerHeight:850,devicePixelRatio:1}, location:{search:''},
  document:{createElement:()=>({width:0,height:0,getContext:()=>sink})}, matchMedia:()=>({matches:false}) });

const kinds = ['commuter-new','commuter-old','commuter-7100-restored','commuter-6300','commuter-1000','commuter-2000',
  'commuter-2300','commuter-8000','commuter-9000','limited','limited-30000','southern-10000','southern-12000'] as const;
function model(k: TrainKind, head: boolean, open: boolean) {
  const l = carLenOf(k) - .5, c = head ? 'head' : 'mid';
  switch (k) {
    case 'commuter-new': case 'commuter-old': case 'commuter-6300': case 'commuter-7100-restored': {
      const v = k === 'commuter-new' ? 'new' : 'old', ss = k === 'commuter-6300', seven = k === 'commuter-7100-restored';
      return [buildCommuterCar(v,c,l,ss,[],seven).shell,seven ? paint7100Side(l,YTOP,head,open,true):paintCommuterSide(v,l,head,open,ss)] as const;
    }
    case 'commuter-1000': case 'commuter-2000': {
      const m = k === 'commuter-1000' ? '1000' : '2000';
      return [buildNewLiveryCar(m,c,l,[]).shell, paintNewLiverySide(m,l,head,open)] as const;
    }
    case 'commuter-2300': return [build2300Car(c,l,[]).shell,paint2300Side(l,head,open)] as const;
    case 'commuter-8000': return [build8000Car(c,l,[]).shell,paint8000Side(l,head,open)] as const;
    case 'commuter-9000': return [build9000Car(c,l,[]).shell,paint9000Side(l,head,open)] as const;
    case 'limited': return [buildLimitedCar(c,l,[]).shell,paintLimitedSide(l,head,open)] as const;
    case 'limited-30000': return [build30000Car(c,l,[]).shell,paint30000Side(l,head,open)] as const;
    case 'southern-10000': return [buildSouthernCar(c,l,[]).shell,paintSouthernSide(l,head,open)] as const;
    case 'southern-12000': return [build12000Car(c,l,[]).shell,paint12000Side(l,head,open)] as const;
  }
}
let painted = 0;
for (const k of kinds) for (const head of [true,false]) {
  const [geo,m] = model(k,head,true), doors = m.passengerDoors;
  const [,closed] = model(k,head,false);
  assert.equal(closed.passengerDoors,undefined);
  assert(doors?.length,k);
  for (const door of doors) for (const i of [0,1]) {
    const p = paintedDoorSill(geo,i,door);
    assert(p && Math.abs(p.x) > 1.11 && Math.abs(p.x) < 1.55 && p.y > 1.09 && p.y < 1.25,k + ' ' + JSON.stringify(p));
    assert.equal(Math.sign(p.x),i===0?1:-1);
    painted++;
  }
}

function create(id: string, serviceId = 'local', mountainCars?: number) {
  const route = structuredClone(ROUTES[id]);
  if (mountainCars) { route.services![0].cars=mountainCars; route.services![0].units=mountainCars===2?[2]:[2,2]; }
  const service = applyService(route, serviceId as 'local')!, track = buildTrack(route);
  const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene(), events = new EventBus();
  const state = { state: 'dwell', doors: 'open', t: 0, dwellT: 24, target: 0, train: { v: 0 } };
  const ctx = { route, track, service, camera, scene, events, state, light: { night: 0, tunnel: 0 }, rng: createRng(), cameraMode: 'cab' } as GameContext;
  return {ctx,state,route,track,scene,events,camera,service};
}
function testTrain(ctx: GameContext, parts: TrainKind[]) {
  const train = new THREE.Group(); train.name = 'playerTrain'; ctx.scene.add(train); train.visible = false;
  const closed = new THREE.MeshStandardMaterial();
  const cars = parts.map((kind, i) => {
    const car = new THREE.Group(); train.add(car);
    const head = i === 0 || i + 1 === parts.length;
    const [g,m] = model(kind,head,true);
    const sheet = new THREE.MeshStandardMaterial();
    sheet.userData.doorsOpen = true; sheet.userData.passengerDoors = m.passengerDoors;
    const shell = new THREE.Mesh(g,[closed,closed]); shell.name = 'train-shell'; car.add(shell);
    if (i + 1 === parts.length) shell.rotation.y = Math.PI;
    return {car,shell,sheet,reverse:i+1===parts.length,length:carLenOf(kind)};
  });
  return {
    doors(right: boolean | undefined) {
      for (const {shell,sheet,reverse} of cars)
        shell.material = right == null ? [closed,closed] : right !== reverse ? [sheet,closed] : [closed,sheet];
    },
    at(s: number) {
      for (const {car,length} of cars) {
        s -= length/2;
        placeCar(car,ctx.track.pathAt(s+length*.36,0,.38),ctx.track.pathAt(s-length*.36,0,.38));
        s -= length/2;
      }
    },
    train,
  };
}
type Body = { p: THREE.Vector3; coat: number; swing: number; step: number };
function driver(ctx: GameContext, state: {t:number}) {
  const draw = pilotBoarding(ctx); let p: THREE.Vector3, bodies: Body[] = [];
  const actors = {place(x:THREE.Vector3){p=x.clone();},walk(coat:number,_stride:number,swing:number,_bag:boolean,_t:number,step:number){bodies.push({p,coat,swing,step});}} as ReturnType<typeof pilotActors>;
  return (t:number) => {
    bodies = []; state.t = t;
    assert.equal(draw(actors,t),bodies.length);
    assert.ok(bodies.length<=16 && bodies.every(x=>x.p.toArray().every(Number.isFinite)));
    return bodies;
  };
}

// Rotated test platform: crossing a column, no boarding with doors on the wrong
// side, moving/closed train, or a visually unreachable sill beyond the edge.
{
  const {ctx,state,scene,events,camera} = create('shiokaze');
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5,1.1,95)); floor.position.x = 4.2;
  floor.position.y=.55; floor.rotation.y=.015;
  floor.material.name='platform-slab'; const platform = new THREE.Group(); scene.add(platform); platform.add(floor);
  const station = ctx.route.stations[0];
  const {doors,train} = testTrain(ctx,['commuter-new','commuter-old']);
  const shell = train.children[0].children[0] as THREE.Mesh;
  const d = (model('commuter-new',true,true)[1].passengerDoors!)[1];
  const z = paintedDoorSill(shell.geometry,0,d)!.z;
  train.children[0].position.y = .38;
  function waiting(x:number,z:number,coat:number){
    assert(registerWaitingPassenger(ctx,station.name,[floor],-1,floor.localToWorld(new THREE.Vector3(x,.55,z)),0,coat,false));
  }
  waiting(.15,z,0x111111);
  waiting(-.68,z+4.08,0xff1111);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.71,3,2.09)); post.position.set(-.68,1, z+4.08); floor.add(post);
  camera.position.set(7,3,z);
  const draw = driver(ctx,state);
  const start = () => { state.t=0; events.emit('reset', undefined as never); events.emit('doorOpen',{ index:0,station }); };
  start(); doors(false);
  assert(draw(1.4).every(x=>x.swing===0),'wrong side');
  state.train.v=.01; start(); doors(true);
  assert(draw(1.4).every(x=>x.swing===0),'moving');
  state.train.v=0; start(); doors(undefined);
  assert(draw(1.4).every(x=>x.swing===0),'closed');
  start(); doors(true);
  const pre = draw(.1), during = draw(2);
  assert.equal(pre.length,2);
  assert(during.some(p=>p.coat===0x111111&&p.swing>0));
  assert.deepEqual(during.map(x=>x.p.toArray()),draw(2).map(x=>x.p.toArray()),'paused');
  assert.deepEqual(draw(10).map(p=>p.coat),[0xff1111],'the path blocked by a column stays put; the other guest disappears at the open sill');
  start(); assert.equal(draw(.1).length,2,'new play restores the original waiting crowd');
  events.emit('doorClose',{index:0,station}); state.doors='closing';
  assert(draw(3).every(x=>x.swing===0),'after close');
}

for (const [id, serviceKind, target, cars] of [
  ['shiokaze','local'], ['shiokaze-up','local'], ['namba','local'], ['namba-up','local'],
  ['misaki-wakayamako','local','和歌山市'], ['misaki-wakayamako-up','local','和歌山市'],
  ['airport','local'], ['airport-up','local'],
  ['kishiwada-namba','semiExpress','泉大津'], ['mountain','local'],
  ['mountain','local','極楽橋',2], ['mountain','local','極楽橋',4],
  ['mountain-up','local','極楽橋',2], ['mountain-up','local','極楽橋',4],
] as const) {
  if (!ROUTES[id]) continue;
  const {ctx,state,track,events,camera,route,service} = create(id,serviceKind,cars);
  await loadOsmFor(route);
  buildStations(ctx); buildWakayamashi(ctx); buildCatenary(ctx);
  const nc = nambaFrame(ctx);
  if (nc) buildNambaTerminal(nc,ctx);
  releaseOsmData();
  const {at,doors} = testTrain(ctx,Array.from({length:service.cars},(_,i)=>i===service.cars-1&&service.kind==='commuter-new'?'commuter-1000':service.kind));
  const frame = driver(ctx,state);
  const served: string[] = [], skipped: string[] = [];
  for (let i=0;i<route.stations.length;i++) {
    const station = route.stations[i];
    if (station.pass || target && station.name !== target) continue;
    camera.position.copy(track.pathAt(station.stopS - 36, 6, 2));
    at(station.stopS); doors(station.platform.side==='R');
    state.target=i;state.t=0;
    events.emit('reset',undefined as never);
    events.emit('doorOpen',{index:i,station});
    frame(0);
    let moved = 0;
    for (let j=1;j<=52;j++) moved += frame(j*.2).filter(x=>x.swing>0).length;
    frame(18);
    if (moved) served.push(station.name);
    else skipped.push(station.name);
  }
  console.log(id,{cars,served,skipped});
  assert(served.length >= 1, id + ' must show a real wait-to-board movement');
}
console.log('painted door sill checks',painted);
