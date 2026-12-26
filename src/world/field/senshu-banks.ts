import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {GameContext} from '../../core/context';
import {cullByDistance} from '../cull';
import {getTerrain} from '../terrain';
import {onPavement} from '../road-verge';
import {estuaryWater} from './ishizu-shore';

type Section={toe:number;lip:number;crest:number};
export function senshuBanks(ctx:GameContext,low:boolean,meshes:Map<string,THREE.Mesh>){
  const shell=meshes.get('Shell_North');
  if(!shell)return;
  const {track,scene,route}=ctx,T=getTerrain(ctx);
  const stations=route.stations.filter(x=>['泉大津','忠岡','春木','和泉大宮','岸和田','蛸地蔵','貝塚','二色浜','鶴原','井原里','泉佐野'].includes(x.name));
  if(stations.length<2)return;
  for(const b of route.structures??[]){
    if(b.kind!=='bridge'||b.from<stations[0].platform.to||b.to>stations.at(-1)!.platform.from)continue;
    const mid=(b.from+b.to)/2;
    const origin=new THREE.Object3D();
    origin.position.copy(track.at(mid,2,0));origin.rotation.y=-track.trackAt(mid).phi;
    origin.updateMatrixWorld(true);
    estuaryWater(ctx,origin,(b.to-b.from)/2);
    const layers:[THREE.BufferGeometry[],THREE.BufferGeometry[]]=[[],[]];
    const banks=[0,0];
    // Track the water polygon outwards in 2 m sections, including oblique
    // banks. Stop at roads, at breaks in the channel or at a tributary.
    for(const side of [-1,1])for(const dir of [-1,1]){
      let seed=mid;
      const cuts:(Section|null)[]=[];
      for(let i=0;i<=44;i++){
        const l=2+dir*(8+i*2);
        const depth=(s:number)=>T.riverDepth(s,l);
        if(depth(seed)<4.8){
          let found=false;
          for(let k=1;k<=22;k++){
            if(depth(seed+k)>4.8){seed+=k;found=true;break;}
            if(depth(seed-k)>4.8){seed-=k;found=true;break;}
          }
          if(!found)break;
        }
        let q=seed;
        while(depth(q)>.16&&Math.abs(q-mid)<125)q+=side;
        if(Math.abs(q-mid)>=125)break;
        function at(d:number){
          let a=seed,c=q;
          for(let j=0;j<10;j++){
            const t=(a+c)/2;
            if(depth(t)>d)a=t;else c=t;
          }
          return (a+c)/2;
        }
        const toe=at(4.75),lip=at(3.26),crest=at(.58);
        seed=toe-side*2.4;
        const road=[crest,lip,toe].some(s=>onPavement(ctx,track.at(s,l,0),1.35));
        cuts.push(road||Math.abs(crest-toe)<.8||T.cutDepth(crest,l)>.01?null:{toe,lip,crest});
      }
      for(let start=0;start+4<cuts.length;start+=4){
        const section=cuts.slice(start,start+5);
        if(section.some((p,j)=>!p||j&&Math.abs(p.crest-section[j-1]!.crest)>4))continue;
        banks[side>0?1:0]++;
        for(const layer of [0,1]){
          const source=layer?meshes.get('Detail_North'):shell;
          if(!source)continue;
          const g=source.geometry.clone(),v=g.getAttribute('position');
          for(let k=0;k<v.count;k++){
            const x=THREE.MathUtils.clamp(v.getX(k)-6,0,8);
            const u=(dir===side?x:8-x)/2,j=Math.min(3,Math.floor(u)),t=u-j;
            const d=-v.getZ(k),l=2+dir*(8+(start+u)*2);
            const along=(r:Section)=>d<.18?THREE.MathUtils.lerp(r.toe,r.lip,(d+1.6)/1.78):
              d<3.6?THREE.MathUtils.lerp(r.lip,r.crest,(d-.18)/3.42):r.crest+side*(d-3.6);
            const s=THREE.MathUtils.lerp(along(section[j]!),along(section[j+1]!),t);
            const p=track.at(s,l,0);
            v.setXYZ(k,p.x,T.dryY(s)+v.getY(k)+9,p.z);
          }
          g.computeVertexNormals();
          layers[layer].push(g);
        }
      }
    }
    layers.forEach((pieces,i)=>{
      if(!pieces.length)return;
      const g=mergeGeometries(pieces),o=new THREE.Mesh(g,shell.material);
      o.name=i?'Detail_SenshuBank':'Shell_SenshuBank';
      o.userData.banks=banks;o.userData.chainage=mid;
      o.receiveShadow=!low;
      scene.add(o);cullByDistance(ctx,o,i?100:550);
    });
  }
}
