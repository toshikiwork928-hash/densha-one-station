() => {
  const c=__densha, st=c.state, list=c.route.stations.slice(st.fromIndex,st.endIndex+1);
  const start=st.train.s,end=list.at(-1).stopS;
  const names=new Set(list.map(o=>o.name)), ties=new Map(), rails=new Map();
  const key=(x,z)=>Math.floor(x/4)*100000+Math.floor(z/4);
  function add(map,x,z,row){let k=key(x,z);if(!map.has(k))map.set(k,[]);map.get(k).push(row)}
  const m=c.camera.matrix.clone(),v=c.camera.position.clone(),platforms={},contact=[];
  c.scene.updateMatrixWorld(true);
  c.scene.traverse(o=>{
    const g=o.geometry;if(!g)return;
    if(o.material?.name==='running-rails'){
      const a=g.attributes.position;
      let p;
      for(let i=0;i<a.count;i+=4){
        v.fromBufferAttribute(a,i+1).lerp(c.camera.position.clone().fromBufferAttribute(a,i+2),.5).applyMatrix4(o.matrixWorld);
        if(p)add(rails,(p.x+v.x)/2,(p.z+v.z)/2,[p,v.clone(),o]);
        p=v.clone();
      }
    }
    if(o.isInstancedMesh&&o.count){
      if(!g.boundingBox)g.computeBoundingBox();
      const size=g.boundingBox.getSize(v);
      if(Math.abs(size.x-2)<.002&&Math.abs(size.y-.14)<.002&&Math.abs(size.z-.22)<.002){
        for(let j=0;j<o.count;j++){
          o.getMatrixAt(j,m);m.premultiply(o.matrixWorld);
          const e=m.elements;add(ties,e[12],e[14],[e[12],e[13],e[14],Math.hypot(e[0],e[2]),o]);
        }
      }
      if(o.name==='station-bench-Shell_Frame'){
        const floors=o.parent.children.filter(f=>names.has(f.userData.platformStation));
        if(floors.length)for(let j=0;j<o.count;j++){
          o.getMatrixAt(j,m);const [x,y,z]=m.elements.slice(12,15);
          const slab=floors.find(f=>Math.abs(f.position.x-x)+.16<=f.geometry.parameters.width/2&&Math.abs(f.position.z-z)+.84<=f.geometry.parameters.depth/2);
          contact.push([floors[0].userData.platformStation,slab?+(y+g.boundingBox.min.y-slab.position.y-slab.geometry.parameters.height/2).toFixed(4):null]);
        }
      }
    }
    const n=o.userData.platformStation;
    if(names.has(n)&&g.parameters?.height){
      (platforms[n]??=[]).push(+(o.position.y+g.parameters.height/2).toFixed(4));
    }
  });
  function near(map,p,fn){
    let k=key(p.x,p.z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const row of map.get(k+i*100000+j)??[])if(fn(row))return true;
    }
    return false;
  }
  const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
  function probe(a,b,live){
    let checked=0,rt=0,tt=0,badr=[],badt=[];
    const z=c.route.extent.from;
    for(let k=Math.ceil((a-z)/.65);z+.65*k<b;k++){
      const s=z+.65*k,t=c.track.trackAt(s),l=c.track.pathLat(s);
      checked++;
      const p=c.track.at(s,l,.27);
      if(!near(ties,p,([x,y,z,w,o])=>Math.abs(y-p.y)<.08&&Math.abs((x-p.x)*t.rx+(z-p.z)*t.rz)<w-.35&&Math.abs((x-p.x)*t.rz-(z-p.z)*t.rx)<.4&&(!live||visible(o)))){
        tt++;if(badt.length<8)badt.push(+s.toFixed(2))
      }
      for(const dl of [-.535,.535]){
        const q=c.track.at(s,l+dl,.38);
        if(!near(rails,q,([a,b,o])=>{
          const dx=b.x-a.x,dz=b.z-a.z,f=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz||1)));
          return Math.hypot(q.x-a.x-f*dx,q.z-a.z-f*dz,q.y-a.y-f*(b.y-a.y))<.09&&(!live||visible(o))
        })){rt++;if(badr.length<8)badr.push(+s.toFixed(2))}
      }
    }
    return {checked,rt,tt,badr,badt}
  }
  window.probeQA=s=>probe(s+5,Math.min(end,s+65),true);
  return {start,end,platforms,benches:contact.length,benchOffsets:[...new Set(contact.map(r=>r[1]))],suspect:contact.filter(r=>r[1]==null||Math.abs(r[1])>.04).slice(0,10),
    ties:ties.size,rails:rails.size,segments:list.slice(1).map((o,i)=>[o.name,probe(i?list[i].stopS:start,o.stopS,false)])};
}
