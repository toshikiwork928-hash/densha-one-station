import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { namba } from '../../route/routes/namba';
import { trackLines, trackSpan } from '../../route/service';
import { GeoBatch, M, P } from '../batch';
import { cullByDistance } from '../cull';
import { nambaFrame } from '../namba-frame';
import { northPart } from './field';
import { terminalSection } from './namba';

// Blend the ballast of rails already drawn by track-mesh with the low
// infill. Scoping by material keeps this off unrelated courses and decks.
type Tint=(s:number,l:number,out:Float32Array,k:number)=>void;
export const yardTints=new WeakMap<THREE.Material,Tint>();
const start=9300,end=9788;
function gravel(s:number,l:number,out:Float32Array,k:number,amount:number) {
  const ageing=.46+.27*Math.sin(l*.87+s*.091)+.17*Math.sin(l*.153-s*.24)+.10*Math.cos(s*.533+l*3.9);
  const grit=.045*Math.cos(l*8.02-s*2.3);
  out[k]*=1+amount*(.09+.29*ageing+grit);
  out[k+1]*=1+amount*(-.04-.15*ageing+grit);
  out[k+2]*=1+amount*(-.07-.25*ageing+grit);
}

export function nambaThroat(active:GameContext,mat:THREE.Material) {
  const frame=terminalSection(active.route);
  if(!frame)return;
  const {track}=nambaFrame(active)!;
  const {scene}=active;
  const s0=frame.mapS(start), scale=(end-start)/(frame.mapS(end)-s0);
  yardTints.set(mat,(q,x,out,k)=>{
    const s=start+(q-s0)*scale;
    if(s<=start-95||s>=end+65)return;
    gravel(s,frame.mapL(x),out,k,Math.min(1,(s-start+95)/95,(end+65-s)/65));
  });

  // A single surface in the joined deck. Leave concrete gutters on both
  // sides, and slope into the slab before and beyond the switch throat.
  // Even at the crown it stays below the existing .215 / .220 m beds.
  const cols=52, rows=(end-start)/2, count=(cols+1)*(rows+1);
  const pos=new Float32Array(3*count), uv=new Float32Array(2*count), rgb=new Float32Array(3*count);
  const ix:number[]=[];
  for(let i=0;i<=rows;i++){
    const s=start+2*i, t=track.trackAt(s);
    const [a,b]=trackSpan(namba,s);
    for(let j=0;j<=cols;j++){
      const l=a-2.37+(b-a+4.74)*j/cols, k=i*(cols+1)+j;
      const edge=Math.min(1,i,rows-i,(l-a+2.37)*1.7,(b+2.37-l)*1.7);
      const bed=.148+.009*Math.cos(s*.77+l*1.25)+.006*Math.sin(l*4.52-s*.68);
      pos.set([t.x+l*t.rx,t.y+.015+(bed-.015)*edge,t.z+l*t.rz],3*k);
      // Fixed in metres, not stretched across the varying rail spacing.
      uv.set([l/3.2,(s-start)/3.2],2*k);
      const t0=.83+.091*Math.sin(l*.29+s*.27)+.073*Math.sin(l*2.44-s*1.45);
      rgb.fill(t0,3*k,3*k+3);
      gravel(s,l,rgb,3*k,1);
      if(i<rows&&j<cols)ix.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [key,arr] of [['position',pos],['color',rgb],['uv',uv]] as const)
    geometry.setAttribute(key,new THREE.BufferAttribute(arr,key==='uv'?2:3));
  geometry.setIndex(ix);geometry.computeVertexNormals();
  const strip=new THREE.Mesh(geometry,mat);
  strip.name='nmb-yard-ballast';strip.receiveShadow=true;scene.add(strip);
  cullByDistance(active,strip,720);

  const lines=trackLines(namba);
  const metal=new GeoBatch();
  // Crossing check rails and short flared ends. Find crossings from
  // relative rail offsets, including the common throat's crossover.
  for(const [j,line] of lines.entries())for(const other of lines.slice(0,j)){
    const a=Math.max(line.from,other.from,start),b=Math.min(line.to,other.to,end);
    const gap=(s:number)=>Math.abs(line.lat(s)-other.lat(s))-1.07;
    for(let s=a+1;s<=b;s++)if((gap(s-1)<0)!==(gap(s)<0)){
      const sc=s-gap(s)/(gap(s)-gap(s-1));
      for(const [u,v] of [[line,other],[other,line]]){
        const side=Math.sign(u.lat(sc)-v.lat(sc));
        const at=(q:number)=>track.at(sc+q,u.lat(sc+q)+side*(.397-Math.max(0,Math.abs(q)-1.7)*.15),.353);
        const xs=[-2.31,-1.7,0,1.7,2.31];
        for(let i=1;i<xs.length;i++){
          const p=at(xs[i-1]),r=at(xs[i]), d=r.distanceTo(p);
          const angle=-Math.atan2(r.x-p.x,p.z-r.z);
          metal.add('body',P.box,M((p.x+r.x)/2,p.y,(p.z+r.z)/2,angle,.073,.042,d),0x746457);
        }
      }
    }
  }
  // White pegs and relay cabinets occupy only genuine spaces between
  // tracks. Check a longitudinal envelope, including the tightening bends.
  for(let k=0;k<35;k++){
    const s=9363+11.8*k;
    const centres=lines.filter(x=>x.from<=s&&x.to>=s).map(x=>x.lat(s)).sort((a,b)=>a-b);
    for(let i=1;i<centres.length;i++){
      const d=centres[i]-centres[i-1], relay=d>6.8&&(k+i*3)%7===1;
      if(d<4.8||(!relay&&(i+2*k)%3===2))continue;
      const l=(centres[i]+centres[i-1])*.5;
      const safe=lines.every(x=>[-1,0,1].every(u=>
        x.from>s+u||x.to<s+u||Math.abs(l-x.lat(s+u))>(relay?2.54:2.14)));
      if(!safe)continue;
      const p=track.at(s,l,.126);
      northPart(scene,relay?'NM_Relay':'NM_Peg',M(p.x,p.y,p.z,-track.trackAt(s).phi));
    }
  }
  const group=new THREE.Group();group.name='nmb-check-rails';
  metal.build({body:new THREE.MeshLambertMaterial({vertexColors:true})},group);
  scene.add(group);cullByDistance(active,group,280);
}
