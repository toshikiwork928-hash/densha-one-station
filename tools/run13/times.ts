import {ROUTES} from '../../src/route';
import {createState, departureTime} from '../../src/game/state';
import {realTrainFor} from '../../src/route/real-diagram';
for(const [index,time] of (['noon','night','evening','night'] as const).entries()){
 const id='izumisano-wakayamako'+(index%2?'-up':''),r=structuredClone(ROUTES[id]),service=index<2?'local':'southern';
 r.timeOfDay=time;
 const sel={routeId:id,stageId:'all',service,mode:'normal',vehicles:{}} as const;
 createState(r,structuredClone(sel));
 const [a,b]=[[0,12],[2,14],[13,14],[0,1]][index];
 const st=createState(r,{...sel,stageId:a+'-'+b});
 const train=realTrainFor(r,service,a,b);
 console.log(JSON.stringify({index,id,time,service,from:st.fromIndex,to:st.endIndex,no:train?.no,clock:r.startClock,stops:r.stations.slice(a,b+1).map((s,i)=>[s.name,s.stopS,s.scheduledArrival,departureTime(r,i+a)])}))
}
