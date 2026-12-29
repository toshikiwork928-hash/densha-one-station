// 参考に観察した組と、実際に車番を割り当てている組を分けて検査する。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { TrainKind } from '../../src/route/types';
import type { TrainCar } from '../../src/world/train-models';
import { fleet7100ForFormation, fleet7100Slot } from '../../src/route/fleet7100';
import { fleet8000 } from '../../src/route/oncoming-stops';
import { createTrainSet, drawnText, renderer } from './headless';
const { createJrTrain } = await import('../../src/world/trains/jr-airport');
const { disposeIntercarGangway } = await import('../../src/world/trains/intercar-gangways');

const [, ...lines]=readFileSync('docs/fleet/units.csv','utf8').trim().split(/\r?\n/);
const rows=lines.map(line=>{
  const [operator,slot,id,order,role,url,date]=line.split(',');
  const numbers=order.split(' ');
  assert.equal(operator,slot.startsWith('jr')?'JR西日本':'南海');
  assert(url.startsWith('https://')&&date==='2026-12-29');
  assert(['own','counter','shared','single','reference'].includes(role));
  if(operator==='南海'){
    assert.equal(id,numbers[0]+'F');
    assert(url.endsWith('/formations/'+id+'/'));
  }
  return {operator,slot,id,numbers,role};
});
const sets=new Map(rows.map(r=>[r.id,r]));
const units=(...ids:string[])=>ids.flatMap(id=>sets.get(id)!.numbers);
const unique=(a:string[])=>assert.equal(new Set(a).size,a.length,'repeated vehicle '+a.join(' '));
unique(rows.map(r=>r.id));
unique(rows.flatMap(r=>r.numbers));
assert.equal(new Set(rows.map(r=>r.slot)).size,15);
const mapped=rows.filter(r=>r.role!=='reference');
const byNumber=new Map(mapped.flatMap(r=>r.numbers.map(n=>[n,r] as const)));
const order=<T>(a:T[],n:boolean)=>n?[...a]:[...a].reverse();
const checked = new Set<string>();
let marks=0;
function inspect(cars:TrainCar[],expected:string[],north:boolean,mode:string){
  assert.equal(cars.length,expected.length);
  for(const [i,c] of cars.entries()){
    const no=expected[i],row=byNumber.get(no)!;
    assert(row&&(row.role===mode||row.role==='shared'||row.role==='single'),no+' '+mode);
    const body=c.object.getObjectByName('train-shell')!.parent!;
    const count=(tag:string)=>body.children.filter(o=>o.name===tag).length;
    const cab=no===row.numbers[0]||no===row.numbers.at(-1);
    const record=()=>checked.add(no+'/'+(north?'N':'W'));
    if(row.slot==='8000'){
      assert.equal(count(no),2);
      assert.equal(count('front-'+no),cab?1:0);
    }else if(row.slot==='jr225'){
      const index=4-row.numbers.indexOf(no);
      assert.equal(c.object.name,'jr225-'+index);
      // 左右の番号用の長方形で、ラベル画像の何行目を指しているかを実メッシュで読む。
      const hit=new Set<number>();
      body.traverse(o=>{
        if(!('geometry' in o))return;
        const g=(o as import('three').Mesh).geometry,uv=g.getAttribute('uv'),p=g.getAttribute('position');
        if(!uv||!p)return;
        for(let k=0;k<p.count;k++){
          if(Math.abs(Math.abs(p.getX(k))-1.438)>.0001||Math.abs(p.getY(k)-1.296)>.038||Math.abs(p.getZ(k)+2.09)>.373)continue;
          const y=(1-uv.getY(k))*256-(index-1)*35;
          if(Math.min(Math.abs(y-99),Math.abs(y-128))<.001)hit.add(Math.sign(p.getX(k)));
        }
      });
      assert.equal(hit.size,2,'JR225 label UV '+no);
    }else{
      assert.equal(c.object.userData.vehicleNumber,no);
      if(row.slot==='7100'||row.slot==='7169'){
        assert.equal(c.object.userData.fleetUnit,row.id);
        assert.equal(count('7100-number-side-'+no),row.slot==='7169'?4:2);
        if(row.slot==='7100')assert.equal(count('7100-number-front-'+no),cab?1:0);
      }else if(row.slot==='9000'){
        assert.equal(count('9000-number-'+no),2);
      }else if(row.slot==='1000'){
        assert.equal(count('1000-number-side-'+no),2);
        assert.equal(count('1000-number-front-'+no),cab?1:0);
      }else assert.equal(row.slot,'jr281');
    }
    record();marks++;
    disposeIntercarGangway(c.object);
  }
}

const fixed: [TrainKind,string[],boolean][]=[
  ['commuter-old',['7157F','7153F'],true],
  ['commuter-old',['7159F','7179F'],true],
  ['commuter-7100-restored',['7169F'],true],
  ['commuter-9000',['9501F','9509F'],true],
  ['commuter-9000',['9511F'],false],
  ['commuter-1000',['1002F','1032F'],true],
  ['commuter-1000',['1001F','1031F'],false],
];
const slots=new Map<number,string>();
for(let i=0;i<1000&&slots.size<20;i++){
  const id=String(i);
  assert.equal(fleet7100Slot('counter:'+id),fleet7100Slot('encounter:'+id));
  slots.set(fleet7100Slot(id),id);
}
assert.equal(slots.size,20);
const used=new Set<number>();
for(let i=0;i<1000;i++)used.add(fleet8000(['commuter-8000'],String(i))!);
assert.deepEqual([...used].sort(),[8007,8008,8009,8010,8011,8012,8013]);

for(const n of [true,false]) {
  for(const [kind,ids,own] of fixed){
    const ns=order(units(...ids),n);
    const cars=createTrainSet(kind,ns.length,renderer,{nambaFirst:n,own7100:own,own1000:own,
      units:order(ids.map(id=>sets.get(id)!.numbers.length),n)});
    inspect(cars,ns,n,own?'own':'counter');
  }
  for(const [slot,id] of slots){
    const sizes=order([4,2],n), kinds:TrainKind[]=['commuter-old','commuter-old'];
    const arr=fleet7100ForFormation(sizes,kinds,n,slot,false).flatMap(u=>u!);
    const numbers=arr.map(c=>c.number);unique(numbers);
    assert(arr.every(c=>byNumber.get(c.number)?.role==='counter'));
    for(const unit of new Set(arr.map(c=>c.unit))){
      assert.deepEqual(arr.filter(c=>c.unit===unit).map(c=>c.number),order(units(unit),n));
    }
    if(slot<5)inspect(createTrainSet(kinds[0],6,renderer,{units:sizes,nambaFirst:n,identity7100:id}),numbers,n,'counter');
  }
  const restored=fleet7100ForFormation([4,4],['commuter-7100-restored','commuter-7100-restored'],n,0,true);
  assert.equal(restored.filter(Boolean).length,1,'復元組を編成内で重複');
  for(const set8000 of used){
    const cars=createTrainSet('commuter-8000',4,renderer,{nambaFirst:n,units:[4],set8000});
    inspect(cars,order(units(set8000+'F'),n),n,'counter');
  }
  for(const kind of ['rapid','haruka'] as const){
    const ns=kind==='rapid'?units('HF409'):units('HA601','HA631');
    drawnText.length=0;
    const cars=createJrTrain(kind,!n,n?'大阪方面':'関西空港',renderer).cars;
    if(kind==='rapid')assert.deepEqual(drawnText.filter(t=>t.endsWith('-5009')),order(ns,false));
    inspect(cars,order(ns,n),n,'counter');
  }
}
for(const no of byNumber.keys())for(const dir of ['N','W'])assert(checked.has(no+'/'+dir),no);
console.log('両方向の登録車番',{sets:mapped.length,vehicles:byNumber.size,directions:checked.size,instances:marks,
  references:rows.length-mapped.length,slots7100:slots.size,sets8000:used.size});
console.log('参考の組は採用前。7169Fは実在1組。9000系は自車と対向が代表車番を共有し得る。');
// この表は写真中の領域。参考編成の車号を、そのままゲームに登録しない。
const [, ...sampleLines]=readFileSync('docs/fleet/number-samples.csv','utf8').trim().split(/\r?\n/);
const samples=sampleLines.map(line=>{
  const [slot,no,view,mark,w,h,l,t,r,b,url]=line.split(',');
  assert(['sea','hill'].includes(view));
  assert(/^\d{4,5}$/.test(no));
  assert(+l>=0 && +t>=0 && +l<+r && +r<=+w && +t<+b && +b<=+h);
  const source=new URL(url);
  assert.equal(source.protocol,'https:');
  if(+w===1200){
    assert.equal(source.hostname,'railfile.jp');
    assert(source.pathname.endsWith('/'+no+'.html'));
  } else {
    assert.equal(source.hostname,'kakeyama.fan.coocan.jp');
    assert(source.pathname.startsWith('/nankai/'));
  }
  return {slot,no,view,mark,x:(+l + +r)/2};
});
for(const slot of new Set(rows.filter(r=>r.operator==='南海').map(r=>r.slot))){
  const bothEnds=samples.filter(s=>s.slot===slot);
  const nos=new Set(bothEnds.map(s=>s.no));
  assert.equal(nos.size,2,slot);
  for(const no of nos)for(const view of ['sea','hill']){
    const labels=bothEnds.filter(s=>s.no===no && s.view===view);
    assert.deepEqual(labels.map(s=>s.mark),slot==='7169'?['1','2']:['1']);
    if(labels.length===2)assert(labels[0].x<labels[1].x);
  }
}
assert.equal(samples.length,56);
console.log('南海13枠の先頭車26両・両面の写真にある車番領域',samples.length);
