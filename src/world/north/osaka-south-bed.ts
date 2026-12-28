// Osaka keeps the island spacing between stations. The edge of the ballast,
// the concrete inspection strip and the outer coping are separate. Never
// extrude a floor between the Koya, Shiomibashi or depot branches.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import type { Track } from '../../route/track';
import { namba, QUAD } from '../../route/routes/namba';
import { profileLat, trackLines } from '../../route/service';
import { M } from '../batch';
import { cullByDistance } from '../cull';
import { northPart } from './field';
import { yardFinish } from './yard-light';
import type { terminalSection } from './namba';

type Frame = NonNullable<ReturnType<typeof terminalSection>>;
type Axis = (s:number)=>number;
type Pair = [Axis,Axis,number];

// The profile offsets are shared with the operational tracks. At convergences
// stop short of the common bed. Leave the decks over the main roads open.
// Assumptions and insets are in docs/osaka-south/survey.md.
export function southBanks(run:(start:number,end:number,pairs:Pair[])=>void) {
  const lines=trackLines(namba);
  const west=lines[0].lat,east=lines[1].lat;
  const axis=(id:string)=>{
    const line=namba.extraTracks!.find(q=>q.id===id)!;
    return (s:number)=>profileLat(line.lat,s);
  };
  const up=()=>QUAD.upLocal,down=axis('down-local'),koya=axis('koya-up'),split=axis('x-kishinosato');
  const left:Pair=[west,up,.72],right:Pair=[east,down,.64];
  for(const [a,b] of [[3330,3715],[3751,4090],[4330,4690],[4930,5279]])
    run(a,b,[left,right]);
  // At Kishinosato-Tamade the island is east of the up local. There is
  // no platform between the up local and the through line. The trackside
  // views from platform 4 show continuous stone between these two rails.
  const upThrough:Axis=s=>s<6140?up():split(s);
  run(5314,6197,[[west,upThrough,.68]]);
  run(5314,5820,[right]);
  run(6130,6311,[[split,east,.74]]);
  for(const [a,b] of [[6700,6790],[7030,7641],[7678,8390]])run(a,b,[[east,koya,.34]]);
}

function renewal(s:number,l:number) {
  const patch=(a:number,b:number)=>THREE.MathUtils.clamp(Math.min((s-a)/21,(b-s)/16),0,1);
  // Grey replacement stone occupies sections of a single bed and part of
  // its shoulder. Position the changes by physical chainage in either view.
  const outer=THREE.MathUtils.smoothstep(l,15.8,20.4);
  return (1-outer)*(.91*patch(3393,3842)+.55*patch(4753,4974)+.63*patch(5460,5664)
      +.77*patch(5923,6090)*THREE.MathUtils.smoothstep(l,3,7))
    +outer*(.88*patch(4067,4280)+.84*patch(5085,5325)+.47*patch(5580,5850))
    +.42*patch(7210,7544);
}

export function southBedWear(s:number,l:number,rgb:Float32Array|number[],k:number) {
  const amount=Math.min(1,(s-3210)/48,(8440-s)/48);
  if(amount<=0)return 0;
  const azimuth=.86*l+.4*Math.sin(l*1.14);
  const age=.46+.25*Math.sin(.036*s+azimuth)+.17*Math.sin(s*.021-azimuth)+.12*Math.cos(l*3.84+s*.422);
  const fleck=.08*Math.cos(1.72*s+2.46*l)+.05*Math.sin(.86*s+l);
  const fresh=renewal(s,l);
  // Even the recently topped-up grey shoulder holds iron dust from
  // adjoining tracks. The aggregate texture already has a blue highlight.
  rgb[k]*=1+amount*(.124+.47*age+fleck-.045*fresh);
  rgb[k+1]*=1+amount*(.13-.109*age+fleck+.286*fresh);
  rgb[k+2]*=1+amount*(.096-.472*age+fleck+.446*fresh);
  return amount*(.079+.004*Math.cos(.74*s+l));
}

// Preserve the original meshes, spacing and rail seats, including station
// tracks. Timber has a warmer value than the weathered concrete lengths.
export function southTie(s:number,l:number,color:THREE.Color){
  const a=Math.min(1,(s-3210)/40,(8390-s)/40);
  if(a<=0)return color;
  const v=Math.sin(s*.022+l*.7)*.28+Math.cos(s*.01-l)*.18;
  const light=.46+v+.112*Math.sin(5.64*s+l*2.32)+.449*renewal(s,l);
  color.r*=1+(.12+light*.82)*a;
  color.g*=1+(.14+light*1.35)*a;
  color.b*=1+(.15+light*1.95)*a;
  return color;
}

export function betweenLines(ctx:GameContext,frame:Frame,track:Track,mat:THREE.Material){
  const cover=new THREE.MeshLambertMaterial({vertexColors:true});
  yardFinish(ctx,cover);
  const signals=ctx.route.signals??[];
  // The existing 4650 m board is independent of the signal list.
  const blocked=(s:number)=>Math.abs(s-4650)<1.8||signals.some(p=>Math.abs(frame.mapS(s)-p.s)<2.9);
  const lines=trackLines(namba);
  const clear=(s:number,l:number)=>lines.every(line=>s<line.from-1||s>line.to+1||Math.abs(l-line.lat(s))>2.16);
  southBanks((from,to,pairs)=>{
    const rows=Math.ceil((to-from)/1.68),step=(to-from)/rows;
    const xyz:number[]=[],uv:number[]=[],rgb:number[]=[],idx:number[]=[];
    const lids:number[]=[],tone:number[]=[],panels:number[]=[];
    // Longitudinal marks share their material with the terminal equipment.
    // Do not put a marker on a joint at a turnout or in the access strip.
    function witness(s:number,l:number,tall:boolean,narrow=false) {
      if(blocked(s)||!clear(s,l))return;
      const p=track.at(s,l,narrow?.047:.094);
      const phi=track.trackAt(s).phi;
      northPart(ctx.scene,tall||narrow?'NM_Peg':'NM_Witness',narrow?
        M(p.x,p.y,p.z,-phi,.44,.58,.65):
        M(p.x,p.y,p.z,-phi,.87,tall?.89:.77,.92));
    }
    for(const [left,right,width] of pairs){
      const profile=(s:number)=>{
        const l=left(s),r=right(s),half=(r-l)/2;
        const cap=Math.min(4.69,half-width/2);
        return {centre:(l+r)/2,half,cap,fade:Math.min(1,(s-from)/10,(to-s)/10)};
      };
      for(const side of [-1,1]){
        for(let i=0;i<=rows;i++){
          const s=from+step*i,t=track.trackAt(s);
          const {centre,half,cap,fade}=profile(s);
          const offsets=[1.56,Math.min(2.18,(1.56+cap)/2),cap-.188,cap];
          const rough=Math.sin(s*1.34+.3*centre+side)+.34*Math.cos(s*2.1-centre);
          for(let j=0;j<offsets.length;j++){
            const k=xyz.length/3;
            const shoulder=offsets[j]+(j===3?.024*rough:0);
            const l=centre+side*(half-1.56-(shoulder-1.56)*fade);
            const height=[.18,.173,.109,.018][j]+rough*(j===3?.002:.01);
            xyz.push(t.x+t.rx*l,t.y+.014+fade*(height-.014),t.z+t.rz*l);
            // The UV range above 64 omits rail-specific oxide bands.
            uv.push(64+frame.mapL(l)/3.2,frame.mapS(s)/3.2);
            const density=.889+.086*Math.sin(s*1.07+l*2.1)+.059*Math.sin(s*.082+l*.81)-(j===3?.172:0);
            rgb.push(density,density,density);
            southBedWear(s,l,rgb,k*3);
            if(i<rows&&j<3){
              // At the two tapered ends all four cross-section points
              // coincide. Only one triangle per edge has area there.
              if(i)side<0?idx.push(k,k+1,k+4):idx.push(k,k+4,k+1);
              if(i<rows-1)side<0?idx.push(k+1,k+5,k+4):idx.push(k+1,k+4,k+5);
            }
          }
        }
      }
      // Inspection channel with separate grey lids. The surface of
      // the existing wider maintenance bays remains visible between them.
      const slab=(a:number,b:number,w:number,y:number,value:number,foot:number,start=true,end=true)=>{
        const corners:number[][]=[];
        for(const s of [a,b]){
          const t=track.trackAt(s),{centre}=profile(s);
          for(const l of [centre-w/2,centre+w/2]){
            corners.push([t.x+t.rx*l,t.y+y,t.z+t.rz*l]);
          }
        }
        const i=lids.length/3;
        for(const p of corners){
          lids.push(...p);
          tone.push(value,value*.962,value*.916);
        }
        panels.push(i,i+1,i+2,i+1,i+3,i+2);
        // Sharp vertical faces: stop the channel and the lid from floating
        // over the open slab in low side views and on the tapered entries.
        for(const [u,v] of [[0,2],[2,3],[3,1],[1,0]]){
          if((u===1&&!start)||(u===2&&!end))continue;
          const j=lids.length/3,grey=value*.73;
          for(const k of [u,v]){
            const [x,h,z]=corners[k];
            lids.push(x,h,z,x,h+foot-y,z);
            tone.push(grey,grey*.951,grey*.913,grey*.62,grey*.58,grey*.55);
          }
          panels.push(j,j+2,j+1,j+2,j+3,j+1);
        }
      };
      for(let i=1;i<rows-1;i++){
        const a=from+step*i;
        slab(a,a+step,width+.085,.035,.129,.002,i===1,i===rows-2);
        slab(a+.025,a+step-.025,width-.01,.058,.278+.036*Math.cos(i*2.17),.035);
      }
      for(let i=0,s=from+14.52;s<to-13;i++,s+=5.16){
        if(s>=5880&&s<=6130)continue; // Keep the station-side access clear.
        const {centre,half,cap}=profile(s);
        const row=i%14;
        if(row>=12||Math.sin(.066*s+centre)<-.87)continue;
        if(cap<2.72){
          if(cap>=2.317)witness(s,centre-half+2.165,false,true);
          continue;
        }
        const offset=Math.min(2.57,(2.22+cap-.13)/2);
        witness(s,centre-(half-offset),row===0);
        if(half>3.4 && (row%3===0||s>4870&&s<5314))
          witness(s+.78,centre+(half-offset),row===6);
      }
    }
    function add(vertices:number[],colors:number[],indices:number[],material:THREE.Material,name:string,tex?:number[]){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      if(tex)geo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.setIndex(indices);geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,material);
      mesh.name='osaka-'+name+'-'+from+'-'+to;
      mesh.receiveShadow=true;
      ctx.scene.add(mesh);
      cullByDistance(ctx,mesh,625);
    }
    add(xyz,rgb,idx,mat,'shoulders',uv);
    add(lids,tone,panels,cover,'channel');
  });
}
