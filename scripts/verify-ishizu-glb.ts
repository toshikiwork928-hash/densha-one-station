import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {EventBus} from '../src/core/events';
import type {GameContext} from '../src/core/context';
import {ROUTES} from '../src/route';
import {islandOffset} from '../src/route/service';
import {buildTrack} from '../src/route/track';
import {loadGardenTrees,gardenTree} from '../src/world/field/garden-trees';
import {installIshizuShore,loadIshizuShore} from '../src/world/field/ishizu-shore';
import {loadIshizuBridge} from '../src/world/field/ishizugawa';
import {buildCoastalLandmarks} from '../src/world/coastal-landmarks';
import {coastalDeckBounds} from '../src/world/structures';
import {buildCatenary,catenaryPoles} from '../src/world/catenary';
import {checkClearance} from '../src/debug/clearance';

const request=globalThis.fetch;
Object.assign(globalThis,{self:globalThis,createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop()))});
let n=0;
for(const src of Object.values(ROUTES)){
  const st=src.coastalLandmarks?.find(l=>l.label==='石津川橋梁');
  if(!st)continue;
  const route={...src,coastalLandmarks:[st]},track=buildTrack(route);
  const ctx={route,track,scene:new THREE.Scene(),events:new EventBus(),
    renderer:{capabilities:{getMaxAnisotropy:()=>1},shadowMap:{enabled:true}}} as unknown as GameContext;
  const dir=(st.reversed??src.id.endsWith('-up'))?-1:1;
  const centre=route.tracks.reduce((a,l)=>a+l+islandOffset(route,l,st.s),0)/2;
  const bounds=coastalDeckBounds(ctx);
  buildCatenary(ctx);
  const poles=catenaryPoles(ctx.scene).filter(p=>Math.abs(p.s-st.s)<46);
  for(const low of [true,false]){
    ctx.scene=new THREE.Scene();
    await loadGardenTrees(ctx,low);
    const sample={flat:null,textured:[],size:new THREE.Vector3(1.4,2,1.4)};
    // The 430 m probe can land in one of the two station frontages.
    // Check the bridge cutoff on both sides and the outer station limits.
    const ends:{from:number;to:number}[]=src.stations.filter(t=>['石津川','諏訪ノ森'].includes(t.name)).map(t=>t.platform);
    assert.equal(ends.length,2);
    // The garden kit continues from Ishizugawa through Minato to 110 m
    // short of Sakai centre. Derive limits independently from station data.
    const mid=(name:string)=>{
      const p=src.stations.find(t=>t.name===name)!.platform;
      return (p.from+p.to)/2;
    };
    if(src.stations.some(t=>t.name==='湊')){
      const start=mid('石津川'), end=mid('堺'), sign=Math.sign(end-start);
      // Through-route concatenation can put the nominal limit 2e-12 m
      // outside its physical coordinate. Probe both sides at 1 mm instead.
      const limit=end-sign*110;
      const insideLimit=limit-sign*.001;
      ends.push({from:Math.min(start,insideLimit),to:Math.max(start,insideLimit)});
      for(const at of [start,mid('湊'),insideLimit])assert(gardenTree(ctx,at,20,sample,2),src.id);
      assert(!gardenTree(ctx,limit+sign*.001,20,sample,2),src.id);
      assert(!gardenTree(ctx,limit+sign,20,sample,2),src.id);
    }
    const inside=(s:number)=>Math.abs(s-st.s)<=425||ends.some(p=>s>=p.from&&s<=p.to);
    for(const sign of [-1,1]){
      assert(gardenTree(ctx,st.s+sign*425,2,sample,2));
      const probe=st.s+sign*430;
      assert.equal(!!gardenTree(ctx,probe,2,sample,2),inside(probe));
    }
    for(const p of ends){
      const edge=p.from<st.s?p.from:p.to;
      assert(gardenTree(ctx,edge,20,sample,2));
      const beyond=edge+Math.sign(edge-st.s);
      assert.equal(!!gardenTree(ctx,beyond,20,sample,2),inside(beyond),src.id);
    }
    assert(!gardenTree(ctx,Math.max(st.s+425,...ends.map(p=>p.to))+1,12,sample,2));
    assert(!gardenTree(ctx,Math.min(st.s-425,...ends.map(p=>p.from))-1,12,sample,2));
    assert(!gardenTree(ctx,st.s,100,sample,2));
    assert(!gardenTree(ctx,st.s,12,sample,.8));
    const variants=new Set<THREE.BufferGeometry>();
    for (const lat of [20,21]){
      const near=gardenTree(ctx,st.s,lat,sample,2);
      assert(near);
      const {model,k}=near, part=model.textured[0];
      variants.add(part.geo);
      assert.equal(!!part.lod,!low);
      assert(model.size.y*k<=4.00001);
      const p=part.geo.attributes.position;
      for(let i=0;i<p.count;i++){
        assert(k*Math.hypot(p.getX(i),p.getZ(i)) <= Math.hypot(1.4,1.4)+.00001);
      }
    }
    assert.equal(variants.size,2);
    await loadIshizuBridge(ctx,low);
    const root=ctx.scene.getObjectByName('Ishizugawa_2021');
    assert(root);
    assert.equal(!!root.getObjectByName('Detail_Truss'),!low);
    installIshizuShore(ctx,low,await loadIshizuShore(ctx,low));
    const shore=ctx.scene.getObjectByName('IshizuShore_2021');
    assert(shore && shore.matrixWorld.equals(root.matrixWorld));
    assert.equal(!!shore.getObjectByName('Detail_South'),!low);
    let shoreTris=0;
    shore.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      shoreTris+=o.geometry.index.count/3;
      const b=new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position as THREE.BufferAttribute);
      assert(b.max.y < -8.45);
      if(o.name.startsWith('Shell_'))assert(b.min.y < -12.6 && b.max.y > -9);
      // Neither temporary support can extend into the river facing.
      const south=o.name.endsWith('South');
      const col=south ? [-11.91,-5.99,44.25] : [-7.89,-6.27,-44.25];
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        if(p.getX(i)<col[0]-2||p.getX(i)>col[1]+2)continue;
        assert(Math.abs(p.getZ(i)-col[2])>.61);
      }
    });
    buildCoastalLandmarks(ctx);
    const r=await checkClearance(ctx);
    assert.deepEqual(r.hits,[],src.id);
    let tris=0;
    const steel=root.getObjectByName('Shell_Girders') as THREE.Mesh;
    const girder=new THREE.Box3().setFromBufferAttribute(steel.geometry.attributes.position as THREE.BufferAttribute);
    assert(Math.abs(girder.min.y-.02)<.001);
    let outer=-Infinity,nearest=Infinity;
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      tris+=o.geometry.index.count/3;
      if(o.name.endsWith('_Girders'))return;
      const q=o.geometry.attributes.position;
      for(let i=0;i<q.count;i++)outer=Math.max(outer,q.getX(i));
    });
    assert(shoreTris>0);
    assert.equal(tris+shoreTris,r.tris,'duplicated fallback');
    for(let k=-45;k<=45;k++){
      const s=st.s+k*dir;
      const deck=bounds(s).map(l=>(l-centre)*dir).sort((a,b)=>a-b);
      assert(outer<deck[0]&&deck[0]+.25<girder.min.x&&deck[1]-.25>girder.max.x,src.id+' '+deck);
      const p=new THREE.Vector3(0,0,-k).applyMatrix4(root.matrixWorld);
      assert(p.distanceTo(track.at(s,centre,0))<.01);
    }
    for(const p of poles){
      const x=(p.lat-centre)*dir;
      nearest=Math.min(nearest,Math.abs(x)-girder.max.x,x-outer);
    }
    console.log(src.id,low?'lite':'full',r.tris,r.hits.length,poles.length,nearest,outer);
    assert(nearest>.31); // 620 mm bridge base plate in catenary.ts
    n++;
  }
}
assert.equal(n,24);
