// Inject into the existing tools/namba/drive.js test closure. Only the notch
// changes on the live train. Search two intervals of P5 on independent copies.
// Reach the first screenshot in coast, directly after the turnout restriction.
const {stepTrain:advanceCopy}=await import('/src/sim/train.ts');
function photoPlan(){
 const goal=stations[st.target].stopS-410.17;
 const n=Math.round((7*3600+39*60+22.45-route.startClock-st.t)/.05);
 const env={...c.trainEnv};
 const predict=(first,again,last)=>{
   const q={...st.train};
   let excess=-Infinity;
   for(let j=0;j<n;j++){
     q.notch=j<first||j>=again&&j<last?5:0;
     env.gradePermil=t.gradeAt(q.s);
     advanceCopy(q,env,.05);
     excess=Math.max(excess,q.v*3.6-t.limitAt(q.s));
   }
   return {err:q.s-goal,kmh:q.v*3.6,excess,first,again,last,n,base:step};
 };
 let best;
 for(let first=300;first<=442;first+=4){
   let lo=first,hi=n-60;
   while(hi>=lo){
     const again=(lo+hi)>>1;
     let a=again,b=n-4;
     while(a<b){
       const last=(a+b)>>1;
       if(predict(first,again,last).kmh<71.47)a=last+1;
       else b=last;
     }
     const test=predict(first,again,a);
     if(test.kmh<71||test.err<0)hi=again-1;else lo=again+1;
     if(test.excess>0||test.kmh<71||test.kmh>=72)continue;
     if(!best||Math.abs(test.err)<Math.abs(best.err))best=test;
     if(Math.abs(test.err)<.08)return test;
   }
 }
 if(!best||Math.abs(best.err)>=.31)throw Error('Photo alignment '+JSON.stringify({best,n,start,goal,t:st.t}));
 return best;
}
let smoothPhoto=false;
function photoDrive(){
 if(st.state!=='run'||stations[st.target]?.name!=='粉浜')return false;
 const p=journey.approach??=photoPlan(),j=step-p.base;
 if(j>=p.n)return false;
 c.actions.setNotch(j<p.first||j>=p.again&&j<p.last?5:0);
 return true;
}
window.takePhoto=(view=2)=>timed(()=>{
 while(!journey.approach||step-journey.approach.base<journey.approach.n-1){
   if(step>6800)throw Error('Missed departure '+JSON.stringify(journey.events));
   if(journey.approach&&step-journey.approach.base>=journey.approach.n-20){
     while(mode!==view){c.actions.cycleCamera();mode=(mode+1)%5}
     smoothPhoto=true;
   }
   driver();tick();
 }
 while(mode!==view){c.actions.cycleCamera();mode=(mode+1)%5}
 r.setPixelRatio(ratio);r.setSize(innerWidth,innerHeight,false);
 driver();
 const row=sample('kohama410');
 row.remaining=stations[st.target].stopS-st.train.s;
 row.notch=st.train.notch;
 row.hud=document.getElementById('clock').textContent;
 return row;
});
