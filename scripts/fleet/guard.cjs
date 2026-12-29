/** 15枠の同じ画角から、対象外の車体の差分を抽出する。撮影環境を揃えて実行。 */
const {readFileSync,writeFileSync} = require('node:fs');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const [before,after,target='1000',table] = process.argv.slice(2);
assert(before&&after&&before!==after, 'node scripts/fleet/guard.cjs BEFORE AFTER [target] [table.csv]');
function load(folder) {
  const r=JSON.parse(readFileSync(join(folder,'report.json'),'utf8'));
  assert.equal(r.forms.length,15);
  assert.equal(new Set(r.forms.map(f=>f.id)).size,15);
  assert(['mid','low'].includes(r.quality));
  assert.deepEqual(r.errors,[]);
  assert(r.frames.length && new Set(r.frames.map(f=>f.name)).size===r.frames.length);
  assert.equal(r.frames.length,210,'両側と前後194枚、ラピート行先16枚');
  // 総枚数が同じでも、片側が重複したり両方の撮影から同じ画角が抜けたりすれば検出する。
  const expected=[], cars=new Map(r.cars.map(c=>[c.key,c]));
  assert.equal(r.cars.length,67);
  assert.equal(cars.size,67);
  assert.deepEqual(r.forms.filter(f=>f.operator==='JR').map(f=>f.id).sort(),['jr225','jr281']);
  assert.deepEqual(r.forms.filter(f=>f.operator==='南海').flatMap(f=>f.kinds).sort(),r.registered);
  for (const {id,kinds,units,operator} of r.forms){
    assert(kinds.length===1 && units.length===1 && Number.isInteger(units[0]) && units[0]>0);
    const suffixes=['front','front-angle','rear','rear-angle'];
    for(let i=1;i<=units[0];i++){
      const key=id+'-'+i, car=cars.get(key);
      assert(car && car.kind===kinds[0] && car.operator===operator,key);
      suffixes.push(i+'-a',i+'-b');
    }
    for(const suffix of suffixes){
      expected.push(id+'-'+suffix);
      if(id==='50000')expected.push(id+'-'+suffix+'-dest');
    }
  }
  assert.deepEqual(r.frames.map(f=>f.name).sort(),expected.sort(),'1両両側・両端の正面と斜め');
  for (const frame of r.frames.filter(f=>f.name.startsWith('50000-'))){
    assert.equal(frame.phase,frame.name.endsWith('-dest')?4500:0);
  }
  for (const side of ['a','b']){
    const png = suffix=>readFileSync(join(folder,'50000-2-'+side+suffix+'.png'));
    assert(!png('').equals(png('-dest')),'列車名から行先への切替 '+side);
  }
  return r;
}
const a=load(before),b=load(after);
for (const field of ['quality','browser','forms','registered']) assert.deepEqual(a[field],b[field],field);
const protectedCars = r=>r.cars.filter(c=>!c.key.startsWith(target+'-'));
assert.deepEqual(protectedCars(a),protectedCars(b),'対象外の車番・扉・向き・連結情報');
assert.equal(a.frames.length,b.frames.length);
const totals=new Map(a.forms.map(f=>[f.id,{checked:0,changed:0}]));
assert(totals.has(target));
const changed=[];
const rows=[['quality','png','eyeX','eyeY','eyeZ','atX','atY','atZ','width','height','ppm','fov','phase',
             'beforeCalls','afterCalls','beforeTriangles','afterTriangles','pngIdentical']];
for(const [i,frame] of a.frames.entries()) {
  const camera = ({name,eye,at,w,h,ppm,fov,phase}) => ({name,eye,at,w,h,ppm,fov,phase});
  assert.deepEqual(camera(frame),camera(b.frames[i]));
  const {name}=frame;
  assert(/^[a-z0-9-]+$/.test(name));
  const id=name.split('-')[0], row=totals.get(id);
  assert(row);
  row.checked++;
  const img = dir => {
    const png=readFileSync(join(dir,name+'.png'));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
    assert.equal(png.readUInt32BE(16),frame.w,name+' 画像幅');
    assert.equal(png.readUInt32BE(20),frame.h,name+' 画像高');
    return png;
  };
  const now=b.frames[i],same=img(before).equals(img(after));
  for (const f of [frame,now]) assert(f.calls>0 && f.triangles>0,name);
  rows.push([a.quality,name+'.png',...frame.eye,...frame.at,frame.w,frame.h,frame.ppm,frame.fov,frame.phase,
             frame.calls,now.calls,frame.triangles,now.triangles,Number(same)]);
  if (id!==target) {
    assert.equal(now.calls,frame.calls,name+' 描画命令数');
    assert.equal(now.triangles,frame.triangles,name+' 三角形数');
  }
  if (!same) {
    row.changed++;
    if(id!==target)changed.push(name);
  }
}
let protectedCount=0;
for(const [id,row] of totals){
  assert(row.checked>0);
  if (id!==target)protectedCount+=row.checked;
  console.log(id, row);
}
assert.deepEqual(changed,[],'対象外の差分 '+changed.join(', '));
assert(totals.get(target).changed, '対象が比較元と同一');
console.log('同一の対象外画像',protectedCount);
if(table)writeFileSync(table,rows.map(r=>r.join(',')+'\n').join(''));
