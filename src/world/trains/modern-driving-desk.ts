// The 1000's integrated instrument slab and separate right-hand monitor are visible
// in Rail Libre's actual cab photograph (exclude the late 1051F and 1007F renewals).
// Only visible relief is created here: train state, live instruments and levers are unmodified.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const edge = new T.MeshStandardMaterial({color:0x444b49,roughness:.58,metalness:.21});
const inner = new T.MeshStandardMaterial({color:0x242b2b,roughness:.59,metalness:.15});
const rub = new T.MeshStandardMaterial({color:0x13191b,roughness:.88});
const screw = new T.MeshStandardMaterial({color:0x777d76,roughness:.44,metalness:.25});
const cylinder = new T.CylinderGeometry(.0067,.0067,.0053,10).rotateX(Math.PI/2);
const slot = new T.BoxGeometry(.0098,.0018,.001);
function part(p:T.Object3D,g:T.BufferGeometry,col:T.Material,x:number,y:number,z:number) {
  const m=new T.Mesh(g,col);m.position.set(x,y,z);p.add(m);
}
function box(p:T.Object3D,x:number,y:number,z:number,w:number,h:number,depth:number,color:T.Material,r=.008){
  part(p,new RoundedBoxGeometry(w,h,depth,2,r),color,x,y,z);
}
function bezel(g:T.Group,x:number,y:number,width:number,height:number){
  const l=x-width/2,r=x+width/2,b=y-height/2,t=y+height/2;
  for(const yy of [b,t]){
    box(g,x,yy,.003,width+.021,.019,.031,edge);
    box(g,x,yy+(yy===t?-.012:.012),.010,width-.007,.006,.018,inner,.002);
  }
  for(const xx of [l,r]){
    box(g,xx,y,.002,.017,height-.011,.030,edge);
    box(g,xx+(xx===l?.011:-.011),y,.009,.006,height-.029,.015,rub,.002);
  }
  for(const sx of [l+.012,r-.012])for(const sy of [b-.004,t+.004]){
    part(g,cylinder,screw,sx,sy,.020); part(g,slot,rub,sx,sy,.0229);
  }
}
export function addModernCabDeskRelief(g:T.Group,kind:'commuter-1000'|'commuter-9000',width:number,height:number) {
  if(kind==='commuter-1000'){
    // Keep the orange/red live speed display uncovered. These are metal rings around the existing modules.
    bezel(g,-.185,0,.904,.350);
    bezel(g,.438,.005,.344,.371);
    box(g,-.03,-height*.49+.014,.024,width-.060,.019,.030,inner);
  }else{
    // 9000 has two separated analogue dials in the central desk. This relief adds only
    // trim and depth; do not infer additional devices from an unrefurbished cab photo.
    box(g,-.018,-height*.44,.008,width-.088,.022,.027,inner);
    for(const s of [-1,1]) {
      const x=s*width*.454;
      box(g,x,0,.006,.027,height-.082,.024,edge);
      for(const y of [-height*.31,height*.31]){
        part(g,cylinder,screw,x,y,.020);
        part(g,slot,rub,x,y,.0229);
      }
    }
  }
}
