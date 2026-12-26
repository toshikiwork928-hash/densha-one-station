import { fieldSkin } from './field/south-finish';
import { southAtlas } from './field/south';
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import type { CoastData } from './coast-field';
import type { Terrain } from './terrain';

// On the southern route the dry datum follows the line's gradient, up to
// 16 m above the old ocean mesh. Slice the mapped polygons at their own
// corners and at 15 m intervals. Never span a cove with a single long face.
export function southBay(ctx:GameContext,T:Terrain,coast:CoastData,world:(s:number,l:number)=>[number,number]){
  const center=(name:string)=>{
    const st=ctx.route.stations.find(q=>q.name===name);
    return st?(st.platform.from+st.platform.to)/2:NaN;
  };
  const a=center('尾崎'),b=center('みさき公園');
  if(!Number.isFinite(a+b)||!ctx.route.groundFollowsTrack)return ()=>0;
  const lo=Math.min(a,b),hi=Math.max(a,b);
  const level=(s:number)=>Math.max(0,T.dryY(s))*THREE.MathUtils.smoothstep(Math.min(s-lo,hi-s),0,85);
  const pos:number[]=[],col:number[]=[],idx:number[]=[];
  const profile=[0,.011,.065,.13,.23,.33,.5,.75,1];
  if(b<a)profile.reverse().forEach((f,i)=>profile[i]=1-f);
  const surf=new THREE.Color(0x829fa4),deep=new THREE.Color(0x527f94);
  for(const rings of coast.sea){
    const cuts=new Set([lo,hi]),edges:{s:number;l:number;t:number;m:number}[]=[];
    for(const r of rings)for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){
      const s=r[i],t=r[j];
      if(Math.max(s,t)<lo||Math.min(s,t)>hi||s===t)continue;
      if(s>lo&&s<hi)cuts.add(s);
      if(t>lo&&t<hi)cuts.add(t);
      edges.push({s,l:r[i+1],t,m:r[j+1]});
    }
    if(!edges.length)continue;
    for(let s=lo+15;s<hi;s+=15)cuts.add(s);
    const rows=[...cuts].sort((x,y)=>x-y);
    for(let i=1;i<rows.length;i++){
      const u=rows[i-1],v=rows[i],mid=(u+v)/2;
      const bounds=edges.filter(p=>(p.s-mid)*(p.t-mid)<0)
        .map(p=>(s:number)=>p.l+(p.m-p.l)*(s-p.s)/(p.t-p.s)).sort((p,q)=>p(mid)-q(mid));
      for(let j=1;j<bounds.length;j+=2){
        const k=pos.length/3;
        for(const s of [u,v]){
          const l=bounds[j-1](s),r=bounds[j](s),y=level(s)+.108;
          for(const f of profile){
            const [x,z]=world(s,l+(r-l)*f);
            const reach=THREE.MathUtils.smoothstep(Math.abs(l+(r-l)*f-2),300,660);
            pos.push(x,y+reach*Math.max(0,11-y),z);
            const t=(b>a?f:1-f)*(r-l);
            const c=surf.clone().lerp(deep,Math.min(1,t/135));
            col.push(c.r,c.g,c.b);
          }
        }
        const count=profile.length;
        for(let n=k;n<k+count-1;n++)idx.push(n,n+1,n+count,n+count,n+1,n+count+1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx);
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const atlasSouth=southAtlas(ctx);
  if(atlasSouth)fieldSkin(ctx,material,atlasSouth,'water');
  g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));
  const sea=new THREE.Mesh(g,material);
  sea.name='coastal-sea-south';sea.userData.noShadow=true;
  ctx.scene.add(sea);
  return level;
}
