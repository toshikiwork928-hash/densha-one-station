// Runs in the local game. Verify the scene meshes, not the authoring bounds.
module.exports=async function fit(){
 const ctx=window.__densha,{route,track}=ctx;
 const T=(await import('/src/world/terrain.ts')).getTerrain(ctx);
 const groups={},failures=[],checks={};
 const test=(name,ok,info)=>{
   checks[name]=(checks[name]||0)+1;
   if(!ok&&failures.length<64)failures.push([name,info]);
 };
 const pos=()=>ctx.camera.position.clone();
 ctx.scene.updateMatrixWorld(true);
 ctx.scene.traverse(o=>{
  if(!o.name.startsWith('Koya_Shell_'))return;
  const id=o.name.slice(11);
  for(let j=0;j<o.count;j++){
   const m=o.matrixWorld.clone();o.getMatrixAt(j,m);m.premultiply(o.matrixWorld);
   (groups[id]??=[]).push({m,p:pos().setFromMatrixPosition(m),geo:o.geometry});
  }
 });
 for(const [stem,fan] of [['Tree','Leaves'],['Spire','Needle']]){
  test('crown count',groups[stem].length===groups[fan].length,stem);
  for(let j=0;j<groups[stem].length;j++){
   test('branch origin',groups[stem][j].m.equals(groups[fan][j].m),[stem,j]);
  }
 }
 test('hamadera homes',[0,1,2].every(i=>groups['Home'+i]?.length>0),route.id);
 test('cable ends',groups.Cable?.length===1,route.id);
 const service=groups.Cable[0];
 const station=groups.Eave[0];
 const offset=service.p.clone().applyMatrix4(station.m.clone().invert());
 test('cable gap',Math.abs(offset.x)-7.54-18.25>.19&&Math.abs(offset.z)<.01,offset);
 const structures=route.structures;
 const max={seat:0,abut:0,tunnel:0};
 const nearest=(key,p)=>groups[key].reduce((a,b)=>a.p.distanceTo(p)<b.p.distanceTo(p)?a:b);
 for(const span of structures.filter(s=>s.kind==='bridge')){
  const len=span.to-span.from,big=len>250,n=Math.round(len/(big?52:28));
  for(let k=1;k<n;k++){
   const q=span.from+len*k/n,center=track.at(q,0,big?-6.9:-2.7);
   const shoe=nearest(big?'Large':'Small',center);
   const shaft=nearest('Ashlar',center);
   const distance=shoe.p.distanceTo(center);
   max.seat=Math.max(max.seat,distance);
   test('pier seat',distance<.002,{q,distance});
   const abut=Math.abs(shaft.m.elements[5]+shaft.p.y-(shoe.p.y-.66));
   max.abut=Math.max(abut,max.abut||0);
   test('cap mating datum',abut<.002,{q,abut});
   for(const sign of [-1,1]){
    const top=pos().set(sign*(big?2:1.05/.89),0,0).applyMatrix4(shoe.m);
    test('bearing axis',top.distanceTo(track.at(q,sign*(big?2.2:1.05),big?-6.9:-2.7))<.002,q);
   }
   test('pier bed',shaft.p.y<T.baseY(q,0),q);
  }
  for(let q=span.from+2.5;q<span.to;q+=5)for(const d of [-1,1]){
   const p=track.at(q,d*2.35,0);
   test('rail to deck',nearest('Sill',p).p.distanceTo(p)<.002,q);
  }
 }
 for(const a of structures.filter(s=>s.kind==='tunnel')){
  for(const q of [a.from,a.to]){
   const center=track.at(q,2,0),t=nearest('Kyoshi',center);
   const d=t.p.distanceTo(center);max.tunnel=Math.max(d,max.tunnel);
   test('arch axis',d<.002,{q,d});
   const front=pos().set(0,0,1).applyMatrix4(t.m);
   test('arch faces out',front.distanceTo(track.at(q+(q===a.from?-1:1),2,0))<.16,q);
  }
 }
 for(const yard of T.yards){
  const sta=route.stations[yard.index],s=(sta.platform.from+sta.platform.to)/2;
  if(yard.kind==='halt'){
   const hut=groups[sta.name==='九度山'?'Kudo':'Hut'][0];
   const t=track.trackAt(s);
   const attr=hut.geo.attributes.position;
   for(let j=0;j<attr.count;j++){
    const p=pos().fromBufferAttribute(attr,j).applyMatrix4(hut.m);
    const dx=yard.side*((p.x-t.x)*t.rx+(p.z-t.z)*t.rz);
    test('shelter fence/tactile',dx>2.45&&dx<4.83,{s,dx});
   }
  }
 }
 // Use the game's Vite module URL, including a possible HMR timestamp.
 // A second instance of this module would own an empty scene WeakMap.
 const urls=performance.getEntriesByType('resource').map(r=>r.name)
   .filter(name=>new URL(name).pathname==='/src/world/catenary.ts');
 let poles=[];
 for(const url of [...urls,'/src/world/catenary.ts']){
   poles=(await import(url)).catenaryPoles(ctx.scene);
   if(poles.length)break;
 }
 if(!poles.length)throw Error('missing live catenary positions');
 for(const {s,lat} of poles){
   if(T.structureAt(s)?.kind!=='bridge'||Math.abs(lat)<=2.7)continue;
   const p=track.at(s,lat,0);
   const seat=nearest('Corbel',p);
   test('mast foot',seat.p.distanceTo(p)<.002,{s,lat});
   const end=pos().set(-.976,-.35,0).applyMatrix4(seat.m);
   test('corbel heel',end.distanceTo(track.at(s,Math.sign(lat)*2.31,-.35))<.105,{s,lat});
 }
 test('support count',checks['mast foot']===groups.Corbel?.length,checks['mast foot']);
 for(const {m,p} of groups.Pad??[]){
   const foot=poles.find(({s,lat})=>{const a=track.at(s,lat,0);return Math.hypot(a.x-p.x,a.z-p.z)<.001});
   test('bank footing',foot&&p.y-m.elements[5]<T.sample(foot.s,foot.lat),foot);
 }
 const vegetation=['Bush','Fir','Oak','Spire','Tree'].flatMap(id=>groups[id]);
 for(const x of route.crossings){
  const t=track.trackAt(x.s);
  for(const {p} of vegetation){
   const ds=Math.abs((p.x-t.x)*t.rz-(p.z-t.z)*t.rx);
   const lat=Math.abs((p.x-t.x)*t.rx+(p.z-t.z)*t.rz);
   if(lat<12)test('crossing trunk',ds>x.roadWidth/2+.5,{s:x.s,lat,ds});
  }
 }
 return {counts:Object.fromEntries(Object.entries(groups).map(([key,a])=>[key,a.length])),checks,failures,max};
}
