import { houseTrim } from '../src/world/house-relief';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import * as THREE from 'three';
import { M, P, GeoBatch } from '../src/world/batch';
import { addSenshuBounce, hipSections, houseFinish, ridgeDetail, senshuRange } from '../src/world/field/senshu';

const hits=new Map<string,number>();
for (const route of Object.values(ROUTES)) {
  const inside=senshuRange(route);
  for (let i=1;i<route.stations.length;i++) {
    const a=route.stations[i-1], b=route.stations[i];
    const covered=inside((a.stopS+b.stopS)/2);
    if (covered) {
      const pair=[a.name,b.name].sort().join('/');
      hits.set(pair,(hits.get(pair)??0)+1);
    }
    if ([a.name,b.name].some(n=>['なんば','七道','羽倉崎','りんくうタウン'].includes(n))) assert(!covered);
  }
}
assert.equal(hits.size,19);
assert.deepEqual([...hits.values()].sort((x,y)=>x-y),[...Array(6).fill(10),...Array(13).fill(12)]);
for (const {part} of hipSections) {
  assert.equal(part.count,18);
  assert(part.uv.every(q=>q>=0&&q<=1));
  for(let i=0;i<part.count;i++)assert(part.nrm[i*3+1]>0);
}
let max=0;
for(const [w,d] of [[4,5],[7.5,10],[12,7],[9,9]])for(const full of [false,true])for(const axis of [false,true])for(const hip of [false,true]){
  const b=new GeoBatch(),top=5.85,rise=2.2;
  ridgeDetail(b,w,d,top,rise,axis,hip,0x424242,full);
  houseFinish(b,w,d,top,rise,axis,!hip,full);
  const g=b.geometry('body')!;
  g.computeBoundingBox();
  const box=g.boundingBox!;
  assert(box.min.x>=-w/2-.451 && box.max.x<=w/2+.451);
  assert(box.min.z>=-d/2-.451 && box.max.z<=d/2+.451);
  assert(box.max.y<top+rise+.14 && box.min.y>=0);
  max=Math.max(max,g.attributes.position.count/3);
}
console.log({pairs:hits.size,appearances:[...hits.values()].reduce((p,q)=>p+q,0),max});

// In Tadaoka width is min(lot width - 2.6, 12) for a detached house,
// with a minimum lot of 8.4 m. Inspect the emitted service box, not just
// the nominal center. Its height overlaps both existing rear windows.
for (const w of [5.8, 9, 12]) {
  const b=new GeoBatch(), d=8;
  houseTrim(b,w,d,0xffffff,true,true);
  const p=b.geometry('body')!.attributes.position;
  let vertices=0;
  for (let i=0;i<p.count;i++) {
    if(p.getY(i)>2 || p.getZ(i)<d*.5+.14)continue;
    assert(p.getX(i)>-.27*w+.725 && p.getX(i)<.23*w-.725);
    vertices++;
  }
  assert(vertices>0);
}

// A single draw can include both a house and an unrelated facade.
{
  const group=new THREE.Group(), base=new THREE.MeshLambertMaterial();
  const build=(mixed:boolean)=>{
    const batch=new GeoBatch();
    batch.add('photoFacade',P.plane,M(0,0,0),0xffffff,undefined,'kept');
    if(mixed)batch.add('photoFacade',P.plane,M(1,0,0),0xffffff,undefined,'senshu-shell');
    return batch.build({photoFacade:base},group)[0];
  };
  const mixed=build(true), unmarked=build(false);
  const update=addSenshuBounce(group);
  assert.equal(unmarked.material,base);
  assert(!unmarked.geometry.hasAttribute('skyBounce'));
  assert.notEqual(mixed.material,base);
  const mask=mixed.geometry.getAttribute('skyBounce');
  assert.equal(mask.count,P.plane.count*2);
  for(let i=0;i<mask.count;i++)assert.equal(mask.getX(i),Number(i>=P.plane.count));
  assert.deepEqual(mixed.geometry.userData.partRanges,[{tag:'kept',first:0,count:P.plane.count}]);
  const shader={...THREE.ShaderLib.lambert,uniforms:{}} as THREE.WebGLProgramParametersWithUniforms;
  (mixed.material as THREE.Material).onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  assert.match(shader.fragmentShader,/senshuNight \* vBounce/);
  assert.match(shader.vertexShader,/vBounce = skyBounce/);
  for(const [night,tunnel,expected] of [[0,0,0],[.54,0,0],[1,0,1],[1,1,0],[1,.6,.4]]){
    update(night,tunnel);
    assert.equal(shader.uniforms.senshuNight.value,expected);
  }
}
