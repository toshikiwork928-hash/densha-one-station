// Supplement the swept profile with the real vehicle triangles generated
// in the browser. The running game supplies the transforms, including the
// two bogies, the subdivision of the units and the outside camera frames.
async ()=>{
 const c=window.__densha;
 const mod=performance.getEntriesByType('resource').map(e=>e.name).find(s=>s.includes('/deps/three.js'));
 const {Vector3,Matrix4,Triangle,Ray,Box3}=await import(mod);
 const {nambaFrame}=await import('/src/world/namba-frame.ts');
 const {coordinates}=await import('/tools/namba/volumes.ts');
 const frame=nambaFrame(c),{loc}=coordinates(frame);
 const scene=c.scene;
 scene.updateMatrixWorld(true);
 const out={frames:0,parked:{},placements:{},sets:{},maxStep:0,faces:{},
   broad:0,narrow:0,edges:0,wire:0,shoes:0,conflicts:0,issues:[],tops:{}};
 const note=(table,k,n=1)=>table[k]=(table[k]??0)+n;
 const vec=()=>new Vector3();
 const triBox=t=>new Box3().setFromPoints([t.a,t.b,t.c]);
 const hit=vec(),ray=new Ray();
 // A solid crossing has to be inside the segment by >0.5 mm. The
 // collinear case is excluded, as in the separate fixed-structure test.
 const crosses=(a,b,f)=>{
   out.edges++;
   ray.origin.copy(a);
   const d=ray.direction.subVectors(b,a).length();
   if(d<.001)return false;
   ray.direction.multiplyScalar(1/d);
   if(!ray.intersectTriangle(f.a,f.b,f.c,false,hit))return false;
   const u=hit.distanceTo(a);
   return u>.0005&&u<d-.0005;
 };
 const cuts=(f,g)=>crosses(f.a,f.b,g)||crosses(f.b,f.c,g)||crosses(f.c,f.a,g);
 const testFace=new Triangle(vec(),vec().set(1,0,0),vec().set(0,1,0));
 if(!crosses(vec().set(.3,.3,-1),vec().set(.3,.3,1),testFace)||
    crosses(vec().set(.3,.3,-1),vec().set(.3,.3,-.01),testFace))throw Error('segment control');
 const raw=new Triangle();
 function each(g,m,line,visit){
   const p=g.attributes.position,index=g.index,n=index?index.count:p.count;
   const at=(v,i)=>v.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(m);
   for(let i=0;i<n;i+=line?2:3){
     at(raw.a,i);at(raw.b,i+1);
     if(line)raw.c.copy(raw.b);else at(raw.c,i+2);
     visit(raw);
   }
 }
 // Local train geometry is shared among many vehicles and has detailed
 // paint meshes. Split the longest axis first, once per geometry.
 const trees=new Map(),I=new Matrix4();
 function tree(geometry){
   const old=trees.get(geometry);
   if(old)return old;
   const faces=[];
   each(geometry,I,false,t=>faces.push({box:triBox(t),t:t.clone()}));
   function make(list){
     const box=new Box3();
     for(const f of list)box.union(f.box);
     if(list.length<=12)return {box,list};
     const d=box.getSize(vec()),axis=d.x>d.y&&d.x>d.z?'x':d.y>d.z?'y':'z';
     list.sort((a,b)=>(a.box.min[axis]+a.box.max[axis])-(b.box.min[axis]+b.box.max[axis]));
     const mid=list.length>>1;
     return {box,left:make(list.slice(0,mid)),right:make(list.slice(mid))};
   }
   const root=make(faces);
   trees.set(geometry,root);
   return root;
 }
 const local=new Triangle(),localBox=new Box3();
 function overlap(node,line){
   if(!node.box.intersectsBox(localBox))return false;
   if(!node.list)return overlap(node.left,line)||overlap(node.right,line);
   for(const f of node.list){
     if(!f.box.intersectsBox(localBox))continue;
     out.narrow++;
     if(line?crosses(local.a,local.b,f.t):cuts(local,f.t)||cuts(f.t,local))return true;
   }
   return false;
 }
 // Include hidden LODs of the installed architecture. Restrict the test
 // to the deck corridor, preserving the large faces spanning the tracks.
 const grid=new Map(),bin=n=>Math.floor(n/8),idx=(x,z)=>x*65536+z;
 const mid=vec(),rad=vec(),box=new Box3(),mx=new Matrix4();
 const groupName=mesh=>{
   if(mesh.material?.name==='platform-slab'||mesh.name==='pilot-platform-trim')
     return mesh.name==='pilot-platform-trim'?mesh.name:'platform-slab';
   for(let p=mesh;p&&p!==scene;p=p.parent)
     if(/^(North_(Shell|Detail)_NM_|station-board-canopy-なんば|station-hall-新今宮|catenary-(chunk|wire))/.test(p.name))
       return p.name.replace(/^catenary-chunk.*$/,'steel');
 };
 scene.traverse(mesh=>{
   if((!mesh.isMesh&&!mesh.isLineSegments)||mesh.isBatchedMesh)return;
   const name=groupName(mesh);
   if(!name)return;
   const line=!!mesh.isLineSegments;
   const take=t=>{
     box.makeEmpty().expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
     box.getCenter(mid);box.getSize(rad).multiplyScalar(.5);
     const [s,l]=loc(mid),r=Math.hypot(rad.x,rad.z);
     if(s+r<8300||s-r>10070||Math.abs(l)>r+80)return;
     const y=frame.track.trackAt(s).y;
     if(box.min.y>y+6.7+r*.05||box.max.y<y+.22-r*.05)return;
     const f={name,line,box:box.clone(),t:t.clone(),mark:0};
     note(out.faces,name);
     for(let x=bin(box.min.x);x<=bin(box.max.x);x++)for(let z=bin(box.min.z);z<=bin(box.max.z);z++){
       const key=idx(x,z);
       if(!grid.has(key))grid.set(key,[]);
       grid.get(key).push(f);
     }
   };
   if(mesh.isInstancedMesh)for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,mx);mx.premultiply(mesh.matrixWorld);
     each(mesh.geometry,mx,line,take);
   }
   else each(mesh.geometry,mesh.matrixWorld,line,take);
 });
 for(const k of ['steel','catenary-wire','North_Shell_NM_Nose','North_Shell_NM_Post'])
   if(!out.faces[k]&&!out.faces[k.replace('_Shell_','_Detail_')])throw Error('missing '+k+' '+JSON.stringify(out.faces));
 const seen=new Set(),last=new Map(),unique=new Set();
 const mInv=new Matrix4(),q=vec(),carInv=new Matrix4(),meshBox=new Box3(),bodyBox=new Box3(),sbox=new Box3();
 let marker=0;
 function inspect(car,group){
   const name=group.name||'timetable-counter';
   car.updateWorldMatrix(true,true);
   const [s,l]=loc(car.position);
   // Platform 1 is 66 m from the reference axis. The board-side parked
   // formation there must be checked even if it is outside the frustum.
   if(s<8290||s>10065||Math.abs(l)>75)return;
   const prev=last.get(car.id);
   if(prev){
     const d=prev.distanceTo(car.position);
     if(name==='playerTrain')out.maxStep=Math.max(out.maxStep,d);
     if(d<1e-5)return;
     prev.copy(car.position);
   }else last.set(car.id,car.position.clone());
   if(!unique.has(car.id)){
     unique.add(car.id);
     note(out.sets,name);
   }
   note(out.placements,name);
   const parts=[];
   carInv.copy(car.matrixWorld).invert();bodyBox.makeEmpty();
   car.traverseVisible(mesh=>{
     if(!mesh.isMesh)return;
     const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
     if(mats.every(m=>!m.visible||m.transparent&&!m.depthWrite))return;
     if(mesh.isInstancedMesh||mesh.isBatchedMesh||mesh.isSkinnedMesh)throw Error('unsupported car '+mesh.name);
     const geo=mesh.geometry;
     if(!geo.boundingBox)geo.computeBoundingBox();
     mx.multiplyMatrices(carInv,mesh.matrixWorld);
     bodyBox.union(meshBox.copy(geo.boundingBox).applyMatrix4(mx));
     parts.push(mesh);
   });
   if(bodyBox.isEmpty()||bodyBox.max.y<2.5)throw Error('missing car body '+name);
   out.tops[name]=Math.max(out.tops[name]||0,bodyBox.max.y);
   sbox.copy(bodyBox).applyMatrix4(car.matrixWorld);
   const candidates=[];
   marker++;
   for(let x=bin(sbox.min.x);x<=bin(sbox.max.x);x++)for(let z=bin(sbox.min.z);z<=bin(sbox.max.z);z++){
     const list=grid.get(idx(x,z));
     if(list)for(const f of list){
       if(f.mark===marker||!f.box.intersectsBox(sbox))continue;
       f.mark=marker;candidates.push(f);
     }
   }
   for(const mesh of parts){
     const g=mesh.geometry;
     meshBox.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
     mInv.copy(mesh.matrixWorld).invert();
     for(const f of candidates){
       if(!f.box.intersectsBox(meshBox))continue;
       out.broad++;
       if(f.line)out.wire++;
       local.copy(f.t);
       local.a.applyMatrix4(mInv);local.b.applyMatrix4(mInv);local.c.applyMatrix4(mInv);
       localBox.makeEmpty().expandByPoint(local.a).expandByPoint(local.b).expandByPoint(local.c);
       if(!overlap(tree(g),f.line))continue;
       hit.applyMatrix4(mesh.matrixWorld);
       q.copy(hit).applyMatrix4(carInv);
       const [at,lat]=loc(hit);
       const record={name,car:car.id,mesh:mesh.name,part:f.name,s:at,l:lat,y:hit.y,local:q.toArray(),top:bodyBox.max.y};
       if(f.line&&bodyBox.max.y>4.5&&q.y>bodyBox.max.y-.14){
         if(!out.shoes)out.firstShoe=record;
         out.shoes++;
         continue;
       }
       const key=[name,f.name,Math.floor(at/2),Math.floor(lat/2)].join('/');
       out.conflicts++;
       if(!seen.has(key)&&out.issues.length<60){seen.add(key);out.issues.push(record)}
     }
   }
 }
 for(const group of scene.getObjectByName('namba-parked').children){
   out.parked[group.name]=[group.visible,group.children.length];
   for(const car of group.children)inspect(car,group);
 }
 // Always observe the post-update transforms. The outside view keeps
 // even the player's moving closed-door formation positioned.
 const anonymous=new WeakMap();
 function running(group){
   if(!group.visible||!group.isGroup)return false;
   if(group.name)return /^(playerTrain|koya-train|oncoming-|overtake-)/.test(group.name);
   // oncoming-timetable.ts allocates an unnamed group per pooled view.
   // Its children are the actual TrainCar objects, one per vehicle.
   if(!anonymous.has(group))anonymous.set(group,group.children.length>=2&&
      group.children.every(car=>car.getObjectByName('train-shell')));
   return anonymous.get(group);
 }
 function observe(){
   out.frames++;
   for(const group of scene.children)if(running(group))
     for(const car of group.children)inspect(car,group);
 }
 // The game schedules loop again at the end of every frame. A wrapper
 // on window.tick would be overwritten by the first animation request.
 const before=window.observeNambaCars;
 try{
   observe();
   window.observeNambaCars=observe;
   out.result=window.finishNamba();
 }finally{window.observeNambaCars=before}
 return out;
}
