import { bedFinish } from './stone';
import { railSky } from './yard-light';
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { namba } from '../../route/routes/namba';
import { profileLat, trackLines, trackSpan } from '../../route/service';
import { GeoBatch, M, P } from '../batch';
import { cullByDistance } from '../cull';
import { nambaFrame } from '../namba-frame';
import { northPart } from './field';
import { terminalSection } from './namba';

// Blend the ballast of rails already drawn by track-mesh with the low
// infill. Scoping by material keeps this off unrelated courses and decks.
type Tint=(s:number,l:number,out:Float32Array,k:number)=>number;
export const yardTints=new WeakMap<THREE.Material,Tint>();
const equipment=new WeakMap<THREE.Scene,THREE.Vector3[]>();
export function openMastSeat(scene:THREE.Scene,p:THREE.Vector3){
  return !equipment.get(scene)?.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<2.78);
}
const start=9300,end=9788;
function gravel(s:number,l:number,out:Float32Array,k:number,amount:number) {
  // Pale shoulder aggregate, dark clinker and local rusty run-off.
  const streak=.42*Math.sin(l*.94+s*.031)+.34*Math.sin(l*.23-s*.071)+.21*Math.cos(s*.432+l*2.6);
  const ageing=Math.max(0,.21+streak);
  const grit=.045*Math.cos(l*8.02-s*2.3);
  out[k]*=1+amount*(-.074+.284*ageing+grit);
  out[k+1]*=1+amount*(-.065-.11*ageing+grit);
  out[k+2]*=1+amount*(-.031-.213*ageing+grit);
}

export function nambaThroat(active:GameContext,mat:THREE.Material,rails:THREE.Material) {
  const frame=terminalSection(active.route);
  if(!frame)return;
  const {track}=nambaFrame(active)!;
  const {scene}=active;
  const s0=frame.mapS(start), scale=(end-start)/(frame.mapS(end)-s0);
  bedFinish(active,mat,s0,scale);
  railSky(active,rails,frame.mapS(9670));
  yardTints.set(mat,(q,x,out,k)=>{
    const s=start+(q-s0)*scale;
    if(s<=start-95||s>=10047)return 0;
    const l=frame.mapL(x);
    gravel(s,l,out,k,Math.max(0,Math.min(1,(s-start+95)/95,(end+65-s)/65)));
    // Fill to part-way up the wood. Add a few mm of unevenness so
    // adjacent shoulders do not occupy exactly the same plane.
    return Math.max(0,Math.min(1,(s-9300)/20,(10047-s)/15))*(.086+.006*Math.sin(.53*s+2.71*l));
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
      uv.set([64+frame.mapL(l)/3.2,frame.mapS(s)/3.2],2*k);
      const t0=.91+.141*Math.sin(l*1.73+s*.084)+.133*Math.sin(l*2.44-s*1.45)
        +.098*Math.sin(s*.17+l*.32);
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
        const at=(q:number)=>track.at(sc+q,u.lat(sc+q)+side*(.397-Math.max(0,Math.abs(q)-1.7)*.15),.347);
        const xs=[-2.31,-1.7,0,1.7,2.31];
        for(let i=1;i<xs.length;i++){
          const p=at(xs[i-1]),r=at(xs[i]), d=r.distanceTo(p);
          const angle=-Math.atan2(r.x-p.x,p.z-r.z);
          metal.add('body',P.box,M((p.x+r.x)/2,p.y,(p.z+r.z)/2,angle,.073,.068,d),0x655143);
          metal.add('body',P.box,M((p.x+r.x)/2,p.y+.033,(p.z+r.z)/2,angle,.048,.006,d),0x958d80);
        }
      }
    }
  }
  // Pick the equipment bays from physical gaps between ALL approach
  // tracks, including the two connecting tracks at each turnout. Save
  // each footprint so a later support cannot be built inside a cabinet.
  const sites:THREE.Vector3[]=[],covers:THREE.Vector3[]=[];
  equipment.set(scene,sites);
  const open=(s:number,l:number,clear:number,span:number)=>{
    for(const line of lines)for(let i=-span;i<=span+.001;i+=.5){
      const u=s+i;
      if(u>=line.from&&u<=line.to&&Math.abs(line.lat(u)-l)<clear)return false;
    }
    return true;
  };
  const fixture=(id:'NM_Peg'|'NM_Witness'|'NM_Relay'|'NM_Drive'|'NM_Duct',
                 s:number,l:number,rot=0,y=.113)=>{
    const p=track.at(s,l,y);
    const duct=id==='NM_Duct';
    if(sites.some(q=>p.distanceToSquared(q)<1.11)||covers.some(q=>q.distanceToSquared(p)<.45))return;
    if(duct)for(let j=-2;j<=2;j+=.25){
      const point=track.at(s+j,l,y);
      if(sites.some(q=>point.distanceToSquared(q)<.56)||covers.some(q=>q.distanceToSquared(point)<.145))return;
    }
    if(duct)for(let j=-2;j<=2;j+=.25)covers.push(track.at(s+j,l,y));
    if(northPart(scene,id,M(p.x,p.y,p.z,-track.trackAt(s).phi+rot)))sites.push(p);
  };
  const aligned=(s:number)=>lines.filter(x=>x.from<=s&&x.to>=s).map(x=>x.lat(s)).sort((a,b)=>a-b);
  for(let k=0;k<86;k++){
    const s=9359+4.749*k+.89*Math.sin(2.31*k);
    const centres=aligned(s);
    for(let i=1;i<centres.length;i++){
      const d=centres[i]-centres[i-1], relay=d>6.8&&(k+i*3)%14===1;
      if(d<4.23||(!relay&&(i+2*k)%5===2))continue;
      const l=centres[i-1]+d*(.5+.118*Math.sin(3*i+.47*k));
      const c=Math.max(centres[i-1]+2.11,Math.min(centres[i]-2.11,l));
      if(!open(s,c,relay?2.68:2.04,1))continue;
      if(relay){
        fixture('NM_Relay',s,c,Math.PI);
        if(open(s+1.44,c,2.59,1))fixture('NM_Relay',s+1.44,c);
        for(const u of [-2.88,-7.31]){
          if(!open(s+u,c,2.3,2))break;
          fixture('NM_Duct',s+u,c);
        }
      }else{
        fixture((k+3*i)%3===1?'NM_Witness':'NM_Peg',s,c);
        if((k+5*i)%4===3&&open(s+1.87,c,2.09,.5))fixture('NM_Witness',s+1.87,c);
      }
    }
  }
  // The actuator is inside neither running gauge. Place its cover on
  // the open shoulder where a neighbouring branch diverges.
  for(const [i,line] of lines.entries())for(const other of lines.slice(0,i)){
    const a=Math.max(line.from,other.from,start),b=Math.min(line.to,other.to,end-4);
    const gap=(s:number)=>Math.abs(line.lat(s)-other.lat(s));
    for(let s=a+2;s<=b;s+=2){
      if((gap(s-2)<.72)===(gap(s)<.72))continue;
      for(const [u,v] of [[line,other],[other,line]]){
        const l=u.lat(s)+Math.sign(u.lat(s)-v.lat(s))*2.46;
        if(!open(s,l,2.27,1))continue;
        const yaw=-Math.atan2(u.lat(s+.5)-u.lat(s-.5),1);
        fixture('NM_Drive',s,l,yaw);
        const side=Math.sign(l-u.lat(s));
        for(const delta of [-.37,.36]){
          const p=track.at(s+delta,l-side*.73,.272);
          metal.add('body',P.box,M(p.x,p.y,p.z,-track.trackAt(s).phi+yaw,1.24,.034,.066),0x7d7164);
        }
      }
    }
  }
  // The low, pale markers seen beside the Southern's crossover follow
  // the outside of the long ties. Keep a gap at each point machine.
  const approach=namba.extraTracks?.find(t=>t.id==='namba-5');
  if(approach)for(let i=-5;i<=7;i++){
    const s=9639.63-3.75*i;
    const l=Math.max(6,profileLat(approach.lat,s))+1.67;
    if(open(s,l,1.48,.5))fixture('NM_Witness',s,l);
  }
  const group=new THREE.Group();group.name='nmb-check-rails';
  metal.build({body:new THREE.MeshLambertMaterial({vertexColors:true})},group);
  scene.add(group);cullByDistance(active,group,280);
}
