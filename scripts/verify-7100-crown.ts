// Folded cab crown correction: physical profile while retaining livery coordinates.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildClassicBody } from '../src/world/trains/classic-body';
import { CROWN_START_7100,CROWN_TOP_7100,CROWN_DATUM_7100,lower7100CrownY,HEADLAMP_Y_7100, SECTION_7100 } from '../src/world/trains/c7100-cab';
import { UPPER_BLUE_7100,UPPER_ORANGE_7100 } from '../src/world/trains/c7100-side';
import { COOLER_7100_HEIGHT } from '../src/world/trains/c7100-roof';
import { CLASSIC_WINDSCREENS } from '../src/world/trains/classic-windows';
import { classicSectionWidth } from '../src/world/trains/classic-shell';
const EPS=2e-5,Y0=1.05,L=19.5,zf=-L*.5;
function close(a:number,b:number,t=EPS){assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);}
function containsY(p:THREE.BufferAttribute,y:number,predicate:(x:number,z:number)=>boolean){
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<EPS && predicate(p.getX(i),p.getZ(i))) return true;
  return false;
}
for(const type of ['7100','7169F','6300'] as const)for(const head of [false,true]){
  const ss=type==='6300', top=CROWN_TOP_7100, lamp=HEADLAMP_Y_7100;
  const car=buildClassicBody(type,head?'head':'mid',L,[0]);
  const shell=car.shell.getAttribute('position'),uv=car.shell.getAttribute('uv');
  const verts=car.paint.getAttribute('position');
  car.shell.computeBoundingBox();car.paint.computeBoundingBox();
  close(car.shell.boundingBox!.max.y, top);
  for(let i=0;i<shell.count;i++){
    const original=Y0+uv.getY(i)*(CROWN_DATUM_7100-Y0);
    close(shell.getY(i),lower7100CrownY(original));
  }
  if(!ss){
    // Every actual stripe, aperture and door remains below the unchanged cut.
    for(const y of [...UPPER_BLUE_7100,...UPPER_ORANGE_7100,1.162,3.084,
      ...CLASSIC_WINDSCREENS.flatMap(w=>[w.bottom,w.top])])close(lower7100CrownY(y),y);
    close(lower7100CrownY(CROWN_START_7100),CROWN_START_7100);
    close(lower7100CrownY(CROWN_DATUM_7100),CROWN_TOP_7100);
    // Mid/end wall crown is at exactly same height as side shell.
    assert(containsY(verts,top,(x,z)=>Math.abs(x)<EPS&&Math.abs(z-L/2)<EPS));
    if(!head)assert(containsY(verts,top,(x,z)=>Math.abs(x)<EPS&&Math.abs(z-zf)<EPS));
    // Roof mounted cooler body and pad overlap crown, retain cooler height.
    const coolerZ=head?zf+1.74:-8.4;
    assert(containsY(verts,top-.076,(x,z)=>Math.abs(x)<=.70&&Math.abs(z-coolerZ)<.94));
    assert(containsY(verts,top+COOLER_7100_HEIGHT,(x,z)=>Math.abs(x)<=.70&&Math.abs(z-coolerZ)<.94));
    // Service duct runs within the crown; support rail has contact with shell.
    assert(containsY(verts,top-.055,(x,z)=>Math.abs(Math.abs(x)-.8)<.12&&Math.abs(z)<=1));
    // Roof lowered but raised contact shoe stays at the existing wire height.
    close(car.paint.boundingBox!.max.y,5.226);
  }
  if(head){
    car.head!.computeBoundingBox();
    close(car.head!.boundingBox!.getCenter(new THREE.Vector3()).y,lamp);
    for(const g of car.glows)close(g.y,lamp);
    if(!ss){
      // Box and its two unchanged-size switched lenses are wholly attached
      // to the translated central plane, not trapped below the new roof.
      close(car.head!.boundingBox!.max.y-car.head!.boundingBox!.min.y,.17);
      assert(containsY(verts,lamp-.15,(x,z)=>Math.abs(x)<.45&&z<zf+.3));
      const face=car.face!.getAttribute('position'),fuv=car.face!.getAttribute('uv');
      // Check face/side coincidence for every row across the upper crown.
      const rows=new Map<number,{i:number,x:number}>();
      for(let i=0;i<face.count;i++){
        const original=Y0+fuv.getY(i)*(CROWN_DATUM_7100-Y0);
        close(face.getY(i),lower7100CrownY(original));
        const y=Math.round(face.getY(i)*1e5), x=face.getX(i);
        if(face.getY(i)>3.41 && (!rows.has(y)||x>rows.get(y)!.x))rows.set(y,{i,x});
      }
      for(const {i} of rows.values()){
        const a=new THREE.Vector3().fromBufferAttribute(face,i);
        let found=false;
        for(let j=0;j<shell.count;j++) if(a.distanceTo(new THREE.Vector3().fromBufferAttribute(shell,j))<EPS){found=true;break;}
        assert(found,'Head crown and side seam must coincide');
      }
      assert(rows.size>=6);
    }
  }
  console.log(type,head?'head':'mid',{shellTop:car.shell.boundingBox!.max.y,shoe:car.paint.boundingBox!.max.y,roofMounts:ss?'control':'verified',lamp:head?lamp:null});
}
