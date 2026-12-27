// Additional cross-section QA. Walk actual submitted triangles after
// instancing in the same scene as the route test. A firm connection of
// a canopy to its pier is intentional. A pier through a stair is not.
import {Matrix4,Vector3,Ray} from 'three';
import {coordinates} from './volumes';

const stationStreet=new Set(['Hanazono','Median','Inns','Airin','SouthCourt','WestSquare','Sankaku','ColourWall','HanazonoWest',
  'Round','Elbow','Alley','Diagonal','Honmachi','RedRoof','AvenueSpan','CrossFrame','JRBank']);
const forecourt=new Set(['Toho','Seika','Kabuki','Nansan','WestWing','NansanShops','NankaiArcade','Rakuza',
  'CityPassage','CityFront','NambanakaEast']);
const places=new Set(['EbisuGate','Display','Junction','Shikitsu','Grounds','Nipponbashi','Lawn','Lantern','EastRow','TileSite',...stationStreet,...forecourt,
   'Parks','Square','ParkTower','Residence','Centara','Promenade','Arrival','SkyO','Nankai','Swiss','Arena','Hiroba','Approach']);
const houses=new Set(['Gallery','BrickFlats','Rental','Row']);
const shops=new Set(['Arcade','Brick','Outlet','Cafe','Lintel']);
const marker=new Set(['Witness','Peg','Relay','Duct','Drive']);
const gantry=new Set(['Mast','Portal']);
const plant=new Set(['RoofLot','Cooler','Hood','Pipeway','PlantEnd','Motor','MotorB']);
const hall=new Set(['Capital','East','West','Nose','Soffit','Vault','Apron','Brace',...plant]);
const roof=new Set(['Cover','Glazing','Fascia','Arm','Knee','Post','Gable','Arch']);
const viaduct=new Set(['BlueSpan','Bent','Headstock','Stringer']);
const interchange=new Set(['WestGate','Russet','Pearl','Concourse']);
const streetFurniture=new Set(['seating','stations','koya','signs','signals','terminal']);

// Both the shell and local fittings are tested. Only look for cuts
// between different systems, not the attachments of the same module.
function inspect(a:string,b:string){
  if(forecourt.has(a)&&(places.has(b)||streetFurniture.has(b)||hall.has(b)))return true;
  if(plant.has(a)&&plant.has(b))return true;
  if(stationStreet.has(a)&&['Lantern','Lawn'].includes(b))return true;
  if(stationStreet.has(a)&&(streetFurniture.has(b)||stationStreet.has(b)))return true;
  if(a==='Approach'&&['Parks','SkyO','Arrival','Promenade','terminal'].includes(b))return true;
  if(places.has(a))return houses.has(b)||viaduct.has(b)||interchange.has(b)||shops.has(b)||
    gantry.has(b)||['district','town','wiring','piers','crossing','signals','landmarks'].includes(b);
  if(houses.has(a))return houses.has(b)||viaduct.has(b)||interchange.has(b)||shops.has(b)||
    ['district','town','wiring','piers','crossing','landmarks','stations'].includes(b);
  if(marker.has(a))return marker.has(b)||gantry.has(b)||['wiring','signals','signs'].includes(b);
  if(gantry.has(a))return ['Capital','East','West','Nose','stations','terminal','signals','signs'].includes(b);
  if(roof.has(a))return streetFurniture.has(b)||b==='wiring'||b==='crossing';
  if(hall.has(a))return b==='wiring'||b==='seating'||b==='signs'||b==='signals';
  if(shops.has(a))return viaduct.has(b)||['piers','wiring','town','koya'].includes(b);
  if(viaduct.has(a))return b==='town'||b==='crossing'||b==='Concourse'||b==='WestGate';
  if(interchange.has(a))return streetFurniture.has(b)||b==='wiring'||b==='piers'||b==='town';
  return false;
}
type Facet={a:Vector3,b:Vector3,c:Vector3,lo:Vector3,hi:Vector3,id:number,role:string,label:string,origin:string};
type Surface={name:string,part:string,stamp:number,mesh:any};
export function pairs(scene,canonical){
  const {loc}=coordinates(canonical);
  const roles:Surface[]=[],others:Surface[]=[],counts={},findings=[],joints={},seen=new Set();
  const grid=new Map<number,Facet[]>();
  const unit=4;
  const cell=(u:number)=>Math.floor(u/unit);
  const key=(x:number,y:number,z:number)=>(x*4096+z)*128+y;
  const {track}=canonical;
  const anchor=track.trackAt(9150);
  scene.traverse((mesh:any)=>{
    if(!mesh.isMesh||mesh.isBatchedMesh)return;
    const id=mesh.name??'',name=id.replace(/^North_(Shell|Detail)_NM_/,'');
    if(id!==name){
      if(name!=='Crown'&&name!=='Rivet'&&name!=='Web')roles.push({name:id,part:name,stamp:mesh.id,mesh});
      return;
    }
    const tag=mesh.userData.qaPair||mesh.userData.qaLayer||
      (id.startsWith('station-bench')?'seating':/^North_(Shell|Detail)_/.test(id)?'district':null);
    if(!tag||/^StationName_|^(shadow|road|stone|lit|tree|sky|glassPane|nmb-JR-ties)$/.test(id))return;
    others.push({name:tag+'-'+id,part:tag,stamp:mesh.id,mesh});
  });
  const ray=new Ray(),point=new Vector3();
  // An intersection has to be inside the edge by at least 1.5 cm.
  // Shared endpoints and coplanar floor contacts are not obstructions.
  function segment(a:Vector3,b:Vector3,face:Facet){
    ray.origin.copy(a);const len=ray.direction.subVectors(b,a).length();
    if(len<.03)return false;
    ray.direction.multiplyScalar(1/len);
    if(!ray.intersectTriangle(face.a,face.b,face.c,false,point))return false;
    return point.distanceToSquared(a)>.000225&&point.distanceToSquared(b)>.000225&&point.distanceToSquared(a)<len*len;
  }
  function cuts(f:Facet,g:Facet) {
    return segment(f.a,f.b,g)||segment(f.b,f.c,g)||segment(f.c,f.a,g);
  }
  let checked=0,faces=0,ids=0;
  const tr=new Matrix4(),inst=new Matrix4();
  const v=new Vector3(),w=new Vector3(),u=new Vector3(),lo=new Vector3(),hi=new Vector3();
  const combinations=new Map<string,Set<string>>();
  for(const {part:a} of [...roles,...others])if(!combinations.has(a))
    combinations.set(a,new Set(roles.map(({part:b})=>b).filter(b=>inspect(b,a)||inspect(a,b))));
  for(const {part,name,stamp,mesh} of [...roles,...others]){
    const add=name.startsWith('North_');
    const compare=combinations.get(part)!;
    const geometry=mesh.geometry;
    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    const ball=geometry.boundingSphere.clone();
    const pos=geometry.attributes.position,index=geometry.index,num=index?.count??pos.count;
    const read=(p:Vector3,i:number)=>p.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(tr);
    for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(j,inst);tr.multiplyMatrices(mesh.matrixWorld,inst)}
      else tr.copy(mesh.matrixWorld);
      ball.copy(geometry.boundingSphere).applyMatrix4(tr);
      if(Math.hypot(ball.center.x-anchor.x,ball.center.z-anchor.z)>1100+ball.radius)continue;
      const [s,l]=loc(ball.center);
      if(s+ball.radius<8310||s-ball.radius>10355||Math.abs(l)>ball.radius+365)continue;
      const id=++ids,label=name+'@'+(stamp+'.'+j),origin=tr.elements.join(',');
      let m=0;
      for(let k=0;k<num;k+=3){
        read(v,k);read(w,k+1);read(u,k+2);
        lo.copy(v).min(w).min(u);hi.copy(v).max(w).max(u);
        if(hi.y<.24||lo.y>152||Math.hypot(hi.x-lo.x,hi.z-lo.z)>324)continue;
        const a0=cell(lo.x),a1=cell(hi.x),b0=cell(lo.y),b1=cell(hi.y),c0=cell(lo.z),c1=cell(hi.z);
        const f:Facet=add?{a:v.clone(),b:w.clone(),c:u.clone(),lo:lo.clone(),hi:hi.clone(),id,role:part,label,origin}:
          {a:v,b:w,c:u,lo,hi,id,role:part,label,origin};
        faces++;m++;
        for(let x=a0;x<=a1;x++)for(let z=c0;z<=c1;z++)for(let y=b0;y<=b1;y++){
          const coord=key(x,y,z);
          const records=grid.get(coord);
          if(records)for(const g of records){
            if(g.id===id||g.origin===origin&&(g.role===part||
               g.role==='Cooler'&&part==='Pipeway'||g.role==='Pipeway'&&part==='Cooler')||
               g.lo.x>hi.x||g.hi.x<lo.x||g.lo.y>hi.y||g.hi.y<lo.y||g.lo.z>hi.z||g.hi.z<lo.z||
               !compare.has(g.role))continue;
            if(x!==Math.max(a0,cell(g.lo.x))||y!==Math.max(b0,cell(g.lo.y))||z!==Math.max(c0,cell(g.lo.z)))continue;
            checked++;
            if(!cuts(f,g)&&!cuts(g,f))continue;
            const [q,r]=loc(point);
            if(q<8350||q>10355||Math.abs(r)>(q>9530&&r<0?365:258))continue;
            const incident=[g.label,label,Math.floor(q/3),Math.floor(r/3),Math.floor(point.y/3)].join(':');
            if(seen.has(incident))continue;
            seen.add(incident);
            // A base plate sits directly on a platform (datum +1.51).
            // The catenary bracket is fixed to the soffit (9.44 m above
            // deck). Check the 3 mm footing overlap separately from cuts
            // through anything above the car park's horizontal surface.
            const joint=(g.role==='Post'||g.role==='Arch')&&(part==='stations'||part==='koya')&&
                Math.abs(point.y-canonical.track.trackAt(q).y-1.51)<.008?'foot':
              g.role==='CityPassage'&&part==='terminal'&&Math.abs(point.y-9.34)<.001&&
                Math.abs(g.hi.y-9.34)<.001&&Math.abs(f.lo.y-9.34)<.001?'transfer':
              g.role==='RoofLot'&&plant.has(part)&&Math.abs(point.y-canonical.track.trackAt(q).y-9.965)<.002&&
                g.hi.y-g.lo.y<.002&&f.lo.y>=point.y-.004?'rooftop':
              g.role==='Soffit'&&part==='wiring'&&q>=9760&&q<=9940&&point.y>=21.24&&point.y<=21.508?'ceiling':null;
            if(joint){joints[joint]=(joints[joint]??0)+1;continue}
            findings.push({a:g.role,b:part,first:g.label,other:label,s:q,l:r,y:+point.y.toFixed(3),
              root:loc(new Vector3().setFromMatrixPosition(new Matrix4().fromArray(g.origin.split(',').map(Number)))),
              face:[v,w,u].map(v=>[...loc(v),+v.y.toFixed(3)])});
          }
          if(add){
            if(records)records.push(f);
            else grid.set(coord,[f]);
          }
        }
      }
      if(m)counts[name]=(counts[name]??0)+m;
    }
  }
  return {checked,faces,instances:ids,counts,joints,findings};
}
