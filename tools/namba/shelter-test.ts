// Measure the installed hall in horizontal sections across the four
// running roads. Narrow supports and individual wire hangers can cross
// the openings. A broad roof sheet must never bridge any of the tracks.
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';

type Corner={s:number;l:number;y:number};
type Face=[Corner,Corner,Corner];
const rows=[
  {from:8415,to:8539.8,centre:-4.08,width:4.56},
  {from:8415,to:8539.8,centre:9.2,width:6.76},
  {from:8404.6,to:8529.4,centre:22.48,width:4.56},
];
export function shelterTest(c,frame){
  const hall=c.scene.getObjectByName('station-hall-新今宮');
  assert(hall);
  const inv=hall.matrixWorld.clone().invert(),mat=new Matrix4(),local=new Matrix4();
  const {mapS,mapL}=frame,zero=mapS(8500),side=mapL(0),ds=mapS(8501)-zero,dl=mapL(1)-side;
  const {platform}=c.route.stations.find(s=>s.name==='新今宮');
  const origin=(platform.to+platform.from)/2;
  const point=(p:Vector3)=>({s:8500+(origin-p.z-zero)/ds,l:(p.x-side)/dl,y:p.y});
  const tops:Face[]=[],centres:Corner[]=[];
  hall.traverse(m=>{
    if(!m.isMesh)return;
    const roof=m.name==='North_Shell_NM_Cover';
    const g=m.geometry,pos=g.attributes.position;
    for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
      mat.multiplyMatrices(inv,m.matrixWorld);
      if(m.isInstancedMesh){m.getMatrixAt(j,local);mat.multiply(local)}
      if(roof)centres.push(point(new Vector3().setFromMatrixPosition(mat)));
      const vertex=(k:number)=>new Vector3().fromBufferAttribute(pos,g.index?g.index.getX(k):k).applyMatrix4(mat);
      for(let i=0;i<(g.index?.count??pos.count);i+=3){
        const a=vertex(i),b=vertex(i+1),d=vertex(i+2);
        if(Math.min(a.y,b.y,d.y)<4.21)continue;
        const area=((b.z-a.z)*(d.x-a.x)-(d.z-a.z)*(b.x-a.x))*.5;
        if(area<2.8)continue;
        tops.push([point(a),point(b),point(d)]);
      }
    }
  });
  assert.equal(centres.length,36);
  for(const row of rows)for(let j=0;j<12;j++){
    const s=row.from+(j+.5)*10.4;
    assert.equal(centres.filter(k=>Math.hypot(k.s-s,k.l-row.centre,k.y)<.003).length,1);
  }
  let cuts=0,open=0,covered=0,leastGap=Infinity;
  for(let s=8403.761;s<8541;s+=.329){
    const spans:number[][]=[];
    for(const t of tops){
      const xs=[];
      for(let i=0;i<3;i++){
        const a=t[i],b=t[(i+1)%3];
        if((a.s<s)!==(b.s<s))xs.push(a.l+(s-a.s)*(b.l-a.l)/(b.s-a.s));
      }
      if(xs.length)spans.push([Math.min(...xs),Math.max(...xs)]);
    }
    const intervals:number[][]=[];
    for(const [a,b] of spans.sort((p,q)=>p[0]-q[0])){
      const prev=intervals.at(-1);
      if(!prev||a-prev[1]>.003)intervals.push([a,b]);
      else prev[1]=Math.max(prev[1],b);
    }
    const want=rows.filter(row=>s>=row.from&&s<row.to);
    assert.equal(intervals.length,want.length,JSON.stringify([s,want,intervals]));
    for(const [i,row] of want.entries()){
      const [a,b]=intervals[i];
      assert(Math.abs(a+b-2*row.centre)<.005&&Math.abs(b-a-row.width)<.005);
      if(i)leastGap=Math.min(leastGap,a-intervals[i-1][1]);
      covered++;
    }
    for(const l of [0,4,14.4,18.4]){
      assert(!intervals.some(([a,b])=>l+1.61>a&&l-1.61<b),JSON.stringify([s,l,intervals]));
      open++;
    }
    cuts++;
  }
  assert(Math.abs(leastGap-7.62)<.005);
  return {bays:centres.length,faces:tops.length,cuts,covered,open,leastGap:+leastGap.toFixed(3)};
}
