import type { GameContext } from '../../core/context';
import type { Group } from 'three';
import { M, onLight } from '../batch';
import { northPart } from './field';
import { CircleGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three';
import { FONT } from '../../core/config';
import { canvasTex } from '../canvas-tex';
import { cullByDistance } from '../cull';

export function ebisuShelter(ctx:GameContext,grp:Group,rl:number,people:number[]){
  // Keep the existing roof limits and all of the original furniture and
  // passenger positions. Shift the nearest steel portal along its own bay.
  const n=Math.round(rl/10.8);
  for(let i=0;i<n;i++)northPart(ctx.scene,'NM_Gable',M(0,0,(i+.5)*rl/n-rl/2,0,1,1,rl/n/10.8),grp);
  const reserved=people.map(z=>[z,.78]);
  for(let z=-rl/2+8;z<=rl/2-8;z+=16)reserved.push([z,1.92]);
  const pitch=rl/(n+1);
  for(let i=0;i<=n;i++){
    const z=(i+.5)*pitch-rl/2;
    for(let j=0;j<=24;j++){
      const place=z+(j%2?1:-1)*.305*Math.ceil(j/2);
      if(reserved.some(([q,d])=>Math.abs(place-q)<d))continue;
      northPart(ctx.scene,'NM_Arch',M(0,0,place),grp);
      break;
    }
  }
}


// Local frame follows the Namba line. The clock must use the ACTIVE
// service on a through or reversed course, never namba.startClock.
export function ebisuStreet(ctx:GameContext,active:GameContext){
  const label=canvasTex(768,192,g=>{
    g.fillStyle='#f4f1e7';g.fillRect(0,0,768,192);
    g.fillStyle='#dd531f';g.fillRect(0,147,768,45);
    g.font='bold 106px '+FONT;g.textAlign='center';g.fillStyle='#273342';
    g.fillText('今 宮 戎 駅',384,117,717);
    g.font='bold 39px '+FONT;g.fillStyle='#fff';g.fillText('Imamiyaebisu',384,183);
  });
  const panel=new MeshLambertMaterial({map:label,emissiveMap:label,emissive:0xffffff,emissiveIntensity:.08});
  function sign(s:number,x:number,y:number,dir:number,width:number){
    const o=new Mesh(new PlaneGeometry(width,width/4),panel);
    o.position.copy(ctx.track.at(s,x,y-ctx.track.trackAt(s).y));
    o.rotation.y=-ctx.track.trackAt(s).phi+dir;
    o.name='nmb-ebisu-street-name';
    ctx.scene.add(o);cullByDistance(active,o,223);
  }
  // Height of the street here is the zero datum of this module.
  sign(8976.426,12.1,4.97,0,3.84);
  sign(8963,-3.76,14.182,-Math.PI/2,5.18);
  sign(8963,22.16,14.182,Math.PI/2,5.18);
  onLight(active,f=>panel.emissiveIntensity=.08+f*.69);

  let shown=-1;
  const dial=canvasTex(192,192,()=>{});
  const paint=dial.image.getContext('2d')!;
  const material=new MeshBasicMaterial({map:dial,toneMapped:false});
  const root=ctx.track.at(9014,13.7,3.7);
  for(const direction of [-1,1]){
    const face=new Mesh(new PlaneGeometry(.477,.477),material);
    face.name='nmb-ebisu-clock';
    face.position.copy(ctx.track.at(9014-.062*direction,13.7,3.7));
    face.rotation.y=-ctx.track.trackAt(9014).phi+(direction>0?0:Math.PI);
    ctx.scene.add(face);cullByDistance(active,face,108);
  }
  // Only the western bay is the station entrance. The eastern bay
  // belongs to the department store and has its own display.
  // They are scenery, kept separate from the platform departure boards.
  const front=ctx.track.at(10190.94,21.81,0);
  const west=canvasTex(288,640,g=>{
    g.fillStyle='#345b53';g.fillRect(0,0,288,640);
    g.textAlign='center';g.fillStyle='#eeeede';
    g.font='bold 56px '+FONT;g.fillText('南　海',144,104,251);
    g.font='bold 53px '+FONT;g.fillText('なんば駅',144,169,265);
    g.font='25px '+FONT;g.fillText('NAMBA STATION',144,213,254);
    g.fillStyle='#6f9b9e';g.fillRect(14,251,260,368);
    for(let j=0;j<8;j++){
      g.fillStyle=j%2?'#598781':'#5b8088';
      g.fillRect(15+j*32,318+j%3*66,30,300-j%3*66);
    }
  });
  const banner=new MeshLambertMaterial({map:west,emissiveMap:west,emissive:0xffffff,emissiveIntensity:.07});
  onLight(active,f=>banner.emissiveIntensity=.07+f*.49);
  const clock=new Mesh(new CircleGeometry(1.84,32),material);
  clock.name='nmb-concourse-clock';
  const board=new Mesh(new PlaneGeometry(6.37,15.82),banner);
  board.name='nmb-north-name';
  for(const mesh of [clock,board]){
    const s=mesh===clock?10190.86:10189.63;
    const t=ctx.track.trackAt(s);
    mesh.position.copy(ctx.track.at(s,-7.45,(mesh===clock?34.61:20.53)-t.y));
    mesh.rotation.y=-t.phi+Math.PI;
    ctx.scene.add(mesh);cullByDistance(active,mesh,297);
  }
  const draw=(time:number)=>{
    shown=time;
    dial.userData.minute=time;
    const g=paint;
    g.fillStyle='#343b3d';g.fillRect(0,0,192,192);
    g.fillStyle='#eeeede';g.beginPath();g.arc(96,96,89,0,Math.PI*2);g.fill();
    function line(angle:number,a:number,b:number,width:number){
      const x=Math.sin(angle),y=-Math.cos(angle);
      g.strokeStyle='#283231';g.lineWidth=width;
      g.beginPath();g.moveTo(96+x*a,96+y*a);g.lineTo(96+x*b,96+y*b);g.stroke();
    }
    for(let j=0;j<12;j++)line(j*Math.PI/6,j%3?70:62,85,j%3?5:9);
    line(time*Math.PI/360,-6,51,10);
    line(time*Math.PI/30,-8,68,6);
    g.beginPath();g.arc(96,96,6,0,Math.PI*2);g.fillStyle='#ae5731';g.fill();
    dial.needsUpdate=true;
  };
  const minute=()=>Math.floor((active.route.startClock+active.state.t)/60);
  draw(minute());
  active.events.on('frame',()=>{
    if(minute()!==shown&&(active.camera.position.distanceToSquared(root)<130*130||
       active.camera.position.distanceToSquared(front)<346*346))draw(minute());
  });
}
