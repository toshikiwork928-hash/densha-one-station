// 既存客が開いている客用扉まで歩く。UV、ホーム側、柱・端、時間とリセットを検査する。
import { readFileSync } from 'node:fs';
import { installSeating, loadSeating } from '../src/world/field/seating';
import { loadStationPilot, stationPilot } from '../src/world/field/station-pilot';
import { loadNorth, finishNorth } from '../src/world/north/field';
import { loadKoya, finishKoya } from '../src/world/field/koya';
import { loadSouth } from '../src/world/field/south';
import { buildWakayamadaigakumae } from '../src/world/wakayamadaigakumae';
import { P } from '../src/world/batch';
import { platformClearance } from '../src/world/platform-clearance';
import { platformDemand } from '../src/world/platform-demand';
import { insidePlatform } from '../src/world/platform-end';
import { verifyNorthSupports } from './verify-platform-supports';
import { trackLines } from '../src/route/service';
import { loopTracks } from '../src/world/track-mesh';
import { coastalThirdTracks } from '../src/world/coastal-stations';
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
import { paintedDoorSill, pilotBoarding, platformBoardingTrains, registerWaitingPassenger } from '../src/world/scenery-pilot-boarding';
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

const { bogieOffset } = await import("../src/world/train-models");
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
        placeCar(car,ctx.track.pathAt(s+bogieOffset(length),0,.38),ctx.track.pathAt(s-bogieOffset(length),0,.38));
        s -= length/2;
      }
    },
    train,
  };
}
const traces: {off:boolean; start:number; end:number; door:number; slab:THREE.Mesh; face:number; world:THREE.Vector3}[] = [];
const waiting = new Map<THREE.Mesh, number[]>();
type Body = { p: THREE.Vector3; coat: number; swing: number; step: number };
function driver(ctx: GameContext, state: {t:number}) {
  const clear = platformClearance(ctx);
  waiting.clear();
  const draw = pilotBoarding(ctx, clear, (p, j) => {
    const {edge, entry, shell, material} = j.slot;
    assert(shell.material[material].userData.doorsOpen);
    assert.equal(j.points[p.alighted ? 0 : j.points.length-1], entry);
    assert.equal(j.points[p.alighted ? 1 : j.points.length-2], edge);
    assert(Math.abs(entry.z - edge.z) < .09, 'cross at the painted opening');
    assert(j.start + j.length / j.pace <= state.t + ctx.state.dwellT - .799);
    const points = p.alighted ? j.points.slice().reverse() : j.points;
    for (let i=1;i<points.length;i++) {
      assert(insidePlatform(p.slab, points[i-1].z));
      assert(clear.boardingSegment(p.slab,points[i-1],points[i],i===points.length-1));
    }
    const start = j.start, end = j.start + j.length / j.pace;
    traces.push({off:!!p.alighted,start,end,door:j.slot.ordinal,slab:p.slab,face:p.face,world:p.world.clone()});
  }, p => {
    const {origin: o, slab, face} = p;
    const {width, height, depth} = slab.geometry.parameters;
    assert(Math.abs(o.y - height/2) < .0001 && Math.abs(o.x) <= width/2 - 1.269, p.station + ' waiting footprint');
    assert(insidePlatform(slab, o.z) && clear.boardingSegment(slab, o, o, false), p.station + ' waiting clearance');
    assert(o.clone().applyMatrix4(slab.matrixWorld).distanceTo(p.world) < .001, 'world contact');
    const count = waiting.get(slab) ?? [0, 0, 0];
    count[face + 1]++;
    waiting.set(slab, count);
    assert(count[face + 1] <= Math.min(platformDemand(p.station).waiting, Math.ceil(depth / 20)));
  }); let p: THREE.Vector3, bodies: Body[] = [];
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
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5,1.51,95)); floor.position.x = 4.2;
  floor.position.y=.755; floor.rotation.y=.015;
  floor.material.name='platform-slab'; const platform = new THREE.Group(); scene.add(platform); platform.add(floor);
  const station = ctx.route.stations[0];
  const {doors,train} = testTrain(ctx,['commuter-new','commuter-old']);
  const shell = train.children[0].children[0] as THREE.Mesh;
  const d = (model('commuter-new',true,true)[1].passengerDoors!)[1];
  const z = paintedDoorSill(shell.geometry,0,d)!.z;
  train.children[0].position.y = .38;
  train.children[1].position.set(0,.38,20);
  function waiting(x:number,z:number,coat:number){
    assert(registerWaitingPassenger(ctx,station.name,[floor],-1,floor.localToWorld(new THREE.Vector3(x,.755,z)),0,coat,false));
  }
  waiting(.15,z,0x111111);
  waiting(-.68,z+4.08,0xff1111);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.71,3,2.09)); post.position.set(-.68,1, z+4.08); floor.add(post);
  camera.position.set(7,3,z);
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(.1,3,95));
  barrier.position.set(-1.68,1,0); floor.add(barrier);
  // The pillar is handled at placement, and a separate barrier blocks the
  // entire route. Neither the hidden column nor the rail may be crossed.
  const blocked = driver(ctx,state);
  doors(true); events.emit('doorOpen',{index:0,station});
  assert.equal(blocked(0).length,2);
  assert(blocked(2).every(p => p.swing === 0));
  assert(blocked(8).every(p=>!new THREE.Box3().setFromObject(post).containsPoint(p.p)));
  floor.remove(barrier);
  const draw = driver(ctx,state);
  const start = () => { state.t=0; events.emit('reset', undefined as never); events.emit('doorOpen',{ index:0,station }); };
  start(); doors(false);
  assert(draw(1.4).every(x=>x.swing===0),'wrong side');
  state.train.v=.01; start(); doors(true);
  assert(draw(1.4).every(x=>x.swing===0),'moving');
  state.train.v=0; start(); doors(undefined);
  assert(draw(1.4).every(x=>x.swing===0),'closed');
  for (const car of train.children) car.position.y+=.38;
  start(); doors(true);
  assert(draw(1.4).every(x=>x.swing===0),'excessive step');
  for (const car of train.children) { car.position.y-=.38; car.position.x-=.45; }
  start();
  assert(draw(1.4).every(x=>x.swing===0),'excessive horizontal gap');
  for (const car of train.children) car.position.x+=.45;
  state.dwellT=1; start();
  assert(draw(.4).every(x=>x.swing===0),'insufficient time');
  state.dwellT=16;
  start(); doors(true);
  const pre = draw(.1), during = draw(2);
  assert.equal(pre.length,2);
  assert(during.some(p=>p.coat===0x111111&&p.swing>0));
  assert.deepEqual(during.map(x=>x.p.toArray()),draw(2).map(x=>x.p.toArray()),'paused');
  assert(!draw(10).some(p=>p.coat===0x111111),'walk into an open door');
  start(); assert.equal(draw(.1).length,2,'new play restores the original waiting crowd');
  events.emit('doorClose',{index:0,station}); state.doors='closing';
  assert(draw(3).every(x=>x.swing===0),'after close');
  for (const phase of ['result','run']) {
    events.emit('reset',undefined as never);
    state.state=phase; state.doors='closed';
    traces.length=0; draw(0); draw(4);
    assert.equal(traces.length,0,'no player movement at an unopened goal or pass');
  }
  for(const opposite of [false,true]) {
    const ai=train.clone(); scene.add(ai);
    const calls=platformBoardingTrains(ctx,opposite);
    events.emit('reset',undefined as never);
    calls.push({train:ai,station:0,left:12});
    traces.length=0; draw(0);
    assert.equal(traces.length,0,'hidden train');
    ai.visible=true; draw(.1);
    assert(traces.some(t=>t.off),'an arriving visible AI train can unload');
    assert(traces.every(t=>t.end<=11.31),'clear before AI close');
    calls.length=0; draw(.3);
    assert(draw(.5).every(p=>p.swing===0),'withdrawn train cannot take passengers');
    scene.remove(ai);
  }
}

const full = process.argv.includes('--all');
const withBackdrop = process.argv.includes('--backdrop');
if (withBackdrop && !full) throw Error('Use --all with --backdrop to load the station assets.');
const request = globalThis.fetch;
// The field mesh is real. No browser is required to decode leaf or seat colours.
if (full) THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
if (full) Object.assign(globalThis, {self:globalThis, createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:') ? request(url) :
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop()))});

function guards(ctx:GameContext) {
  const {route,track,scene}=ctx;
  scene.updateMatrixWorld(true);
  let count=0, minimum=Infinity;
  // Locate the upper rails in the emitted batch, independent of floor metadata.
  const rails = new Map<THREE.Vector3,THREE.Vector3[]>();
  scene.traverse(mesh=>{
    if (!(mesh instanceof THREE.Mesh)) return;
    const vertices = mesh.geometry.attributes.position;
    const v = new THREE.Vector3();
    for(const first of mesh.geometry.userData.platformRails ?? []) {
      assert(!mesh.geometry.userData.partRanges,'platform must not use facade UVs');
      const count=P.box.count;
      const points = Array.from({ length: count }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(vertices,first+i).applyMatrix4(mesh.matrixWorld));
      const box = new THREE.Box3().setFromPoints(points);
      const size = box.getSize(v);
      if(size.y>.058 && size.y<.09 && Math.hypot(size.x,size.z)>1)
        rails.set(box.getCenter(new THREE.Vector3()),points);
    }
  });
  const lines = trackLines(route);
  const loops = loopTracks(ctx);
  const point = new THREE.Vector3();
  scene.traverse(o=>{
    if (!(o instanceof THREE.Mesh) || !o.userData.platformStation || !(o.geometry instanceof THREE.BoxGeometry)) return;
    const station = route.stations.find(x=>x.name===o.userData.platformStation)!;
    const {depth,width,height}=o.geometry.parameters;
    const ends:number[]=o.userData.platformEnds;
    assert(ends,station.name);
    const inv = o.matrixWorld.clone().invert();
    for (const end of ends) {
      const z = end*(depth/2-.32);
      const access = station.name==='なんば' && end===-1 ||
        station.name==='極楽橋' && end===(route.id==='mountain'?-1:1) ||
        ['高野下','九度山','紀伊神谷'].includes(station.name) && end===1;
      if (access) continue;
      count++;
      const center = new THREE.Vector3(0,height/2,z).applyMatrix4(o.matrixWorld);
      const top = new THREE.Vector3(0,height/2+1.17,z).applyMatrix4(o.matrixWorld);
      const match = [...rails.keys()].find(p=>p.distanceTo(top)<.02);
      assert(match,route.id+' '+station.name+' missing rail '+end+' '+top.toArray());
      // The shoe extends 30 mm past the top bar at either end.
      const outer = Math.max(...rails.get(match)!.map(v => Math.abs(v.applyMatrix4(inv).x))) + .03;
      assert(outer <= width/2-.46, 'keep even the widest foot within the slab');
      rails.delete(match);
      let s0 = (station.platform.from+station.platform.to)/2;
      for(let n=0;n<5;n++){
        const t=track.trackAt(s0);
        s0+=(center.x-t.x)*t.rz-(center.z-t.z)*t.rx;
      }
      const active = [...lines.filter(l=>l.from<=s0&&l.to>=s0), ...loops.filter(l=>l.z.inFrom<=s0 && l.z.outTo>=s0),
        ...coastalThirdTracks(route,station).filter(l=>l.from<=s0&&l.to>=s0)];
      for(const l of active) {
        point.copy(track.at(s0,l.lat(s0),0)).applyMatrix4(inv);
        if(Math.abs(point.z-z)>.8) continue;
        const gap=Math.abs(point.x)-outer;
        minimum=Math.min(minimum,gap);
        assert(gap>=1.9,route.id+' '+station.name+' track clearance '+gap);
      }
    }
  });
  assert.equal(rails.size,0,route.id+' unexpected or duplicate end rails');
  console.log('guards',route.id,count,minimum);
}

const standard = [
  ['shiokaze','local'], ['shiokaze-up','local'], ['namba','local'], ['namba-up','local'],
  ['misaki-wakayamako','local','和歌山市'], ['misaki-wakayamako-up','local','和歌山市'],
  ['airport','local'], ['airport-up','local'],
  ['kishiwada-namba','semiExpress','泉大津'], ['mountain','local'],
  ['mountain','local','極楽橋',2], ['mountain','local','極楽橋',4],
  ['mountain-up','local','極楽橋',2], ['mountain-up','local','極楽橋',4],
] as const;
const selected=process.argv.slice(2).filter(id=>ROUTES[id]);
const matrix = (selected.length?selected:Object.keys(ROUTES)).flatMap(id =>
  [false,true].map(low => [id, ROUTES[id].services?.find(s=>s.id==='local')?.id ?? ROUTES[id].services?.[0]?.id, undefined, undefined,low] as const));
for (const [id, serviceKind, target, cars, low] of full ? matrix : standard) {
  if (!ROUTES[id]) continue;
  const {ctx,state,track,events,camera,route,service} = create(id,serviceKind,cars);
  if(full) {
    Object.assign(ctx,{renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},envState:{weather:'clear'}});
    await Promise.all([loadSeating(ctx,!!low),loadSouth(ctx,!!low),loadNorth(ctx,!!low),loadKoya(ctx,!!low),
      loadStationPilot(ctx,!!low)]);
    for (const name of ['七道', '蛸地蔵']) {
      if (route.stations.some(s=>s.name===name)) assert(stationPilot(ctx.scene,name), id+' missing station model '+name);
    }
  } else await loadOsmFor(route);
  // In buildWorld the background consumes the shared RNG before stations.
  // Retain the isolated fixture too. The two layouts exercise different waiting positions.
  if (withBackdrop) {
    const { createEnvironment } = await import('../src/env/environment');
    Object.assign(ctx, { env: createEnvironment(ctx.scene) });
    (await import('../src/world/scenery')).buildBackdrop(ctx);
  }
  buildStations(ctx); buildWakayamashi(ctx); buildCatenary(ctx);
  const nc = nambaFrame(ctx);
  if (nc) buildNambaTerminal(nc,ctx);
  if(full){
    buildWakayamadaigakumae(ctx);
    finishKoya(ctx,[]); finishNorth(ctx); installSeating(ctx); guards(ctx);
  }
  verifyNorthSupports(ctx, full);
  releaseOsmData();
  const {at,doors} = testTrain(ctx,Array.from({length:service?.cars ?? 5},(_,i)=>!service?'commuter-new':i===service.cars-1&&service.kind==='commuter-new'?'commuter-1000':service.kind));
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
    traces.length=0;
    frame(0);
    const off=traces.filter(t=>t.off), on=traces.filter(t=>!t.off);
    const demand = platformDemand(station.name);
    assert(off.length <= demand.alight && on.length <= demand.board);
    if (i === 0) assert.equal(off.length, 0, 'no incoming passengers at route start');
    else if (full) assert(off.length > 0, station.name + ' no alighting');
    const available = on.reduce((n,t,k) => on.findIndex(q => q.slab === t.slab && q.face === t.face) === k
      ? n + waiting.get(t.slab)![t.face + 1] : n, 0);
    assert(available >= on.length);
    assert.equal(new Set(on.map(t => t.door)).size, on.length, 'one boarding passenger per available door');
    assert(Math.max(...off.map(t=>t.end)) < Math.min(...on.map(t=>t.start)));
    console.log('call',id,low?'lite':'full',station.name,station.platform.side,on.length,off.length,on.map(t=>t.door).join(','),available-on.length);
    let moved = 0;
    for (let j=1;j<=52;j++) moved += frame(j*.2).filter(x=>x.swing>0).length;
    const rest = frame(18);
    assert(rest.every(q => !q.swing));
    for (const t of off) if (t.world.distanceTo(camera.position) < 165)
      assert(rest.some(q => q.p.distanceTo(t.world) < .001), station.name + ' alighted passenger disappeared');
    if (moved && on.length) served.push(station.name);
    else skipped.push(station.name);
  }
  console.log(id,{cars,served,skipped});
  if (full) console.log('waiting', id, [...waiting.values()].reduce((n, row) => n + row[0] + row[2], 0));
  if (full) assert.deepEqual(skipped, [], 'missing boarding on ' + id);
  assert(served.length >= 1, id + ' must show a real wait-to-board movement');
}
console.log('painted door sill checks',painted);
