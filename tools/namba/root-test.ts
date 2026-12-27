// Compare the roots in each Blender garden with the actual InstancedMesh
// placements AFTER pavement rejection, orientation and LOD registration.
import {Matrix4,Vector3,type InstancedMesh} from 'three';
import roots from '../../src/world/field/namba-garden.json';
import {coordinates} from './volumes';
import type {GameContext} from '../../src/core/context';

type Placement={world:Matrix4,mesh:InstancedMesh,used:boolean};
const canopy={
  Tree:['Tree','Leaves','Oak'],Spire:['Spire','Needle','Fir'],Bush:['Bush']
};
const table=roots as unknown as Record<string,[number,number,number,number,number,keyof typeof canopy][]>;
export function rootTest(ctx:GameContext,canonical:GameContext,low:boolean,exerciseLod=true){
  const {loc}=coordinates(canonical);
  // Project on the straight at each station as well. In the bend, the
  // nearest point on an offset running track need not be at the same s.
  function datum(site:string,p:Vector3){
    const north=['Parks','Arrival','Promenade','Square','Hiroba','Arena','Approach'].includes(site);
    const t=canonical.track.trackAt(north?9950:8500);
    const x=p.x-t.x,z=p.z-t.z;
    return [x*t.rx+z*t.rz,p.y,x*t.rz-z*t.rx];
  }
  const parts=new Map<string,Placement[]>();
  ctx.scene.traverse(o=>{
    const mesh=o as InstancedMesh;
    if(!mesh.isInstancedMesh||!(o.name.startsWith('North_Shell_NM_')||o.name.startsWith('Canopy_')))return;
    const list=parts.get(o.name)??[];
    for(let i=0;i<mesh.count;i++){
      const world=new Matrix4();
      mesh.getMatrixAt(i,world);
      world.premultiply(o.matrixWorld);
      list.push({world,mesh,used:false});
    }
    parts.set(o.name,list);
  });
  const issues:unknown[]=[],items:unknown[]=[];
  const batches=new Map<InstancedMesh,InstancedMesh[]>();
  let largest=0,matched=0;
  for(const [site,rows] of Object.entries(table)){
    const base=parts.get('North_Shell_NM_'+site);
    if(base?.length!==1)throw Error(site+' site transforms '+base?.length);
    const inverse=base[0].world.clone().invert();
    rows.forEach(([x,y,z,h,r,kind],index)=>{
      const local=new Vector3(x,z,-y);
      const expected=local.clone().applyMatrix4(base[0].world);
      const find=(name:string)=>{
        const p=new Vector3();
        let best:Placement|undefined,d2=Infinity;
        for(const a of parts.get(name)??[]){
          if(a.used)continue;
          const d=p.setFromMatrixPosition(a.world).distanceToSquared(expected);
          if(d<d2){d2=d;best=a}
        }
        if(!best||d2>.02**2){
          issues.push({site,index,name,nearest:Math.sqrt(d2),expected:expected.toArray()});
          return;
        }
        best.used=true;
        largest=Math.max(largest,Math.sqrt(d2));matched++;
        return best;
      };
      const roles=canopy[kind].map(v=>find('Canopy_'+v));
      const crown=site==='Parks'&&kind!=='Spire';
      if(crown)find('North_Shell_NM_Crown');
      if(roles.some(v=>!v))return;
      const found=roles as Placement[],near=found[0];
      const meshes=found.map(v=>v.mesh);
      const group=batches.get(near.mesh);
      if(group&&group.some((m,i)=>m!==meshes[i]))throw Error('inconsistent grouping '+site+'/'+index);
      batches.set(near.mesh,meshes);
      const pos=new Vector3().setFromMatrixPosition(near.world);
      for(const other of found.slice(1)){
        if(!pos.equals(new Vector3().setFromMatrixPosition(other.world)))throw Error('different LOD root '+site+'/'+index);
      }
      items.push({site,index,kind,h,r,crown,at:[...loc(pos),pos.y],datum:datum(site,pos),local:pos.applyMatrix4(inverse).toArray()});
    });
  }
  const extra=parts.get('North_Shell_NM_Crown')!.filter(v=>!v.used).length;
  if(extra)issues.push({extra});
  const report={route:ctx.route.id,low,sites:Object.keys(table).length,groups:batches.size,matched,largest,items,issues};
  // The production scene can include extra parking and tree groups. Check
  // its placements without sending frames or changing the camera history.
  if(!exerciseLod)return {...report,transitions:0};
  // Drive the actual event listener across both edges of each group.
  const p=ctx.camera.position,initial=p.clone();
  let transitions=0;
  try{
    for(const [near,meshes] of batches){
      const bounds=near.boundingSphere!.clone();
      for(const m of meshes.slice(1))bounds.union(m.boundingSphere!);
      bounds.applyMatrix4(near.matrixWorld);
      const bush=meshes.length===1;
      const far=bush?140:low?425:635,detail=low?66:122;
      const cases:[number,string][]=[[far+15,'off'],[far+.25,'off'],[far-.25,bush?'near':'far']];
      if(!bush)cases.push([detail+.25,'far'],[detail-.25,'near'],[detail+13.75,'near'],[detail+14.25,'far']);
      cases.push([far+13.75,bush?'near':'far'],[far+14.25,'off']);
      for(const [dist,state] of cases){
        p.copy(bounds.center);p.z+=bounds.radius+dist;
        ctx.camera.updateMatrixWorld(true);
        ctx.events.emit('frame',{time:0,dt:0,state:ctx.state.state});
        transitions++;
        for(const [i,m] of meshes.entries()){
          if(m.visible!==(state===(i===2?'far':'near')))
            issues.push({name:m.name,state,visible:m.visible,dist});
        }
      }
    }
  }finally{
    p.copy(initial);ctx.camera.updateMatrixWorld(true);
    ctx.events.emit('frame',{time:0,dt:0,state:ctx.state.state});
  }
  return {...report,transitions};
}
