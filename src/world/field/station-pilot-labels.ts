import * as THREE from 'three';
import { FONT } from '../../core/config';
import type { GameContext } from '../../core/context';
import { GeoBatch, M, P } from '../batch';
import { canvasTex } from '../canvas-tex';
import { cullByDistance } from '../cull';

// A single draw per station. Reuse the game's own CJK fonts, no lettering in the GLB.
const signs: Record<string, [string,string?]> = {
  mapTA: ['忠岡駅　構内案内'], mapIO: ['和泉大宮駅　構内案内'], mapKY: ['孝子駅　構内案内'],
  toward1:['1　和歌山市方面','for Wakayamashi'], toward2:['2　なんば方面','for Namba'],
  ta: ['南海 忠岡駅','NANKAI  TADAOKA  STATION'], io: ['南海 和泉大宮駅','NANKAI  IZUMI-ŌMIYA  STATION'],
  ky: ['南海 孝子駅','NANKAI  KYŌSHI  STATION'], products: ['忠岡町特産品陳列ケース'],
  taNamba: ['なんばのりば'],
  kyGate: ['なんば方面のりば','和歌山市方面のりば'], kyOne: ['和歌山市方面のりば'],
  certificate: ['乗車駅証明書'],
  taxi: ['タクシーのりば'], bus: ['バス'],
  exitRight: ['出 口　Exit →'], exitAhead: ['↑ 出 口  Exit'], platformRight: ['1　のりば →'],
  east: ['南海 蛸地蔵駅'], west: ['南 海','蛸地蔵駅'], shichido: ['七 道 駅','SHICHIDO'],
  exit: ['↓ 出 口  Exit'], es: ['↑ 上り専用'], up: ['↑ 1・2　のりば'],
  track1: ['1','和歌山市方面'], track2: ['2','なんば方面'], lift: ['EV'], waiting: ['待合室'],
  tickets: ['きっぷ　Tickets'], office: ['駅務室'], wc: ['お手洗い'], guide: ['ご 案 内'], clock: [''],
};

function paint(g:CanvasRenderingContext2D, key:string, w:number, h:number, kyoshi:boolean) {
  const [main,sub] = signs[key];
  const dark = ['exit','exitRight','exitAhead','platformRight','es','up','waiting','office','lift','tickets'].includes(key);
  const track = key.startsWith('track');
  g.fillStyle = dark ? '#203659' : '#f0ecdf';
  g.fillRect(0,0,w,h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (t:string, y:number, size:number, color:string, width=.94) => {
    g.fillStyle = color; g.font = 'bold '+size+'px '+FONT;
    const fit = track ? (t.length === 1 ? .43 : .79) : key === 'west' ? (size < 40 ? .40 : .83) : 0;
    g.save();
    g.translate(w/2,y*h);
    if (fit) {
      const measured = g.measureText(t).width;
      if (Number.isFinite(measured) && measured > 0) g.scale(w*fit/measured,1);
    }
    g.fillText(t,0,0,w*width);
    g.restore();
  };
  const ink = dark ? '#fffef7' : '#222932';
  if (key.startsWith('map')) {
    // Small orientation diagram, drawn from this station's circulation. No timetables.
    g.fillStyle='#223757';g.fillRect(0,0,w,29);text(main,.126,21,'#fffef7');
    const ky=key==='mapKY', edge=ky?107:51, len=ky?355:361;
    g.fillStyle='#e3ba61';
    for(const y of [38,92])g.fillRect(edge,y,len,22);
    g.fillStyle='#616261';
    for(const y of [69,78])g.fillRect(edge,y,len,3);
    g.fillStyle='#457a96';
    if(ky){
      g.fillRect(49,44,64,10);g.fillRect(49,49,11,60);g.fillRect(49,98,118,11);
      g.fillRect(134,92,60,31);
    } else {
      const short=key==='mapTA'?65:112;
      g.fillRect(412-short,34,short+37,12);
      g.fillRect(328,105,127,14);
      g.fillRect(442,34,20,25);g.fillRect(447,97,16,22);
    }
    g.fillStyle='#223757';g.font='bold 19px '+FONT;
    // Blue goes to the gate, red dashes are the turnstiles. The two northern
    // stations don't have an internal route between the opposing platforms.
    g.fillText(ky?'1　和歌山市方面':'1　関西空港・和歌山市方面',ky?264:194,50,224);
    g.fillText(ky?'2　なんば・関西空港方面':'2　なんば方面',ky?296:202,103,203);
    g.fillStyle='#b04438';
    for(const x of (ky?[146]:[425,434])) {
      const y=ky?107:x===425?33:104;
      for(let i=0;i<3;i++)g.fillRect(x,y+i*5,12,3);
    }
    g.fillStyle='#223757';g.font='bold 15px '+FONT;
    g.fillText(ky?'構内踏切':'改札',ky?54:474,ky?73:76);
  } else if (key==='taNamba') {
    // The tall pier plate uses a horizontal atlas slot shared with all signs.
    g.save();g.translate(w/2,0);g.scale(15.2,1);
    g.fillStyle='#20252a';g.font='bold 18px '+FONT;
    [...main].forEach((letter,i)=>g.fillText(letter,0,14.5+19.85*i));
    g.restore();
  } else if (key==='kyGate' || key==='kyOne') {
    const both=key==='kyGate';
    const number=(label:string,x:number,y:number,h:number)=>{
      g.fillStyle='#283c59';g.fillRect(x,y,72,h);
      g.fillStyle='#fff';g.font='bold '+Math.round(h*.83)+'px '+FONT;
      g.fillText(label,x+36,y+h*.5,68);
    };
    g.fillStyle='#18263b';g.font='bold '+(both?42:57)+'px '+FONT;
    g.fillText(main,219,both?35:63,395);
    number(both?'2':'1',431,6,both?54:113);
    if (both) {
      g.fillStyle='#223757';g.fillRect(6,62,w-12,5);
      number('1',62,69,53);
      g.fillStyle='#18263b';g.font='bold 50px '+FONT;g.fillText('←',34,94,49);
      g.font='bold 38px '+FONT;g.fillText(sub!,309,95,367);
    } else {
      g.fillStyle='#2b5586';g.fillRect(8,101,416,18);
    }
  } else if (key.startsWith('toward')) {
    const airport=kyoshi?key==='toward2':key==='toward1';
    const direction=kyoshi?'2　なんば・関西空港方面':'1　関西空港・和歌山市方面';
    text(airport?direction:main,.377,airport?48:60,'#18263b');
    const en=kyoshi?'for Namba and Kansai Airport':'for Kansai Airport and Wakayamashi';
    g.fillStyle='#aa3933';g.fillRect(0,85,w,43);text(airport?en:sub!,.833,airport?24:30,'#fffbef');
  } else if (key==='taxi') {
    g.fillStyle='#27547d';g.fillRect(0,0,w,h);text(main,.5,54,'#fbf9f3');
  } else if (key==='clock') {
    g.fillStyle='#1b2626';g.fillRect(0,0,w,h);
    g.save();g.translate(w/2,h/2);g.scale(2.95,1);
    g.fillStyle='#dedf83';
    for (let j=0;j<12;j++) {g.fillRect(-2,48,4,8);g.rotate(Math.PI/6);}
    g.rotate(-.34);g.fillRect(-2,-46,4,50);g.rotate(2.21);g.fillRect(-3,-35,6,41);g.restore();
  } else if (key==='guide') {
    text(main,.16,32,ink);
    for (let j=0;j<5;j++) {
      g.fillStyle = ['#5077a0','#b2ac9b','#918f84'][j%3];
      g.fillRect(34,41+j*14,420-j*9,6);
    }
  } else if (track) {
    g.fillStyle='#53647a'; g.fillRect(35,4,w-70,76);
    text(main,.35,80,'#fff'); text(sub!,.789,24,ink);
    g.fillStyle='#255694';g.fillRect(0,h-15,w,15);
  } else if (key==='west') {
    text(main,.22,34,ink);text(sub!,.622,62,ink);
  } else {
    text(main,sub?.length ? .392 : .5,key==='shichido'?73:86,ink);
    if (sub) {
      g.fillStyle='#b94035';g.fillRect(0,88,w,40);text(sub,.848,24,'#fff');
    }
  }
}

export function stationLabels(ctx:GameContext, group:THREE.Group, list:(string|number)[][], ground:number) {
  const keys=[...new Set(list.map(row=>String(row[0])))];
  const ny=Math.ceil(keys.length/2), w=512, h=128;
  const atlas=canvasTex(w*2,h*ny,g=>{
    keys.forEach((key,i)=>{
      g.save();g.translate((i%2)*w,Math.floor(i/2)*h);paint(g,key,w,h,group.name==='StationPilot_孝子');g.restore();
    });
  });
  const batch=new GeoBatch(new Set(['labels']));
  for (const row of list) {
    const [x,z,y,width,height]=row.slice(1,6).map(Number);
    // A diagonal sign can give its Y rotation in radians.
    const angle=typeof row[6]==='number' ? row[6] : {E:Math.PI/2,W:-Math.PI/2,S:0,N:Math.PI}[String(row[6])]!;
    const i=keys.indexOf(String(row[0])), u=(i%2)/2, v=1-Math.floor(i/2)/ny;
    batch.add('labels', P.plane, M(x,y+ground,z,angle,width,height,1), 0xffffff,
      [u+.003,v-.976/ny,u+.497,v-.024/ny]);
  }
  const mat=new THREE.MeshLambertMaterial({map:atlas,emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.075});
  const board=new THREE.Mesh(batch.geometry('labels')!,mat);
  board.name='StationLabels';group.add(board);board.updateWorldMatrix(true,false);
  cullByDistance(ctx,board,144);
  ctx.events.on('frame',()=>{mat.emissiveIntensity=.075+.64*ctx.light.night;});
}
