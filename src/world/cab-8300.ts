// 8300系の運転席。3D部品は静止部分をまとめ、針だけを個々に動かす。
// 計器に独自の走行判定を持たせない。電流・電圧・空気圧は演出用の近似値。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOTCH_EB } from '../core/config';
import type { GameContext } from '../core/context';
import { GeoBatch, M, P, basePart } from './batch';
import { canvasTex } from './canvas-tex';
import { registerCabFinish } from './scenery-pilot-cab-station';
import {
  CENTERS, SWEEP, box, clockFace, gaugePlate, intercomFace, label, leftTower,
  statusLights, timetableDisplay, trainDisplay, type Canvas,
} from './cab-8300-art';

const RUBBER = 0x212124, CASE = 0x393a3b, STEEL = 0x8f908e, IVORY = 0xc1b9aa;
const half = Math.PI / 2;
const roundKnob = basePart(new THREE.CylinderGeometry(.5,.5,1,28));

function mount(root: THREE.Group, x: number, y: number, z: number, pitch = 0, yaw = 0) {
  const group=new THREE.Group();
  group.position.set(x,y,z); group.rotation.set(pitch,yaw,0,'YXZ');
  root.add(group);
  return group;
}

/** 背面・側面のあるベース、つまみと枠を1部品で描画する。パネル座標の手前は +Z。 */
function fittings(parent: THREE.Group) {
  const b = new GeoBatch();
  function block(x: number,y: number,z: number,w: number,h: number,d: number,color: number,r = 0) {
    if (!r) { b.add('case',P.box,M(x,y,z,0,w,h,d),color); return; }
    const geo=new RoundedBoxGeometry(w,h,d,2,r);
    b.add('case',basePart(geo),M(x,y,z),color); geo.dispose();
  }
  function knob(x: number,y: number,z: number,r: number,d: number,color: number) {
    b.add('case',roundKnob,M(x,y,z,0,2*r,d,2*r,half),color);
  }
  function ring(x: number,y: number,z: number,r: number,d: number,color: number) {
    const geo=new THREE.TorusGeometry(r,d,5,44);
    b.add('case',basePart(geo),M(x,y,z),color); geo.dispose();
  }
  function finish() {
    b.build({case:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.065})},parent);
  }
  return {block,knob,ring,finish};
}

function surface(parent: THREE.Group, x: number, y: number, z: number, w: number, h: number, tex: THREE.CanvasTexture, light = .18, circle = false) {
  const material = new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:light,roughness:.63});
  const mesh = new THREE.Mesh(circle ? new THREE.CircleGeometry(w/2,48) : new THREE.PlaneGeometry(w,h), material);
  mesh.position.set(x,y,z); parent.add(mesh);
  return mesh;
}

/** LCDは各表示値のキーが変わった時だけ再描画。時計の針の動きでは画像を更新しない。 */
function display(parent:THREE.Group,name:string,x:number,y:number,z:number,w:number,h:number,
  cols:number,rows:number,draw:(g:Canvas)=>void,alpha=false) {
  const tex=canvasTex(cols,rows,()=>{});
  const g=(tex.image as HTMLCanvasElement).getContext('2d')!;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:alpha,toneMapped:false,depthWrite:!alpha}));
  screen.name='8300-display-'+name;
  screen.position.set(x,y,z); parent.add(screen);
  return (key:string)=>{
    if(screen.userData.key===key) return;
    screen.userData.key=key;
    g.save(); draw(g); g.restore();
    tex.needsUpdate=true;
  };
}

function pointer(parent: THREE.Group, name:string, x:number, y:number, z:number, len:number, color:number, clock=false) {
  const shape=new THREE.Shape();
  const width=len*(clock?.049:.036);
  shape.moveTo(-width*1.15,-len*.23); shape.lineTo(width*1.15,-len*.23);
  shape.lineTo(width,.009); shape.lineTo(width*.44,len*.92); shape.lineTo(0,len);
  shape.lineTo(-width*.44,len*.92); shape.lineTo(-width,.009); shape.closePath();
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color}));
  mesh.name='8300-needle-'+name; mesh.position.set(x,y,z); parent.add(mesh);
  return mesh;
}

function makePanel(root:THREE.Group,ctx:GameContext) {
  const board=mount(root,-.46,2.605,-1.145,-.37);
  board.name='8300-main-panel';
  const fit=fittings(board);
  fit.block(0,0,-.08,.713,.378,.15,0x2b2b2d,.038);
  fit.block(0,.18,-.025,.656,.019,.075,0x202022,.008);
  fit.block(0,-.19,-.032,.692,.025,.083,CASE,.011);
  const pitch=.000535, d=surface(board,0,0,.001,1248*pitch,648*pitch,canvasTex(1248,648,gaugePlate),.245);
  d.name='8300-gauge-plate';
  const gY=(324-205)*pitch, step=(CENTERS[1]-CENTERS[0])*pitch;
  for (const x of [-step,0,step]) {
    fit.ring(x,gY,.003,.093,.0037,0x1f2021);
    fit.ring(x,gY,.003,.0875,.0011,STEEL);
    fit.knob(x,gY,.013,.010,.009,0x777a78);
    fit.knob(x,gY,.018,.0076,.004,0xc2c4bf);
  }
  const current=pointer(board,'current',-step,gY,.008,.081,0x303332);
  const brake=pointer(board,'brake',0,gY,.011,.057,0xb22b1e);
  const air=pointer(board,'air',0,gY,.008,.081,0x292d2e);
  const speed=pointer(board,'speed',step,gY,.008,.082,0x24282a);
  const lamps=display(board,'lamps',0,(324-522)*pitch,.003,.549,.076,960,132,g=>statusLights(g,ctx),true);
  fit.finish();
  return {current,brake,air,speed,lamps,face:d.material};
}

function makeTower(root:THREE.Group,ctx:GameContext) {
  const tower=mount(root,-1.127,3.094,-1.127,0,.165);
  const f=fittings(tower);
  f.block(0,0,-.071,.303,.874,.132,0x686967,.019);
  f.block(0,.175,-.001,.285,.452,.028,IVORY,.021);
  const tex=canvasTex(408,1216,leftTower);
  const face=surface(tower,0,0,.015,.281,.84,tex,.15);
  const vy=(608-920)*.84/1216;
  f.ring(0,vy,.017,.118,.004,RUBBER); f.knob(0,vy,.03,.012,.017,0xc3c2bf);
  const voltage=pointer(tower,'voltage',0,vy,.023,.105,0x333531);
  // 開放・復帰と確認押ボタン、上部の赤い引きスイッチ
  f.knob(.05,.212,.022,.017,.021,STEEL);
  for(const side of [-1,1]) {
    const x=side*.055;
    f.knob(x,.174,.025,.028,.019,0x777571);
    f.knob(x,.174,.039,.023,.012,RUBBER);
    f.ring(x,.174,.042,.024,.003,0xc5c3bc);
  }
  f.block(-.019,.431,.02,.211,.051,.07,0xa59d8e,.011);
  f.block(-.041,.397,.063,.016,.06,.016,0x9d3a2c);
  f.block(-.041,.373,.064,.043,.026,.036,0xb33b2c,.007);
  const ats=display(tower,'ats',0,.054,.018,.117,.032,240,62,g=>{
    const s=ctx.state.ats.state;
    box(g,0,0,240,62,'#121812');
    label(g,s==='normal'?'正　常':s==='warn'?'警　報':'非　常',120,32,43,s==='normal'?'#8beb51':'#ff6f3b');
  });
  f.finish();

  const radio=mount(root,-.901,2.916,-1.048,0,.27), phone=fittings(radio);
  phone.block(0,0,-.013,.069,.315,.078,0x202121,.021);
  phone.block(0,.101,.013,.074,.094,.068,0x262729,.014);
  phone.block(0,-.103,.013,.071,.091,.067,0x1c1e1e,.018);
  for(const y of [.076,.087,.098,.109,.12,.131,-.099,-.11,-.121]) phone.block(0,y,.048,.043,.004,.002,0x47494a);
  phone.finish();
  surface(radio,0,.011,.028,.044,.062,canvasTex(112,144,g=>{
    box(g,0,0,112,144,'#a9aaaa');
    label(g,'乗務員室',56,30,21,'#28292b'); label(g,'通話器',56,65,24,'#28292b');
    label(g,'8360',56,111,31,'#323335');
  }),.15);
  const path=[new THREE.Vector3(-.901,2.759,-1.032)];
  for(let i=0;i<=88;i++) path.push(new THREE.Vector3(-.902+.009*Math.cos(i*Math.PI/4),2.743-i*.00235,-1.031+.009*Math.sin(i*Math.PI/4)));
  path.push(new THREE.Vector3(-1.045,2.52,-1.02),new THREE.Vector3(-1.088,2.52,-.996),new THREE.Vector3(-1.111,2.597,-.974));
  const wire=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),108,.0037,5),new THREE.MeshStandardMaterial({color:0x474544,roughness:.52}));
  root.add(wire);
  const lower=mount(root,-1.059,2.609,-.95,-.225,.24), lowerParts=fittings(lower);
  lowerParts.block(0,0,-.035,.246,.307,.081,CASE,.018);
  lowerParts.knob(-.037,.044,.013,.025,.024,0x595856);
  lowerParts.knob(.046,.044,.013,.022,.021,STEEL);
  lowerParts.finish();
  surface(lower,0,0,.007,.214,.292,canvasTex(288,408,intercomFace),.15);
  return {ats,voltage,face:face.material};
}

function makeMonitors(root: THREE.Group,ctx:GameContext) {
  const upper=mount(root,.189,3.237,-1.171,.113,-.395);
  upper.name='8300-upper-monitor';
  const top=fittings(upper);
  top.block(0,.285,-.086,.103,.452,.071,CASE,.01);
  top.block(0,0,-.069,.387,.292,.132,0x1d1d1e,.024);
  top.block(0,0,-.016,.362,.26,.043,RUBBER,.012);
  top.block(0,0,.005,.295,.179,.007,0x747675,.005);
  top.block(0,0,.009,.287,.171,.006,0x090b0c);
  top.block(0,.143,-.003,.373,.011,.058,0x424343);
  top.knob(.142,-.112,.012,.0035,.003,0xa6d570);
  top.finish();
  const running=display(upper,'cars',0,0,.013,.279,.159,536,300,g=>trainDisplay(g,ctx));
  const lower=mount(root,.149,2.794,-1.184,-.078,-.32);
  lower.name='cab-timetable-monitor';
  const bottom=fittings(lower);
  bottom.block(0,0,-.072,.34,.535,.143,0x262628,.018);
  bottom.block(0,-.258,-.061,.344,.032,.164,CASE,.008);
  bottom.block(-.017,-.29,-.058,.317,.039,.115,0x555654);
  bottom.block(-.041,.055,.002,.227,.334,.009,0x1e1e1f,.005);
  bottom.block(-.041,.055,.007,.206,.306,.008,0x0a0b0b,.004);
  bottom.block(.098,-.184,.016,.086,.093,.04,0x373739,.01);
  for(let i=0;i<6;i++) {
    const y=.19-i*.056;
    bottom.block(.102,y,.016,.028,.024,.019,0x434548,.005);
    bottom.block(.102,y,.026,.021,.017,.006,i===4?0x849a64:0x6f706b);
  }
  for (const x of [-.141,.14]) for(const y of [-.224,.24]) bottom.knob(x,y,.004,.004,.009,0x979893);
  for(const x of [.018,.034,.05,.066,.082,.098]) bottom.block(x,-.121,.025,.012,.025,.011,0xc3bcae);
  bottom.knob(.104,-.16,.033,.019,.024,0xa2a298);
  bottom.knob(.104,-.16,.046,.016,.022,0x303234);
  bottom.block(-.094,-.213,.029,.113,.032,.072,RUBBER,.006);
  bottom.ring(-.094,-.119,.03,.015,.0023,0xa38967);
  bottom.ring(-.094,-.173,.033,.049,.0044,0x656350);
  bottom.knob(-.094,-.173,.044,.004,.004,0xc1c2bb);
  bottom.finish();
  surface(lower,-.094,-.173,.035,.095,.095,canvasTex(256,256,clockFace),.215,true);
  const hour=pointer(lower,'hour',-.094,-.173,.039,.022,0x202224,true);
  const minute=pointer(lower,'minute',-.094,-.173,.041,.031,0x212326,true);
  const second=pointer(lower,'second',-.094,-.173,.043,.037,0xaa3825,true);
  surface(lower,.102,.055,.009,.067,.345,canvasTex(112,576,g=>{
    box(g,0,0,112,576,'#222223');
    ['正常','運転','表示切換','設定','確認','電源'].forEach((word,i)=>label(g,word,56,30+i*94,19,'#dedccf',102));
  }),.16);
  surface(lower,-.093,-.291,.027,.113,.031,canvasTex(216,60,g=>{
    box(g,0,0,216,60,'#c6c6c4'); label(g,'8 3 6 0',108,31,43,'#2b4366');
  }),.23);
  const timetable=display(lower,'timetable',-.041,.055,.013,.2,.298,338,504,g=>timetableDisplay(g,ctx));
  return {running,timetable,hour,minute,second};
}

function handle(root: THREE.Group,x:number,side:number) {
  const lever=mount(root,x,2.545,-.704);
  const shape=fittings(lever);
  shape.block(.062*side,0,0,.149,.025,.029,STEEL,.008);
  shape.block(.14*side,.01,0,.086,.054,.048,RUBBER,.016);
  shape.finish();
  const foot=fittings(root);
  foot.block(x,2.499,-.704,.198,.068,.172,CASE,.01); foot.finish();
  return lever;
}
const angle=(fraction:number)=>SWEEP*(.5-THREE.MathUtils.clamp(fraction,0,1));

export function create8300Desk(ctx:GameContext,seat:THREE.Group) {
  // 視点を中心に機器を手前へ。貫通戸の縦桟と右モニター、側窓の柱とATS箱の貫通を防ぐ。
  const scale=.783;
  const root=mount(seat,-.45*(1-scale),3*(1-scale),-.12*(1-scale));
  root.scale.setScalar(scale);
  const board=makePanel(root,ctx), tower=makeTower(root,ctx), monitors=makeMonitors(root,ctx);
  const stand=fittings(root);
  stand.block(-.454,2.319,-1.087,1.456,.174,.556,0x323232,.021);
  stand.block(.143,2.442,-1.183,.380,.061,.196,0x444547,.011);
  stand.block(-1.098,2.636,-1.211,.205,.398,.08,0x3a3b3a,.012);
  stand.finish();
  const master=handle(root,-.953,1), brake=handle(root,.031,-1);
  let current=0, pressure=0, pilotLight=0, revision=0;
  function redrawCard() { revision++; current=0; pressure=Math.max(0,-ctx.state.train.notch)*45; }
  registerCabFinish(ctx,enabled=>{pilotLight=enabled?.04:0;});
  redrawCard();
  return {
    redrawCard,
    update(dt:number,time:number) {
      const {train,ats,doors,state,target}=ctx.state, {v,notch:n}=train;
      const driving=state==='run', dark=Math.max(ctx.light.night,ctx.light.tunnel);
      const blend=1-Math.exp(-Math.max(0,dt)*8);
      master.rotation.y+=(-Math.max(0,n)*.14-master.rotation.y)*blend;
      brake.rotation.y+=(Math.max(0,-n)*.105-brake.rotation.y)*blend;
      const demand=n===NOTCH_EB?480:Math.max(0,-n)*45;
      pressure+=(demand-pressure)*(1-Math.exp(-Math.max(0,dt)*1.9));
      const amps=driving?Math.max(0,n)*113*Math.min(1,12/Math.max(v,1)):0;
      current+=(amps-current)*blend;
      board.current.rotation.z=angle(current/1000);
      board.speed.rotation.z=angle(v*3.6/140);
      board.brake.rotation.z=angle(pressure/600);
      board.air.rotation.z=angle((796-pressure*.098+9*Math.sin(time*.25))/1200);
      tower.voltage.rotation.z=angle((1500-current*.065)/2000);
      board.face.emissiveIntensity=.205+pilotLight+.48*dark;
      tower.face.emissiveIntensity=.126+pilotLight+.21*dark;
      const now=ctx.route.startClock+ctx.state.t;
      monitors.hour.rotation.z=-now*Math.PI/21600;
      monitors.minute.rotation.z=-now*Math.PI/1800;
      monitors.second.rotation.z=-Math.floor(now)*Math.PI/30;
      const cars=ctx.service?.cars??4;
      const key=[revision,cars,state,doors,ats.state,n].join('/');
      monitors.running(key);
      monitors.timetable([revision,state,target,cars,ctx.service?.name].join('/'));
      board.lamps(key+(v>2?'+':'-')); tower.ats(ats.state);
    },
  };
}
