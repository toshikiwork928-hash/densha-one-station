// 同じ路線・時間帯の自車候補と対向の時刻表行を突き合わせる。
// 空間・時刻が重なるかは判定しない。走行中の照合は check-rides.cjs で行う。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { GameContext } from '../../src/core/context';
import type { ServiceSpec, TrainKind } from '../../src/route/types';
import { ROUTES } from '../../src/route';
import { applyPlayerVehicles, playerVehicleOptions } from '../../src/route/player-vehicles';
import { formationVariants, orientUnits, playerFormationKinds } from '../../src/route/formation-kinds';
import { fleet7100Slot, usesFleet7100 } from '../../src/route/fleet7100';
import { hashSeed, scheduledConsist, fleet8000 } from '../../src/route/oncoming-stops';
import { selectableServices, serviceOf } from '../../src/route/service';
import { front7169ForRoute } from '../../src/route/vehicle-direction';
import { createTrafficLivery } from '../../src/world/traffic-livery';
import { createTrainSet, renderer } from './headless';
const { counterTimetable } = await import('../../src/world/oncoming-timetable');
const { disposeIntercarGangway } = await import('../../src/world/trains/intercar-gangways');

const slots: Record<TrainKind,string> = {
  'commuter-new':'8300','commuter-old':'7100','commuter-7100-restored':'7169',
  'limited':'50000','commuter-2300':'2300','southern-10000':'10000','commuter-9000':'9000',
  'southern-12000':'12000','commuter-8000':'8000','commuter-1000':'1000',
  'commuter-2000':'2000','commuter-6300':'6300','limited-30000':'30000',
};
const rows = readFileSync('docs/fleet/units.csv','utf8').trim().split(/\r?\n/).slice(1);
const roster = new Map<string,{slot:string; role:string; unit:string; cars:string[]}>();
for(const row of rows){
  const [company,slot,unit,vehicles,role]=row.split(',');
  if(company!=='南海'||role==='reference')continue;
  const cars=vehicles.split(' ');
  for(const id of cars)roster.set(id,{slot,role,unit,cars});
}
const assigned = new Set([...roster.values()].map(r=>r.slot));
type Spec = Pick<ServiceSpec,'kind'|'units'|'unitKinds'>;
type Fleet = Map<string,string[]>;
const cache = new Map<string,Fleet>();
function render(spec:Spec,north:boolean,id?:string):Fleet {
  const own=id===undefined;
  const {kind,units,unitKinds}=spec;
  const sizes=units.slice(), kinds=unitKinds?.slice()??playerFormationKinds(kind,sizes);
  // 対向の4+2・4+2+2はこの時点ではまだ難波方からの順。描画時の並びに合わせる。
  if(!unitKinds&&!north&&kinds.some(k=>k!==kind)){sizes.reverse();kinds.reverse();}
  orientUnits(sizes,kinds,north);
  const byCar=kinds.flatMap((k,i)=>Array<string>(sizes[i]).fill(slots[k]));
  const set8000=own?undefined:fleet8000(unitKinds,id);
  const slot7100=!own&&usesFleet7100(kinds)?fleet7100Slot(id):undefined;
  const key=JSON.stringify([own,north,kind,kinds,sizes,slot7100,set8000]);
  const cached=cache.get(key);
  if(cached)return cached;
  const fleet:Fleet=new Map(byCar.map(s=>[s,[]]));
  if(byCar.some(s=>assigned.has(s))){
    const cars=createTrainSet(kind,byCar.length,renderer,{units,unitKinds,nambaFirst:north,own7100:own,
      own1000:own,identity7100:id,set8000});
    assert.equal(cars.length,byCar.length);
    for(const [i,c] of cars.entries()){
      const slot=byCar[i];
      const body=c.object.getObjectByName('train-shell')!.parent!;
      // 8000系は車号用の左右メッシュ名。その他の登録車は車両オブジェクト。
      const no:string|undefined=slot==='8000'?body.children.find(o=>/^\d{4}$/.test(o.name))?.name:c.object.userData.vehicleNumber;
      if(assigned.has(slot)){
        assert(no,'missing '+slot+' '+key);
        const unit=roster.get(no);
        assert(unit&&unit.slot===slot,no+' '+key);
        assert(['shared','single',own?'own':'counter'].includes(unit.role),no+' '+key);
        fleet.get(slot)!.push(no);
      }
      disposeIntercarGangway(c.object);
    }
    for(const [slot,ids] of fleet){
      assert.equal(new Set(ids).size,ids.length,'同じ列車内に重複 '+key+' '+slot);
      for(let i=0;i<ids.length;){
        const r=roster.get(ids[i])!;
        assert.deepEqual(ids.slice(i,i+r.cars.length),north?r.cars:[...r.cars].reverse(),key+' '+r.unit);
        i+=r.cars.length;
      }
    }
  }
  cache.set(key,fleet);
  return fleet;
}
const tally = () => ({own:0,pairs:0,separate:0,overlap:0,unknown:0,example:''});
const summary = new Map<string,ReturnType<typeof tally>>();
for(const slot of Object.values(slots))for(const dir of ['N','W'])summary.set(slot+','+dir,tally());
let options=0,pairs=0,rows1000=0,rowsRestored=0;
for(const route of Object.values(ROUTES))for(const time of ['morning','noon','evening','night'] as const){
  const trains=counterTimetable(route.id,time);
  if(route.singleTrack||!trains?.length)continue;
  const north=front7169ForRoute(route.id);
  const dir=north?'N':'W';
  const counters=trains.map(tr=>({...scheduledConsist(tr.code,hashSeed(tr.id),north),trainNo:tr.id}));
  for(const s of selectableServices(route,time))for(const choice of playerVehicleOptions(s,undefined,route).kinds){
    const opts=playerVehicleOptions(s,choice,route);
    for(const units of opts.formations)for(const pick of opts.freeKinds?.map(freeKind=>({freeKind}))??
      formationVariants(choice,units).map(unitKinds=>({unitKinds}))){
      const copy=structuredClone(route);copy.timeOfDay=time;
      applyPlayerVehicles(copy,{[s.id]:{kind:choice,units,...pick}});
      const service=serviceOf(copy,s.id)!;
      const self=render(service,north);
      options++;
      for(const slot of self.keys())summary.get(slot+','+dir)!.own++;
      const game={service,events:{on(){}}} as unknown as GameContext;
      // 先に別の列車が7169Fを取得した条件で集計。自車にある場合はそもそも取得できない。
      const occupied=createTrafficLivery(game);
      const prior=occupied('commuter-old',[4],undefined,'counter:prior');
      assert.equal(prior.kind==='commuter-7100-restored',!self.has('7169'));
      for(const row of counters){
        const {kind,unitKinds,trainNo}=row,units=row.units!;
        const assignedTrain=occupied(kind,units,unitKinds,'counter:'+trainNo);
        const other=render({...assignedTrain,units},!north,trainNo);
        assert(!other.has('7169'));
        // この列車が最初の割当候補のときも検査。集計の二重計上を避ける。
        if(units.some((n,i)=>n===4&&(unitKinds?.[i]??kind)==='commuter-old')){
          const first=createTrafficLivery(game)(kind,units,unitKinds,'counter:'+trainNo);
          const initial=render({...first,units},!north,trainNo);
          assert.equal(initial.has('7169'),!self.has('7169'));
          for(const [slot,ids] of self)assert(!initial.get(slot)?.some(id=>ids.includes(id)));
          rowsRestored++;
        }
        pairs++;
        for(const [slot,ids] of self){
          const opposite=other.get(slot);
          if(!opposite)continue;
          const t=summary.get(slot+','+dir)!;
          t.pairs++;
          if(!assigned.has(slot)){t.unknown++;continue;}
          if(slot==='1000')rows1000++;
          const common=opposite.filter(no=>ids.includes(no));
          if(!common.length){t.separate++;continue;}
          assert.equal(slot,'9000','新たな自車と対向の重複 '+common);
          t.overlap++;
          if(!t.example)t.example=[route.id,time,s.id,service.units.join('+'),trainNo,
            roster.get(common[0])!.unit,ids.join(' '),opposite.join(' ')].join('/');
        }
      }
    }
  }
}
assert(rows1000>0&&rowsRestored>0);
for(const dir of ['N','W']){
  for(const slot of ['7100','1000'])assert(summary.get(slot+','+dir)!.separate>0);
}
console.error({options,pairs,rows1000,rowsRestored,variants:cache.size});
console.log('slot,playerDirection,menuOptions,sameSlotPairs,separate,overlap,unassigned,exampleRouteTimeServiceUnitsTrainUnitOwnOther');
for(const [key,t] of summary){
  assert.equal(t.pairs,t.separate+t.overlap+t.unknown);
  console.log([key,t.own,t.pairs,t.separate,t.overlap,t.unknown,t.example].join(','));
}
