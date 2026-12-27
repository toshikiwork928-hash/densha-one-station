// Only paint the observed surface intersections. These are visual
// marks in the ground-road batches. No road, traffic, or rail control
// points are added by this module.
import type { Vector3 } from 'three';
import type { GeoBatch } from '../batch';
import type { Street, Opening } from '../street-network';

type Axis={mapS:(s:number)=>number;mapL:(l:number)=>number};
type Sample=[number,number];
// Crossing centre and the distance from it to the two curbs along
// and across the railway. The split Route 25 approaches are wider.
const junctions=[
  [8479.15,-13.2,5.95,4.5],[8476.45,31.8,5.95,4.2],
  [8461.59,-13.2,5.95,4.5],[8458.37,31.8,5.95,4.2],
  [8549.62,-17.326,3.14,4.46],[8608.41,-14.496,3.21,4.43],
  [8785.7,21.4,3.2,4.55],[8892.3,25.8,5.3,4.94],
  [8961.8,-49.4,8.91,6.65],[8963.4,26.3,8.62,5.93],
  [9150.6,24.6,4.22,5.13],[9286.5,22.3,4.42,4.65],
  [9445.9,32.7,5.69,5.38],[9694.7,76.5,4.29,3.38],
  [9810.3,82,6.37,4.68],
] as const;

export function nambaCrosswalks(frame:Axis){
  const sign=Math.sign(frame.mapL(1)-frame.mapL(0));
  const nodes=junctions.map(([s,l,u,v])=>({s:frame.mapS(s),l:frame.mapL(l),u,v,split:s===8963.4,
    divided:s<8500?sign*(s>8470?-1:1):0}));
  const painted:{x:number;z:number}[]=[];
  const waiting=new Map<number,Vector3[]>();
  return (b:GeoBatch,lane:Street,road:Vector3[],sl:Sample[],along:number[],openings?:Opening[])=>{
    const width=Math.min(lane.w,lane.first,lane.last);
    if(road.length<2||width<5||lane.cls>3)return;
    const marks:number[]=[];
    const quad=(x:number,y:number,z:number,dx:number,dz:number,
                shift:number,advance:number,w:number,d:number,target=marks)=>{
      // X across the lane, Z away from the junction. Following an
      // approach in the other direction also reverses its left lane.
      const point=(u:number,v:number)=>[x-dz*(shift+u)+dx*(advance+v),y,z+dx*(shift+u)+dz*(advance+v)];
      const a=point(-w/2,-d/2),q=point(w/2,-d/2),c=point(w/2,d/2),p=point(-w/2,d/2);
      target.push(...a,...q,...c,...a,...c,...p);
    };
    for(const site of nodes){
      // The two service approaches at Nambanaka 2 are only 5 m wide.
      if(width<5.2&&site.s!==frame.mapS(9810.3))continue;
      const index=sl.findIndex(([s,l])=>Math.abs(s-site.s)<1&&Math.abs(l-site.l)<.24);
      if(index===-1)continue;
      const start=road[index];
      for(const step of [-1,1]){
        if(!road[index+step])continue;
        // Walk the actual line, including its bends, in world metres.
        // The inside of a curve can be much shorter than its chainage.
        const at=(d:number)=>{
          let p=start;
          for(let k=index+step;road[k];k+=step){
            const v=road[k],w=p.distanceTo(v);
            if(w>d)return p.clone().lerp(v,d/w);
            d-=w;
            p=v;
          }
        };
        const [s,l]=sl[index+step],across=Math.abs(s-site.s)<Math.abs(l-site.l);
        // At Shin-Imamiya only cross the side street south of both
        // carriageways. The middle is an opening through the islands.
        if(site.divided&&!across&&(site.divided!==sign||(s-site.s)*sign>0))continue;
        // Two crossings outside the bridge, none through the inner
        // braced steel frame or its bearings on the central island.
        if(site.divided&&across&&(l-site.l)*(site.l-frame.mapL(0))<0)continue;
        // Two carriageways diverge immediately west of this point.
        // The island and the crossing on that arm are under the rail deck.
        if(site.split&&across&&lane.w<10)continue;
        if(site.split&&width<10&&Math.abs(l-site.l)>.11)continue;
        const from=(across?site.v:site.u)+.96;
        const a=at(from),v=at(from+3.32),end=at(from+4.94);
        if(!a||!v||!end||Math.abs(a.y-end.y)>.036)continue;
        const len=Math.hypot(v.x-a.x,v.z-a.z);
        if(len<3.24)continue;
        const x=(a.x+v.x)/2,y=(a.y+v.y)/2+.007,z=(a.z+v.z)/2,dx=(v.x-a.x)/len,dz=(v.z-a.z)/len;
        if(painted.some(p=>(p.x-x)**2+(p.z-z)**2<12))continue;
        painted.push({x,z});
        const n=Math.floor((width-1.14)/.85);
        for(let i=0;i<n;i++)quad(x,y,z,dx,dz,(i-(n-1)/2)*.85,0,.426,3.23);
        // Approaching vehicles use the left, with space for the gutter.
        if(site.divided&&across){
          if((l-site.l)*site.divided>0)quad(x,y,z,dx,dz,0,2.86,width-1.58,.38);
          // Join the actual ends, including the different skews of
          // the two carriageways. Keep the apron below both roads.
          const tips=[-.425,.425].map(t=>a.clone().set(x-dz*(n-1)*t,y,z+dx*(n-1)*t));
          const other=waiting.get(site.l);
          if(!other)waiting.set(site.l,tips);
          else{
            const [p,q]=tips.flatMap(p=>other.map(q=>[p,q]))
              .sort(([a,b],[c,d])=>a.distanceTo(b)-c.distanceTo(d))[0];
            const span=p.distanceTo(q),gaps=Math.round(span/.85);
            const u=(q.x-p.x)/span,v=(q.z-p.z)/span;
            const asphalt:number[]=[];
            quad((p.x+q.x)*.5,y-.026,(p.z+q.z)*.5,u,v,0,0,8.18,span,asphalt);
            b.addTris('road',asphalt,0x606265);
            for(let k=1;k<gaps;k++)quad(p.x,y,p.z,u,v,0,k*span/gaps,3.23,.426);
            waiting.delete(site.l);
          }
        }else if(width>=7)quad(x,y,z,dx,dz,(width-1.53)*.25,2.86,(width-1.58)*.5,.38);
      }
    }
    // A centre marking on the straight sections of the ordinary avenues.
    // Stop before side streets, shared crossings and the split carriageway.
    if(lane.cls<=2&&width>=7&&width<12){
      const [min,max]=[frame.mapS(8450),frame.mapS(9452)].sort((a,b)=>a-b);
      const lat=frame.mapL(0);
      const road25=frame.mapS(8963.4);
      for(let i=1;i<road.length;i++){
        const [s,l]=sl[i];
        if(s<min||s>max||Math.abs(l-lat)>96||Math.abs(s-road25)<16)continue;
        const a=road[i-1],v=road[i],len=Math.hypot(v.x-a.x,v.z-a.z);
        const avenue=width===11.9&&Math.abs(s-frame.mapS(8469))<29;
        if(len<(avenue?2.45:6.47)||Math.abs(v.y-a.y)>.035)continue;
        const dx=(v.x-a.x)/len,dz=(v.z-a.z)/len;
        const count=Math.max(1,Math.round(len/8.74));
        for(let j=0;j<count;j++){
          const t=(j+.5)/count;
          const k=along[i-1]+t*(along[i]-along[i-1]);
          if(openings?.some(q=>k>q.from-7.31&&k<q.to+7.31))continue;
          const p=a.clone().lerp(v,t);
          if(painted.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<31))continue;
          if(avenue){
            if(len<6.47&&i%3!==1)continue;
            for(const offset of [-1.761,1.761])quad(p.x,p.y+.006,p.z,dx,dz,offset,0,.131,Math.min(len-.22,3.51));
          }else quad(p.x,p.y+.006,p.z,dx,dz,0,0,.132,3.51);
        }
      }
    }
    if(marks.length)b.addTris('lanePaint',marks,0xe5e1d5);
  };
}
