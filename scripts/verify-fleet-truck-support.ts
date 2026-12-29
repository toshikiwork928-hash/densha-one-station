import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import type {TrainKind} from '../src/route/types';

const sink:any=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:
 k==='getImageData'?(x:number,y:number,w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}):
 k==='createImageData'?(w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}):
 k==='measureText'?()=>({width:100}):sink,apply:()=>sink,set:()=>true});
Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>sink})},
 window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},matchMedia:()=>({matches:false})});
// Only texture generation is mocked; actual normal train factories and
// final geometry are used, including both JR types and their car rotations.
T.PMREMGenerator.prototype.fromScene=function(){return new T.WebGLRenderTarget(1,1);};
T.PMREMGenerator.prototype.dispose=function(){};
const renderer={compile(){}} as unknown as T.WebGLRenderer;
const {createTrainSet}=await import('../src/world/train-models');
const {createJr225}=await import('../src/world/trains/jr-225-5000');
const {createHaruka281}=await import('../src/world/trains/jr281-haruka');
const types:[string,TrainKind][]=[
 ['7100','commuter-old'],['7169F','commuter-7100-restored'],['6300','commuter-6300'],
 ['8300','commuter-new'],['1000','commuter-1000'],['2000','commuter-2000'],['9000','commuter-9000'],
 ['8000','commuter-8000'],['12000','southern-12000'],['2300','commuter-2300'],['30000','limited-30000'],
 ['50000','limited'],['10000','southern-10000']
];
const registry=types.map(([name,kind])=>{
 const count=kind==='limited'||kind==='commuter-1000'?6:4;
 const own=kind==='commuter-1000'?{nambaFirst:true,own1000:true}:{};
 return {name,cars:createTrainSet(kind,count,renderer,{units:[count],...own})};
});
registry.push({name:'225',cars:createJr225(true,'関西空港',renderer).cars});
registry.push({name:'281',cars:createHaruka281(true,renderer).cars});
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster();
function hits(mesh:T.Mesh,x:number,z:number){
 ray.set(new T.Vector3(x,0,z),new T.Vector3(0,1,0));
 return [...new Set(ray.intersectObject(mesh,false).map(h=>Math.round(h.point.y*1e4)/1e4))].filter(y=>y>=.45&&y<=1.07);
}
const near=(a:number,b:number)=>Math.abs(a-b)<.0002;
let count=0;
for(const {name,cars} of registry)for(const index of [0,1]){
 const car=cars[index],meshes:T.Mesh[]=[];
 car.object.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.getAttribute('color')&&o.geometry.getAttribute('position').count>5000)meshes.push(o);});
 // Largest hardware geometry with vertex colors, not the UV-mapped shell.
 const paint=meshes.sort((a,b)=>b.geometry.getAttribute('position').count-a.geometry.getAttribute('position').count)[0];
 assert(paint,name);
 const mesh=new T.Mesh(paint.geometry,mat),z0=car.length*.5-.25-(name==='1000'?3.12:2.6);
 const pivots=[-z0+(name==='1000'&&index===0?.07:0),z0];
 for(const z of pivots){
   const centre=hits(mesh,.01,z);
   const style=name==='7100'||name==='7169F'?'suspended':'other';
   const endpoint=style==='suspended'?[.771,.961,.931,1.001]:[.767,.955,.9145,.9895];
   if(!process.argv.includes('--baseline')){
      assert(endpoint.every(e=>centre.some(y=>near(y,e))),name+' disconnected pivot '+JSON.stringify(centre));
      assert(centre.some(y=>near(y,.94)),name+' missing floor');
   }
   const side=hits(mesh,.83,z);
   console.log(name,index,z.toFixed(2),JSON.stringify(centre),JSON.stringify(side));
   count++;
 }
 // Capture exact existing geometry outside per-truck support envelopes.
 // Changes anywhere else (doors, roof, lamps, wheel treads) fail reference hash.
 const g=paint.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color');
 const h=createHash('sha256');
 for(let j=0;j<p.count;j++){
    const y=p.getY(j),x=p.getX(j),z=p.getZ(j),dz=Math.min(Math.abs(z-pivots[0]),Math.abs(z-pivots[1]));
    // All added supports fit this envelope; wheel/axle geometry at .43 remains outside it.
    if(y>.44&&y<1.061&&Math.abs(x)<1.20&&dz<1.02)continue;
    h.update([x,y,z,n.getX(j),n.getY(j),n.getZ(j),c.getX(j),c.getY(j),c.getZ(j)].join(',')+';');
 }
 const shapes=createHash('sha256');
 car.object.traverse(o=>{if(o instanceof T.Mesh&&o!==paint){
   const a=o.geometry.getAttribute('position');if(a)shapes.update(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));
 }});
 console.log('HASH',name,index,h.digest('hex'),shapes.digest('hex'));
}
assert.equal(count,60);
