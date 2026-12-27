import { onPavement } from '../road-verge';
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { groundFinish } from '../ground-finish';
import { hash } from '../terrain';

// Same names as tools/koya/build.py. One pair of depth-writing masks per scene.
type Species='Tree'|'Spire'|'Bush';
type Group={kind:Species;parent:THREE.Object3D;poses:THREE.Matrix4[]};
type Forest={parts:Map<string,THREE.Mesh>;low:boolean;groups:Map<string,Group>};
const forests=new WeakMap<THREE.Scene,Forest>();

export function registerForest(scene:THREE.Scene,parts:Map<string,THREE.Mesh>,low:boolean){
  forests.set(scene,{parts,low,groups:new Map()});
}

// Supplementary inclined oak sprays in the roof garden share the
// exact leaf mask, depth test and lighting of the roadside foliage.
export function broadleafMaterial(scene:THREE.Scene){
  return forests.get(scene)?.parts.get('Shell_Leaves')?.material;
}

export function hasForest(scene:THREE.Scene){return forests.has(scene);}

// Fit both LODs to the SAME root and to the original clearance cylinder.
// All radii include the off-axis tips and the inclined secondary leaf fans.
export function treeFit(kind:Species,height:number,radius:number){
  const pine=kind==='Spire',bush=kind==='Bush';
  const h=Math.min(height,Math.max(.05,radius)*(bush?2:pine?5.4:3.7));
  const width=Math.min(radius,h*(bush?.79:pine?.28:.38));
  return [width/(bush||pine?.68:.83),h/(bush?.93:pine?2.29:2.15)] as const;
}

export function plant(scene:THREE.Scene,parent:THREE.Object3D,kind:Species,
                      matrix:THREE.Matrix4,height:number,radius:number){
  const state=forests.get(scene);
  if(!state)return false;
  const e=matrix.elements;
  const key=parent.id+'/'+kind+'/'+Math.floor(e[12]/156)+'/'+Math.floor(e[14]/156);
  let group=state.groups.get(key);
  if(!group)state.groups.set(key,group={kind,parent,poses:[]});
  const [w,h]=treeFit(kind,height,radius);
  group.poses.push(matrix.clone().scale(new THREE.Vector3(w,h,w)));
  return true;
}

// Existing beds in tools/senshu/build.py and tools/south/edges.py. Work in
// the bed's original GLB frame so yaw, slope and lot scaling follow the shell.
type Bed = 'Garden' | 'Border' | 'Yard' | 'Hedge';
export function plantBeds(ctx:GameContext,parent:THREE.Object3D,bed:Bed,poses:THREE.Matrix4[]){
  const local=new THREE.Matrix4(), world=new THREE.Matrix4();
  for(const m of poses) {
    const seed=hash(m.elements[12],m.elements[14]);
    function grow(x:number,y:number,z:number,h:number,r:number,angle:number,tree=false) {
      local.makeRotationY(angle).setPosition(x,y,z);
      // A clipped hedge grows taller within the same width.
      if(!tree && h>2*r)local.elements[5]=h/(2*r);
      world.multiplyMatrices(m,local);
      plant(ctx.scene,parent,tree?'Tree':'Bush',world,h,r);
    }
    if(bed==='Border'){
      for(let i=-2;i<=2;i++){
        const v=hash(seed,i);
        grow(-.155+.042*(v-.5),.04,i*.76+.06*(v-.5),.54+.15*seed+.10*v,.31+.025*v,v*6.28);
      }
    }else if(bed==='Garden'){
      grow(-.84,.08,.49,2.7+.48*seed,.89,seed*6.28,true);
      grow(.37,.08,1.14,.98+.18*seed,.62,seed*5);
      grow(.51,.08,-.32,.75+.12*seed,.44,seed*3);
      grow(.46,.08,-1.33,.91-.19*seed,.51,-seed*6);
      grow(-1.17,.08,-1.18,1.1-.28*seed,.64,seed*9);
    }else{
      // Preserve the taller hedge and the two high accents of the low yard.
      for(let i=0;i<7;i++){
        const v=hash(seed,i);
        const tall=bed==='Hedge'||i===1||i===5;
        grow(-.64+i*.67,.19,.39+.072*(v-.5),tall?1.29+.19*v:.82+.19*v,.51+.045*v,v*6.28);
      }
    }
  }
}

// Only independently authored trees. Blossom cultivars, bridge piers and
// the positions/orientations of the regional kits remain local.
export function landscapeGroup(ctx:GameContext,parent:THREE.Object3D,id:string,
                               poses:THREE.Matrix4[],old?:THREE.Mesh){
  if(!old||!hasForest(ctx.scene)||(id!=='Tree'&&id!=='Spire'&&id!=='Bush'))return false;
  old.geometry.computeBoundingBox();
  const b=old.geometry.boundingBox!;
  const r=Math.min(b.max.x,-b.min.x,b.max.z,-b.min.z);
  if(!(r>0&&b.max.y>0))return false;
  for(const pose of poses)plant(ctx.scene,parent,id,pose,b.max.y,r);
  return true;
}

export function finishForest(ctx:GameContext){
  const state=forests.get(ctx.scene);
  if(!state)return;
  const chunks:{near:THREE.InstancedMesh[];far?:THREE.InstancedMesh;
    center:THREE.Vector3;radius:number;detail:boolean;live:boolean}[]=[];
  const root=new THREE.Vector3(),world=new THREE.Matrix4(),scale=new THREE.Vector3();
  for(const {parent,kind,poses:pending} of state.groups.values()){
    // The regional builder may register parking or access roads after its trees.
    // Resolve the final parent transform and include both LODs in this test.
    parent.updateWorldMatrix(true,false);
    const poses=pending.filter(pose=>{
      world.multiplyMatrices(parent.matrixWorld,pose);
      root.setFromMatrixPosition(world);
      scale.setFromMatrixScale(world);
      const r=Math.max(scale.x,scale.z)*(kind==='Tree'?.83:.68);
      return !onPavement(ctx,root,r+.05);
    });
    if(!poses.length)continue;
    const pine=kind==='Spire',bush=kind==='Bush';
    function draw(id:string,far=false){
      const part=state!.parts.get('Shell_'+id)!;
      const mesh=new THREE.InstancedMesh(part.geometry,part.material,poses.length);
      mesh.name='Canopy_'+id;
      if(parent!==ctx.scene)mesh.userData.boardingReference=true;
      poses.forEach((m,i)=>{
        // Same size envelope on both sides of the transition.
        const mat=far?m.clone().scale(pine?new THREE.Vector3(.68/.23,2.29,.68/.23):new THREE.Vector3(.83/.40,2.15,.83/.40)):m;
        mesh.setMatrixAt(i,mat);
        const d=.5+.5*Math.sin(m.elements[12]*.07+m.elements[14]*.14);
        mesh.setColorAt(i,new THREE.Color(.76+.48*d,.81+.31*d,.86+.16*d));
      });
      mesh.computeBoundingSphere();
      mesh.visible=false;
      parent.add(mesh);
      return mesh;
    }
    const near=[draw(kind)];
    if(!bush)near.push(draw(pine?'Needle':'Leaves'));
    const far=bush?undefined:draw(pine?'Fir':'Oak',true);
    const bounds=near[0].boundingSphere!.clone();
    for(const m of [near[1],far])if(m)bounds.union(m.boundingSphere!);
    bounds.applyMatrix4(parent.matrixWorld);
    chunks.push({near,far,center:bounds.center,radius:bounds.radius,detail:false,live:false});
  }
  state.groups.clear();
  // One event for the whole line. The two representations never overlap.
  const update=()=>{
    const eye=ctx.camera.position;
    for(const a of chunks){
      const dist=eye.distanceTo(a.center)-a.radius;
      a.live=dist<(a.far?(state.low?425:635):140)+(a.live?14:0);
      a.detail=a.live&&(!a.far||dist<(state.low?66:122)+(a.detail?14:0));
      for(const m of a.near)m.visible=a.detail;
      if(a.far)a.far.visible=a.live&&!a.detail;
    }
  };
  update();ctx.events.on('frame',update);
}

// Retain the mapped boundaries. Texture follows world rather than triangle UVs,
// so the 40m triangulation cuts and bends leave no seams.
export function meadowMaterial(){
  const mat=new THREE.MeshLambertMaterial({name:'mapped-grass',vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.turf={value:groundFinish()};
    s.vertexShader='varying vec2 meadowXZ;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nmeadowXZ=(modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader='varying vec2 meadowXZ;uniform sampler2D turf;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float cover=texture2D(turf,meadowXZ*.0107).g-.93;
      float tuft=texture2D(turf,meadowXZ*.076).g-.93;
      float grain=texture2D(turf,meadowXZ*.39).g-.93;
      float dry=smoothstep(-.036,.058,cover+tuft*.42);
      diffuseColor.rgb*=mix(vec3(.50,.66,.51),vec3(1.04,.86,.63),dry)
        *clamp(.96+tuft*4.+grain*3.,.62,1.38);
    `);
  };
  return mat;
}
