// Plain lettering on the three lodging fronts and the station girder
// above the avenue. One small atlas and one pass for both sides.
import { Float32BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FONT } from '../../core/config';
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { canvasTex } from '../canvas-tex';
import { cullByDistance } from '../cull';
import { getTerrain } from '../terrain';

export function stationStreetSigns(ctx: GameContext, active: GameContext) {
  const map=canvasTex(512,340,g=>{
    g.textAlign='center';
    g.textBaseline='middle';
    g.fillStyle='#656864';
    g.fillRect(0,0,512,85);
    g.fillStyle='#edece9';
    g.font='bold 52px '+FONT;
    g.fillText('HOTEL SUNPLAZA',256,43,464);
    g.fillStyle='#343338';
    g.fillRect(0,85,512,85);
    g.fillStyle='#eeeae1';
    g.font='bold 43px '+FONT;
    g.fillText('HOTEL  SUNPLAZA',256,129,436);
    g.fillStyle='#c6bfab';
    g.fillRect(0,170,512,85);
    g.fillStyle='#395248';
    g.font='bold 58px '+FONT;
    g.fillText('ホテル 新今宮',256,214,463);
    g.fillStyle='#466058';
    g.fillRect(0,255,512,85);
    g.fillStyle='#f3f1dd';
    g.font='bold 66px '+FONT;
    [...'新今宮駅'].forEach((s,k)=>g.fillText(s,76+120*k,299));
  });
  const p=ctx.track.at(8450,0,0);
  const base=M(p.x,getTerrain(ctx).groundY(8450),p.z,-ctx.track.trackAt(8450).phi).clone();
  base.multiply(M(44,0,-37.6,-.06));
  const pos:number[]=[],uv:number[]=[],index:number[]=[];
  function panel(i:number,x:number,y:number,z:number,w:number,h:number){
    const start=pos.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(...new Vector3(x+(u-.5)*w,z+(v-.5)*h,-y).applyMatrix4(base).toArray());
      uv.push(u,1-(i*85+(v?6:79))/340);
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  panel(0,0,-.533,31.87,8.47,1.074);
  panel(1,0,-.561,3.796,8.36,.588);
  panel(2,16.43,-.685,29.42,8.57,1.39);
  // Face west. The fourth line is just clear of the plate modelled in
  // shinsteel.py. Its north end is the reader's left.
  const q=ctx.track.at(8478.48,-8.212,0);
  base.copy(M(q.x,getTerrain(ctx).groundY(8468),q.z,-ctx.track.trackAt(8478.48).phi-Math.PI/2));
  panel(3,0,0,13.82,9.38,1.578);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat=new MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.18});
  const signs=new Mesh(g,mat);
  signs.name='nmb-station-fronts';
  ctx.scene.add(signs);
  cullByDistance(active,signs,207);
}
