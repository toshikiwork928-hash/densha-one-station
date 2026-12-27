// All turnouts in the throat share a sleeper pitch. Long ties join
// adjacent lines until there is room for separate 2 m sleepers. Each
// position is sampled on the original rails, in the active route.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { trackLines } from '../../route/service';
import { cullByDistance } from '../cull';
import type { terminalSection } from './namba';

type Clip=(s:number,lat:number,phi:number,y:number)=>void;
type Section=NonNullable<ReturnType<typeof terminalSection>>;

export function turnoutTies(ctx:GameContext,frame:Section,gauge:number,clip:Clip) {
  const from=9320,to=9768;
  const a=frame.mapS(from),b=frame.mapS(to);
  const here=(s:number)=>(s-a)*(s-b)<=0;
  const lines=trackLines(ctx.route).filter(l=>l.from<Math.max(a,b)&&l.to>Math.min(a,b));
  const steps=Math.round((to-from)/.65),pitch=(to-from)/steps;
  function lay(geometry:THREE.BufferGeometry,material:THREE.Material) {
    const color=new THREE.Color(),m=new THREE.Matrix4();
    const q=new THREE.Quaternion(),e=new THREE.Euler(),size=new THREE.Vector3();
    // Three sections keep the station and far turnouts independently culled.
    for(let j=0;j<steps;j+=230){
      const end=Math.min(steps,j+230);
      const group=new THREE.InstancedMesh(geometry,material,(end-j)*lines.length);
      group.name='nmb-long-ties';
      let count=0;
      for(let i=j;i<end;i++){
        const s=frame.mapS(from+pitch*(i+.5));
        const t=ctx.track.trackAt(s);
        const lanes=lines.filter(l=>l.from<=s&&s<=l.to).map(l=>l.lat(s)).sort((a,b)=>a-b);
        q.setFromEuler(e.set(0,-t.phi,0));
        for(let k=0;k<lanes.length;){
          const first=k;
          const heads:number[]=[];
          do {
            heads.push(lanes[k]-gauge,lanes[k]+gauge);
            k++;
          }while(k<lanes.length&&lanes[k]-lanes[k-1]<2.6);
          const left=lanes[first],right=lanes[k-1];
          m.compose(ctx.track.at(s,(left+right)/2,.27),q,size.set(1+(right-left)/2,1,1));
          const wear=.89+.135*Math.sin(i*3.91+first*5.85)+.068*Math.cos(i*.39);
          group.setMatrixAt(count,m);
          group.setColorAt(count++,color.setRGB(wear*.986,wear*.969,wear*.937));
          // At a frog, two steel heads can have one common chair.
          heads.sort((a,b)=>a-b);
          for(let n=0;n<heads.length;){
            const lo=n++;
            while(n<heads.length&&heads[n]-heads[lo]<.29)n++;
            clip(s,(heads[lo]+heads[n-1])/2,t.phi,.34);
          }
        }
      }
      group.count=count;group.computeBoundingSphere();
      ctx.scene.add(group);cullByDistance(ctx,group,700);
    }
  }
  return {here,lay};
}
