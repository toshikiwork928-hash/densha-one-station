import assert from 'node:assert/strict';
import * as T from 'three';
import type { TrainKind } from '../src/route/types';
import type { TrainCar } from '../src/world/train-models';
const sink:any = new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:
  k==='getImageData'?(x:number,y:number,w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}):
  k==='createImageData'?(w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}):
  k==='measureText'?()=>({width:100}):sink,apply:()=>sink,set:()=>true});
Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>sink})},
  window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},matchMedia:()=>({matches:false})});
T.PMREMGenerator.prototype.fromScene=function(){return new T.WebGLRenderTarget(1,1);};
T.PMREMGenerator.prototype.dispose=function(){};
const renderer={compile(){}} as unknown as T.WebGLRenderer;
const {createTrainSet}=await import('../src/world/train-models');
const {createJr225}=await import('../src/world/trains/jr-225-5000');
const {createHaruka281}=await import('../src/world/trains/jr281-haruka');
const {placeCar}=await import('../src/world/emu');
const {disposeIntercarGangway,placeIntercarGangway}=await import('../src/world/trains/intercar-gangways');

const kinds:TrainKind[]=['commuter-old','commuter-7100-restored','commuter-6300','commuter-new',
  'commuter-1000','commuter-2000','commuter-9000','commuter-8000','southern-12000','commuter-2300',
  'limited-30000','limited','southern-10000'];
const carsOf=(kind:TrainKind,units:number[],nambaFirst:boolean,unitKinds?:TrainKind[])=>
  createTrainSet(kind,units.reduce((a,b)=>a+b),renderer,{units,nambaFirst,unitKinds});
const constructs = (n:boolean) => [...kinds.map(k=>{
  const units=k==='limited'||k==='commuter-1000'?[6]:k==='commuter-2300'||k==='commuter-2000'?[2,2]:
    k==='commuter-new'||k==='commuter-old'||k==='commuter-7100-restored'||k==='commuter-6300'||k==='commuter-9000'?[4,2]:[4];
  return {name:k,cars:carsOf(k,units,n),couplerOnly:-1};
}),{name:'jr225',cars:createJr225(n,'関西空港',renderer).cars,couplerOnly:-1},
  {name:'jr281',cars:createHaruka281(n,renderer).cars,couplerOnly:n?3:6},
  {name:'southern/free',cars:carsOf('southern-10000',[4,4],n,n?['commuter-old','southern-10000']:['southern-10000','commuter-old']),couplerOnly:-1},
  {name:'southern premium/free',cars:carsOf('southern-12000',[4,4],n,n?['commuter-8000','southern-12000']:['southern-12000','commuter-8000']),couplerOnly:-1},
  {name:'6300/2000 probe',cars:carsOf('commuter-6300',[4,2],n,['commuter-6300','commuter-2000']),couplerOnly:-1},
];
function place(cars:TrainCar[],radius:number,grade:number) {
  const track=(s:number)=>new T.Vector3(radius*(1-Math.cos(s/radius)),.38+s*grade,radius*Math.sin(s/radius));
  let s=0;
  for(const c of cars){
    placeCar(c.object,track(s+2.85),track(s+c.length-2.85));
    s+=c.length;
  }
}
function meshFor(car:TrainCar) {
  const lod=car.object.getObjectByName('intercar-connection-lod') as T.LOD|undefined;
  if(lod)return {lod,mesh:lod.children[0] as T.Mesh};
}
const pivot=new T.Vector3(), normal=new T.Vector3();
const cam=new T.PerspectiveCamera(45,1,.1,500);
let pairs=0, tests=0;
for(const n of [true,false])for(const {name,cars,couplerOnly} of constructs(n)){
  assert.equal(meshFor(cars[0]),undefined,name+' boot on exposed front');
  for(const [r,grade] of [[1e8,0],[90,.055],[-90,-.055]]){
    place(cars,r,grade);
    for(let i=1;i<cars.length;i++) {
      const {lod,mesh}=meshFor(cars[i])!;
      assert(lod.visible,name+' missing posed connector');
      const g=mesh.geometry,p=g.getAttribute('position'),normals=g.getAttribute('normal');
      assert.equal(mesh.name==='intercar-coupler-only',i===couplerOnly,name+' passage decision');
      const fabric = mesh.name==='intercar-gangway-fabric';
      assert.equal(p.count,i===couplerOnly ? 8 : fabric ? 704 : 416);
      assert.equal(g.index!.count,i===couplerOnly ? 24 : fabric ? 4056 : 2328);
      for(let k=0;k<p.count;k++) {
        pivot.fromBufferAttribute(p,k);
        assert(Number.isFinite(pivot.x+pivot.y+pivot.z),name);
        assert(Math.abs(pivot.x)<.78 && pivot.y>.55&&pivot.y<3.65 && pivot.z<0,name+' crossed body envelope '+pivot.toArray());
        normal.fromBufferAttribute(normals,k);
        assert(normal.lengthSq()>.98&&normal.lengthSq()<1.02,name+' invalid normal');
      }
      // The far end remains bolted to the rear-car pose. On a curve and grade
      // the preceding side of the bellows changes but the camera-side flange does not.
      if (r!==1e8 && i!==couplerOnly) {
        const a0 = new T.Vector3().fromBufferAttribute(p,0);
        const b0 = new T.Vector3().fromBufferAttribute(p,p.count-8-24);
        cars[i-1].object.position.x += .065;
        placeIntercarGangway(cars[i].object);
        assert(a0.distanceTo(pivot.fromBufferAttribute(p,0))>.064,name+' ahead flange not following');
        assert(b0.distanceTo(pivot.fromBufferAttribute(p,p.count-8-24))<.00001,name+' rear flange moved');
        cars[i-1].object.position.x -= .065;
        placeIntercarGangway(cars[i].object);
      }
      cars[i].object.updateMatrixWorld(true);
      const center=new T.Vector3().setFromMatrixPosition(lod.matrixWorld);
      cam.position.copy(center).add(new T.Vector3(0,0,135));cam.updateMatrixWorld();
      lod.update(cam);assert.equal(mesh.visible,false,name+' near-only camera cull');
      cam.position.copy(center).add(new T.Vector3(0,0,12));cam.updateMatrixWorld();
      lod.update(cam);assert.equal(mesh.visible,true,name+' near visibility');
      tests++;
    }
  }
  pairs+=cars.length-1;
  for(const c of cars){disposeIntercarGangway(c.object);assert.equal(meshFor(c),undefined);}
}
console.log({registered:15,representativeFormations:36,articulatedPairs:pairs,placementChecks:tests});
