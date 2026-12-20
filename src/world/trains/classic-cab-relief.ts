// A narrow relief pass on the five existing analogue instrument bezels.
// This never adds/removes an instrument, changes its reading, or alters sight lines.
import * as T from 'three';
import { GeoBatch, M, P } from '../batch';
export function addClassicCabRelief(panel:T.Group, width:number, height:number, radius:number, step:number, dark:boolean){
  const b=new GeoBatch();
  // Recess around each opening, entirely outside the original painted dial and needle.
  const row=(x:number,y:number,inside:number,outside:number,z:number,segments=36)=>{
    for(let i=0;i<segments;i++){
      const f=(j:number,r:number)=>{const a=j*Math.PI*2/segments;return [x+r*Math.cos(a),y+r*Math.sin(a),z];};
      const light=Math.sin((i+.5)*Math.PI*2/segments);
      const col=dark?(light>0?0x62665f:0x333934):(light>0?0xa4a79a:0x6b6d62);
      b.addTris('trim',[...f(i,inside),...f(i,outside),...f(i+1,outside),...f(i,inside),...f(i+1,outside),...f(i+1,inside)],col);
    }
  };
  for(let i=0;i<5;i++)row((i-2)*step,.012,radius+.0078,radius+.011,.002);
  // A narrow rolled lip stays below the lamps, legend, and active pointers.
  b.add('trim',P.box,M(0,-height*.5+.004,-.013,0,width-.08,.006,.024),dark?0x535950:0x8e9487);
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=sx*(width*.5-.025),y=sy*(height*.5-.027);
    // Slot belongs to the four fasteners already present in the cab.
    b.add('trim',P.box,M(x,y,.002,0,.0074,.0015,.0012,0,sx*sy*.38),0x51564d);
  }
  const m=new T.Mesh(b.geometry('trim')!,new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.13}));
  m.name='classic-instrument-recesses'; panel.add(m);
}
