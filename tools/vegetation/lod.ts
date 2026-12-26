// Real GLBs, mock bitmap decoding only. One cluster moved through both cutoffs.
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { EventBus } from '../../src/core/events';
import { loadKoya } from '../../src/world/field/koya';
import { finishForest, plant, plantBeds } from '../../src/world/field/vegetation';
import { reserveRoad } from '../../src/world/road-verge';

const fetch0=globalThis.fetch;
Object.assign(globalThis,{self:globalThis,createImageBitmap:async()=>({width:4,height:4}),
  fetch:(u:any)=>u instanceof URL&&u.protocol==='file:'?Promise.resolve(new Response(
    readFileSync('src/world/field/'+u.pathname.split('/').pop()))):fetch0(u)});
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
for(const low of [false,true]){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),parent=new THREE.Group();
  const ctx:any={scene,camera,events:new EventBus(),envState:{weather:'clear'},route:{}};
  parent.position.set(70,0,200);
  scene.add(parent);
  await loadKoya(ctx,low);
  for(const kind of ['Tree','Spire','Bush'] as const){
    for(const x of [0,10])assert(plant(scene,parent,kind,new THREE.Matrix4().makeTranslation(x,0,0),7,1.5));
  }
  // Late road misses the second trunk but overlaps its crown.
  reserveRoad(ctx,[{x:82,z:192},{x:82,z:209}],2.5);
  // The four exterior shells keep the original soil level and local axes
  // even when the complete site is rotated relative to the tracks.
  const beds = ['Border','Garden','Yard','Hedge'] as const;
  const land = new THREE.Group();
  land.position.set(-230,3,180);
  scene.add(land);
  const anchors=beds.map((_,i)=>new THREE.Matrix4().makeRotationY(.36+i).setPosition(i*13,2.5,0));
  beds.forEach((bed,i)=>plantBeds(ctx,land,bed,[anchors[i]]));
  finishForest(ctx);
  const roots=[0,0,0,0];
  for(const child of land.children as THREE.InstancedMesh[]){
    if(!['Canopy_Tree','Canopy_Bush'].includes(child.name))continue;
    for(let j=0;j<child.count;j++){
      const m=new THREE.Matrix4();
      child.getMatrixAt(j,m);
      const site=Math.round(m.elements[12]/13);
      m.premultiply(anchors[site].clone().invert());
      const [x,y,z]=m.elements.slice(12,15);
      assert(Math.abs(y-[.04,.08,.19,.19][site])<1e-5);
      if(site===0)assert(x>-.48&&x<.15&&Math.abs(z)<1.98,'drain');
      else if(site===1)assert(x>-1.98&&x<1.08&&Math.abs(z)<1.935,'wall');
      else assert(x> -1.06&&x<3.90&&z>-.05&&z<1.01,'gate');
      roots[site]++;
    }
  }
  assert.deepEqual(roots,[5,5,7,7]);

  const objects=parent.children as THREE.InstancedMesh[];
  assert.equal(objects.length,7);
  const matrix=new THREE.Matrix4();
  for(const obj of objects){
    assert.equal(obj.count,1,obj.name);
    obj.getMatrixAt(0,matrix);
    assert.equal(matrix.elements[12],0);
    const pos=obj.geometry.getAttribute('position');
    const v=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      assert(Math.hypot(v.x,v.z)<=1.50001&&v.y<=7.00001,obj.name);
    }
    if(!['Canopy_Tree','Canopy_Spire'].includes(obj.name)){
      const mat=obj.material as THREE.MeshLambertMaterial;
      assert.equal(mat.alphaTest,.34);
      assert(mat.depthWrite && !mat.transparent);
    }
  }
  for(const [trunk,leaf,far] of [['Tree','Leaves','Oak'],['Spire','Needle','Fir']]){
    const get=(id:string)=>objects.find(o=>o.name==='Canopy_'+id)!;
    const a=get(trunk),b=get(leaf),f=get(far);
    const bounds=a.boundingSphere!.clone().union(b.boundingSphere!).union(f.boundingSphere!).applyMatrix4(parent.matrixWorld);
    const near=low?66:122,limit=low?425:635;
    const sequence:[number,string][]=[[1,'near'],[near+9,'near'],[near+16,'far'],[near+4,'far'],[near-2,'near'],
      [limit+8,'far'],[limit+17,'none'],[limit+7,'none'],[limit-3,'far'],[1,'near']];
    for(const [d,want] of sequence){
      camera.position.copy(bounds.center);camera.position.x+=bounds.radius+d;
      ctx.events.emit('frame',{dt:.1,time:1,state:'run'});
      assert.equal(a.visible,b.visible);
      assert(!(a.visible&&f.visible));
      assert.equal(a.visible?'near':f.visible?'far':'none',want);
    }
  }
  console.log(low?'low':'pc','root alignment, four beds, road, leaf depth, GLB envelope, near/far hysteresis OK');
}
