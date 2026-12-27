// Plain lettering on the three lodging fronts and the station girder
// above the avenue. One small atlas and one pass for both sides.
import { Float32BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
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

// West entrance of the covered street on the other side of Nansan-dori.
// Modelled in wings.py. All three rows have eleven folded panels.
export function nankaiArcadeSign(ctx:GameContext,active:GameContext) {
  const map=canvasTex(704,168,g=>{
    g.fillStyle='#727e85';
    g.fillRect(0,0,704,168);
    for(let j=0;j<3;j++)for(let i=0;i<11;i++){
      const x=i*64,y=j*56,blue=i<2||i>8||(j===0&&i===2)||(j===2&&i===8);
      g.fillStyle=blue?'#699acc':'#d9dddf';
      g.fillRect(x+1,y+1,63,55);
      if(j!==1&&(i<3||i>7)){
        g.fillStyle=i===1||i===9?'#506e9a':'#aebecf';
        g.beginPath();
        g.moveTo(x+1,y+1);
        g.lineTo(x+64,y+56);
        g.lineTo(x+(j?1:64),y+(j?56:1));
        g.fill();
      }
    }
    g.textAlign='center';
    g.textBaseline='middle';
    g.font='bold 47px '+FONT;
    [...'なんば南海通'].forEach((s,k)=>{
      g.fillStyle='#685458';
      g.fillText(s,195+k*64,89);
      g.fillStyle='#ab392a';
      g.fillText(s,192+k*64,85);
    });
  });
  const panel=new Mesh(new PlaneGeometry(10.73,2.53),
    new MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.28}));
  const s=10217.21,t=ctx.track.trackAt(s);
  panel.name='nmb-nankai-arcade';
  panel.position.copy(ctx.track.at(s,118.39,9.23+getTerrain(ctx).groundY(10000)-t.y));
  panel.rotation.y=-t.phi-Math.PI/2;
  ctx.scene.add(panel);
  cullByDistance(active,panel,275);
}

// Plain type on the curved entrance. Keep the opening in city.py clear
// and map the letters by distance along the ellipse, not its angle.
export function cityCornerSign(ctx:GameContext,active:GameContext) {
  const map=canvasTex(512,108,g=>{
    g.textBaseline='middle';
    g.textAlign='center';
    g.fillStyle='#263766';
    g.font='bold 45px '+FONT;
    g.fillText('なんば',77,56,141);
    g.font='bold 101px '+FONT;
    g.fillText('CITY',274,55,226);
    g.font='bold 29px '+FONT;
    g.fillText('NAMBA',451,59,111);
  });
  const p=ctx.track.at(10000,0,0);
  const base=M(p.x,getTerrain(ctx).groundY(10000),p.z,-ctx.track.trackAt(10000).phi).clone();
  const path:Vector3[]=[],d=[0],pos:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let k=0;k<=16;k++){
    const t=(.032+.466*k/16)*Math.PI/2;
    const point=new Vector3(75.46+5.074*Math.sin(t),9.683,160.81+13.744*Math.cos(t));
    if(k)d.push(d[k-1]+point.distanceTo(path[k-1]));
    path.push(point);
  }
  path.forEach((v,k)=>{
    for(const top of [0,1]){
      pos.push(...v.clone().setY(v.y+(top-.5)*1.062).applyMatrix4(base).toArray());
      uv.push(d[k]/d[16],top);
    }
    const a=2*k;
    if(k)indices.push(a-2,a,a+1,a-2,a+1,a-1);
  });
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const sign=new Mesh(g,new MeshLambertMaterial({map,alphaTest:.4,emissive:0xffffff,
    emissiveMap:map,emissiveIntensity:.22}));
  sign.name='nmb-city-corner';
  ctx.scene.add(sign);
  cullByDistance(active,sign,169);
}
