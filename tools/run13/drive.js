(index)=>{
 const c=__densha,st=c.state,r=c.renderer,stations=c.route.stations.slice(st.fromIndex,st.endIndex+1),end=stations.at(-1).stopS;
 const start=st.train.s,plan=[[start,'start',1]],events=[];
 for(const k of ['depart','arrive','ats','doorOpen','doorClose','doorWarning','doorsClosed','overspeed'])c.events.on(k,e=>events.push([k,e.station?.name??e.kind,Math.round(st.train.s),st.t,st.doors,e.judgement??e.active]));
 for(let i=1;i<stations.length;i++){
   const a=stations[i-1],b=stations[i],s=i===1?start:a.stopS,d=b.stopS-s;
   const mid=s+d*.5;
   plan.push([mid,'way'+i,index>=2||['箱作','孝子'].includes(a.name)?4:1]);
   if(index>=2)for(const f of [.18,.34,.68,.83])plan.push([s+d*f,'extra'+i+'-'+f,1]);
   plan.push([b.stopS-94,'in'+i,index>=2||b.name==='みさき公園'?4:1])
 }
 for(const b of c.route.structures??[])if(['bridge','tunnel'].includes(b.kind)&&b.from>start&&b.to<end&&b.to-b.from>50)plan.push([b.from+Math.min(8,(b.to-b.from)*.3),b.kind+Math.round(b.from),1]);
 plan.sort((a,b)=>a[0]-b[0]);
 const dt=1/30,raw=c.events.emit;
 let ticks=0;
 function advance(target){
   c.events.emit=function(k,e){
     if(k==='frame'&&(++ticks%30!==0||index%2))return;
     return raw.call(this,k,e)
   };
   try{
    __advance(5000,dt,()=>st.train.s>=target||__qa.hook());
   }finally{c.events.emit=raw}
   if(st.train.s<target-6&&st.state!=='result')throw Error('stalled '+st.train.s+' '+st.state)
 }
 const stamp=()=>({t:+st.t.toFixed(3),s:+st.train.s.toFixed(3),speed:+(st.train.v*3.6).toFixed(1),state:st.state,doors:st.doors});
 window.driveQA=(s,tag,j)=>{
   if(!j){
     advance(s);
     // Wet runs retain the roof depth pass (updated once every three frames).
     // Advance the cab before refreshing the mask at the new location.
     const save=r.render;
     r.render=function(sc,cam){if(cam!==c.camera)return save.call(this,sc,cam)};
     for(let k=0;k<(index%2?4:1);k++){__qa.hook();tickQA()}
     r.render=save
   }
   __qa.hook();
   const t0=performance.now();tickQA();
   const info={...r.info.render},t1=performance.now();
   const image=r.domElement.toDataURL('image/jpeg',.9),t2=performance.now();
   const visible={};
   c.scene.traverseVisible(o=>{
    if(!o.isMesh)return;
    const key=o.name.startsWith('North_')?'north':o.name.includes('bench-')?'bench':o.material?.name==='running-rails'?'rail':'other';
    visible[key]=(visible[key]||0)+1
   });
   return {tag,j,...stamp(),calls:info.calls,tri:info.triangles,submit:Math.round(t1-t0),readback:Math.round(t2-t0),px:[r.domElement.width,r.domElement.height],camera:c.camera.position.toArray().map(n=>+n.toFixed(2)),lost:r.getContext().isContextLost(),visible,check:probeQA(st.train.s),image}
 };
 window.finishQA=()=>{
   advance(Infinity);
   return {...stamp(),events,penalties:st.penalties,stops:st.stops,ticks,overspeed:st.overspeed}
 };
 return plan
}
