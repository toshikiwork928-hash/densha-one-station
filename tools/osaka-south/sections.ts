// Intersect a plane perpendicular to the track with the actual triangles.
// The original rails use the same ballast material as the Namba fan.
import { Vector3 } from 'three';
import assert from 'node:assert/strict';

type Seg=[number,number,number];
type Sample={s:number,l:number,r:number,at:Vector3,rx:number,rz:number,
  paths:Seg[],outline?:number[][],name:string,expect:'shoulder'|'bare'|'platform'};
const round=(x:number)=>+x.toFixed(4);
export function crossSections(c,canonical,measurePhoto=false) {
  const {scene}=c, {track}=canonical;
  const mat=scene.getObjectByName('nmb-yard-ballast')?.material;
  assert(mat,'original bed missing');
  const samples:Sample[]=[];
  const groups=new Map<number,Sample[]>();
  const grid=(x:number)=>Math.floor(x/12);
  const place=(x:number,z:number)=>x*65536+z;
  function add(name:string,a:number,b:number,l:number,r:number,expect:Sample['expect']){
    // Avoid sampling a rail end or station boundary exactly.
    for(let s=a+.337;s<b;s+=2){
      const at=track.at(s,(l+r)/2,0);
      const {rx,rz}=track.trackAt(s);
      const sample:Sample={s,l,r,at,rx,rz,name,expect,paths:[]};
      if(name.startsWith('photo-'))sample.outline=[];
      samples.push(sample);
      const k=place(grid(at.x),grid(at.z));
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k)!.push(sample);
    }
  }
  for(const [l,r] of [[0,9.4],[13.4,22.8]]){
    for(const [a,b] of [[3350,3695],[3770,4070],[4350,4670],[4950,5259],[5332,5800]])
      add('open-'+a+'-'+l,a,b,l,r,'shoulder');
    for(const [a,b] of [[3718,3749],[5281,5312]])add('street-'+a+'-'+l,a,b,l,r,'bare');
    for(const s of [3210,4210,4810])add('island-'+s+'-'+l,Math.max(3210,s-103),s+103,l,r,'platform');
  }
  add('tamade-up',5800,6139,0,9.4,'shoulder');
  add('tamade-island',5905,6115,9.4,19.4,'platform');
  for(const [a,b] of [[6720,6770],[7050,7621],[7698,8370]])add('koya-'+a,a,b,4,9,'shoulder');
  add('street-hagi',7643,7676,4,9,'bare');
  add('tenga-island',6805,7015,4,14.4,'platform');
  add('hagi-island',7933,8107,9,18.4,'platform');
  // Include one slice at the actual train reference as well as the
  // regular two-metre grid. Keep the regular report comparable.
  const target=5180.24489685;
  if(measurePhoto)for(const [a,b] of [[0,9.4],[13.4,22.8]]){
    add('photo-'+a,target-.337,target+.01,a,b,'shoulder');
  }
  const p=new Vector3(),q=p.clone(),r=p.clone();
  let tests=0;
  const lateral=(v:Vector3,row:Sample)=>(v.x-row.at.x)*row.rx+(v.z-row.at.z)*row.rz;
  const delta=(v:Vector3,row:Sample)=>(v.x-row.at.x)*row.rz-(v.z-row.at.z)*row.rx;
  function slice(row:Sample,layer:number) {
    tests++;
    const a=delta(p,row),b=delta(q,row),d=delta(r,row);
    if(Math.min(a,b,d)>=0||Math.max(a,b,d)<0)return;
    const points:number[][]=[];
    function intersect(A:Vector3,B:Vector3,i:number,j:number) {
      if((i<0)===(j<0))return;
      const t=i/(i-j);
      points.push([lateral(A,row)*(1-t)+lateral(B,row)*t,A.y+(B.y-A.y)*t-row.at.y]);
    }
    intersect(p,q,a,b);intersect(q,r,b,d);intersect(r,p,d,a);
    if(points.length!==2)return;
    const [[x,y],[u,v]]=points;
    if(row.outline&&Math.abs(u-x)>.00001){
      // Keep the original vertical coordinate for the diagram. Widths
      // reported below use the 23 mm cut-off instead of these endpoints.
      const shift=(row.r-row.l)/2;
      const a=Math.max(-shift,Math.min(x,u)),b=Math.min(shift,Math.max(x,u));
      const height=(z:number)=>y+(v-y)*(z-x)/(u-x);
      if(b-a>.00001)row.outline.push([layer,a+shift,height(a),b+shift,height(b)].map(round));
    }
    if(Math.max(y,v)<.023)return;
    const h=y===v?0:x+(u-x)*(.023-y)/(v-y);
    const left=y<.023?h:x,right=v<.023?h:u;
    const center=(row.l+row.r)/2;
    const lo=Math.max(row.l,center+Math.min(left,right));
    const hi=Math.min(row.r,center+Math.max(left,right));
    if(hi-lo>.0001)row.paths.push([lo,hi,layer]);
  }
  scene.traverse((m:any)=>{
    if(!m.isMesh||m.isInstancedMesh||m.isBatchedMesh)return;
    const lid=m.name.startsWith('osaka-channel');
    if(m.material!==mat&&!lid)return;
    const layer=lid?2:m.name.startsWith('osaka-shoulders')?1:0;
    const {index,attributes:{position}}=m.geometry;
    const vertex=(v:Vector3,i:number)=>v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m.matrixWorld);
    for(let i=0;i<(index?.count??position.count);i+=3){
      vertex(p,i);vertex(q,i+1);vertex(r,i+2);
      const a=grid(Math.min(p.x,q.x,r.x)-5.1),b=grid(Math.max(p.x,q.x,r.x)+5.1);
      const d=grid(Math.min(p.z,q.z,r.z)-5.1),e=grid(Math.max(p.z,q.z,r.z)+5.1);
      for(let u=a;u<=b;u++)for(let v=d;v<=e;v++){
        const rows=groups.get(place(u,v));
        if(rows)for(const row of rows)slice(row,layer);
      }
    }
  });
  const table={};
  const photo={};
  const failures=[];
  for(const sample of samples){
    const {s,name,paths,l,r,expect}=sample;
    const row=table[name]??={count:0,expect,minimum:100,maximum:0,opening:0,addition:0};
    const used=(layer:number)=>{
      let top=l,maxGap=0,n=0;
      for(const [start,end,type] of paths.sort((a,b)=>a[0]-b[0])){
        if(!(layer&(1<<type)))continue;
        maxGap=Math.max(maxGap,start-top);
        n+=Math.max(0,end-Math.max(start,top));
        top=Math.max(top,end);
      }
      return {n,gap:Math.max(maxGap,r-top)};
    };
    const stone=used(3),all=used(7),added=used(6);
    if(name.startsWith('photo-')){
      const base=used(1),lid=used(4),shoulder=used(2);
      photo[name]={s,l,r,original:base.n,shoulder:shoulder.n,stone:stone.n,lid:lid.n,
        uncovered:r-l-all.n,gap:all.gap,outline:sample.outline};
    }
    row.count++;
    row.minimum=round(Math.min(row.minimum,stone.n));
    row.maximum=round(Math.max(row.maximum,stone.n));
    row.opening=round(Math.max(row.opening,all.gap));
    row.addition=round(Math.max(row.addition,added.n));
    if(expect==='shoulder'?(all.gap>.05||stone.gap>.93):(added.n>.001))
      failures.push([name,round(s),round(all.gap),round(stone.gap),round(added.n)]);
  }
  return {tests,samples:samples.length,table,failures,photo:measurePhoto?photo:undefined};
}
